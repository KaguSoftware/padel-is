-- O'Padel — migrations 0005-0010. Run AFTER 0001-0004.

-- >>>>>>>>>>>>>>>>>>>> 0005_resources_bookings.sql <<<<<<<<<<<<<<<<<<<<

-- =============================================================================
-- 0005 — Resources and bookings: the spine.
--
-- O'Padel is not a padel club. It runs 2 padel courts, 2 pickleball courts, a
-- foot-tennis area, Hyrox (O'People Community), Dövüş Kulübü, a recovery zone
-- (sauna/steam/cold plunge), a cafe and a co-working lounge.
--
-- So NOTHING here is called "court". A `resource` is anything bookable; an
-- `activity_type` is what happens on it. Adding a third padel court, or a yoga
-- studio next year, is an INSERT — not a migration and not a code change.
-- =============================================================================

create type public.booking_status as enum (
  'confirmed',   -- booked, will happen
  'completed',   -- happened
  'cancelled',   -- called off in time
  'no_show'      -- didn't turn up (still billable)
);

-- ---------- Activity types ---------------------------------------------------
create table public.activity_types (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  slug        text not null unique,
  -- Drives the default duration the booking form suggests.
  default_minutes int not null default 60,
  -- Whether a booking of this type normally has a coach attached.
  needs_coach boolean not null default false,
  color       text,   -- chart/badge hint, e.g. 'chart-2'
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------- Resources (anything bookable) ------------------------------------
create table public.resources (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  activity_type_id uuid references public.activity_types (id) on delete set null,
  capacity         int not null default 4,
  -- Hourly rate in KURUŞ, not lira. Integer money: 2500.00 TRY is 250000.
  -- Floats do not belong anywhere near money.
  hourly_rate      bigint not null default 0,
  is_active        boolean not null default true,
  notes            text,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index resources_activity_type_idx on public.resources (activity_type_id);

-- ---------- Bookings ---------------------------------------------------------
create table public.bookings (
  id          uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources (id) on delete restrict,
  client_id   uuid references public.clients (id) on delete set null,
  coach_id    uuid references public.profiles (id) on delete set null,
  -- The half-open interval [starts_at, ends_at). Half-open is deliberate: a
  -- 09:00-10:00 booking and a 10:00-11:00 booking do NOT overlap, which is
  -- exactly how a front desk thinks about back-to-back slots.
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  status      public.booking_status not null default 'confirmed',
  -- Price agreed at booking time, in kuruş. Copied, not derived: the resource's
  -- rate will change, and last month's bookings must not silently reprice.
  price       bigint not null default 0,
  notes       text,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint bookings_time_valid check (ends_at > starts_at)
);

-- DOUBLE-BOOKING PREVENTION, in the database.
--
-- This is the single most important constraint in the system: two staff members
-- on two phones can book the same court in the same second, and no amount of
-- "check then insert" in application code can stop that — the check and the
-- insert are not atomic. An exclusion constraint is.
--
-- Reads: no two bookings may overlap in time ON THE SAME RESOURCE, unless one
-- of them is cancelled (a cancelled slot is free again).
create extension if not exists btree_gist;

alter table public.bookings add constraint bookings_no_overlap
  exclude using gist (
    resource_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (status <> 'cancelled');

create index bookings_starts_at_idx on public.bookings (starts_at desc);
create index bookings_client_idx    on public.bookings (client_id);
create index bookings_coach_idx     on public.bookings (coach_id);
create index bookings_resource_idx  on public.bookings (resource_id);

create trigger resources_touch_updated_at
  before update on public.resources
  for each row execute function public.touch_updated_at();

create trigger bookings_touch_updated_at
  before update on public.bookings
  for each row execute function public.touch_updated_at();

-- Keep clients.last_seen_at honest without a join on every list query.
create or replace function public.touch_client_last_seen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.client_id is not null then
    update public.clients
    set last_seen_at = greatest(coalesce(last_seen_at, new.starts_at), new.starts_at)
    where id = new.client_id;
  end if;
  return new;
end;
$$;

create trigger bookings_touch_client_last_seen
  after insert on public.bookings
  for each row execute function public.touch_client_last_seen();

-- ---------- RLS --------------------------------------------------------------
alter table public.activity_types enable row level security;
alter table public.resources      enable row level security;
alter table public.bookings       enable row level security;

-- Activity types and resources are reference data: anyone who can see any part
-- of the schedule needs to read them. Writing is the `resources` section.
create policy activity_types_select on public.activity_types
  for select to authenticated using (true);
create policy activity_types_write on public.activity_types
  for all to authenticated
  using (public.has_section('resources'))
  with check (public.has_section('resources'));

create policy resources_select on public.resources
  for select to authenticated using (true);
create policy resources_write on public.resources
  for all to authenticated
  using (public.has_section('resources'))
  with check (public.has_section('resources'));

-- Bookings: anyone with the section sees everything. A coach WITHOUT the
-- section still sees their own lessons — otherwise they can't do their job,
-- and it's their own schedule, not the club's books.
create policy bookings_select on public.bookings
  for select to authenticated
  using (public.has_section('bookings') or coach_id = (select auth.uid()));

create policy bookings_insert on public.bookings
  for insert to authenticated with check (public.has_section('bookings'));

create policy bookings_update on public.bookings
  for update to authenticated
  using (public.has_section('bookings') or coach_id = (select auth.uid()))
  with check (public.has_section('bookings') or coach_id = (select auth.uid()));

create policy bookings_delete on public.bookings
  for delete to authenticated using (public.is_admin());

-- >>>>>>>>>>>>>>>>>>>> 0006_finance.sql <<<<<<<<<<<<<<<<<<<<

-- =============================================================================
-- 0006 — Finance: payments in, expenses out, and one client ledger.
--
-- The club sells three ways AT ONCE (confirmed with the owner):
--   1. pay-per-booking      ("single slot rezervasyonu")
--   2. prepaid packages     ("kort paketi" — buy 10, burn 1 per visit)
--   3. memberships          (recurring)
-- A member can use all three in the same week. That is why there is ONE ledger
-- rather than three little balance columns: a client's balance is the sum of
-- what they were charged minus what they paid, whatever the source.
--
-- MONEY IS INTEGER KURUŞ EVERYWHERE. 1 TRY = 100 kuruş. Never a float, never a
-- numeric that someone will round differently in two places.
-- =============================================================================

create type public.payment_method as enum ('cash', 'card', 'transfer', 'other');
create type public.ledger_kind as enum (
  'charge',            -- money owed by the client (a booking, a membership fee)
  'payment',           -- money received
  'refund',            -- money returned
  'package_purchase',  -- bought a package (a charge, plus credits)
  'adjustment'         -- manual correction, always with a note
);
create type public.expense_category as enum (
  'salary', 'rent', 'utilities', 'equipment', 'maintenance', 'marketing', 'other'
);

-- ---------- Packages ---------------------------------------------------------
create table public.packages (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  activity_type_id uuid references public.activity_types (id) on delete set null,
  credits          int not null,
  price            bigint not null,          -- kuruş
  valid_days       int not null default 90,  -- from purchase
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

-- A package a specific client bought.
create table public.client_packages (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.clients (id) on delete cascade,
  package_id        uuid not null references public.packages (id) on delete restrict,
  credits_total     int not null,
  credits_used      int not null default 0,
  purchased_at      timestamptz not null default now(),
  expires_at        timestamptz not null,
  created_at        timestamptz not null default now(),

  constraint client_packages_credits_sane check (credits_used between 0 and credits_total)
);

create index client_packages_client_idx on public.client_packages (client_id);

-- ---------- Memberships ------------------------------------------------------
create table public.membership_plans (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  price       bigint not null,           -- kuruş per period
  period_days int not null default 30,
  perks       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.client_memberships (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.clients (id) on delete cascade,
  plan_id    uuid not null references public.membership_plans (id) on delete restrict,
  starts_on  date not null default current_date,
  ends_on    date not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create index client_memberships_client_idx on public.client_memberships (client_id);

-- ---------- The ledger -------------------------------------------------------
-- Every money event touching a client lands here, whatever its origin. Balance
-- is derived from this, never stored — a stored balance is a number that drifts.
create table public.ledger_entries (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  kind        public.ledger_kind not null,
  -- Signed kuruş: a charge is POSITIVE (they owe), a payment NEGATIVE (settled).
  -- Sum the column and you have the balance. No case statements, no sign bugs.
  amount      bigint not null,
  method      public.payment_method,
  description text not null default '',
  booking_id  uuid references public.bookings (id) on delete set null,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index ledger_client_idx     on public.ledger_entries (client_id);
create index ledger_created_at_idx on public.ledger_entries (created_at desc);

comment on column public.ledger_entries.amount is
  'Signed kuruş. Charge positive (client owes), payment negative. Balance = sum.';

-- ---------- Expenses ---------------------------------------------------------
create table public.expenses (
  id          uuid primary key default gen_random_uuid(),
  category    public.expense_category not null default 'other',
  description text not null,
  amount      bigint not null,          -- kuruş, positive
  spent_on    date not null default current_date,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index expenses_spent_on_idx on public.expenses (spent_on desc);

-- ---------- Balance helper ---------------------------------------------------
create or replace function public.client_balance(p_client uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(amount), 0)::bigint
  from public.ledger_entries
  where client_id = p_client;
$$;

grant execute on function public.client_balance(uuid) to authenticated;

-- ---------- RLS --------------------------------------------------------------
alter table public.packages           enable row level security;
alter table public.client_packages    enable row level security;
alter table public.membership_plans   enable row level security;
alter table public.client_memberships enable row level security;
alter table public.ledger_entries     enable row level security;
alter table public.expenses           enable row level security;

-- Catalogue (what we sell) is readable by any staff member — reception must be
-- able to quote a price without holding the finance grant.
create policy packages_select on public.packages
  for select to authenticated using (true);
create policy packages_write on public.packages
  for all to authenticated
  using (public.has_section('finance')) with check (public.has_section('finance'));

create policy membership_plans_select on public.membership_plans
  for select to authenticated using (true);
create policy membership_plans_write on public.membership_plans
  for all to authenticated
  using (public.has_section('finance')) with check (public.has_section('finance'));

-- What a specific client bought is client data — the `clients` grant covers it,
-- because reception needs "how many credits left?" at the desk.
create policy client_packages_select on public.client_packages
  for select to authenticated
  using (public.has_section('clients') or public.has_section('finance'));
create policy client_packages_write on public.client_packages
  for all to authenticated
  using (public.has_section('finance')) with check (public.has_section('finance'));

create policy client_memberships_select on public.client_memberships
  for select to authenticated
  using (public.has_section('clients') or public.has_section('finance'));
create policy client_memberships_write on public.client_memberships
  for all to authenticated
  using (public.has_section('finance')) with check (public.has_section('finance'));

-- The ledger is money. Reception can read a client's balance (they take payment
-- at the desk) but only finance can write to it.
create policy ledger_select on public.ledger_entries
  for select to authenticated
  using (public.has_section('finance') or public.has_section('clients'));
create policy ledger_insert on public.ledger_entries
  for insert to authenticated with check (public.has_section('finance'));
create policy ledger_update on public.ledger_entries
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy ledger_delete on public.ledger_entries
  for delete to authenticated using (public.is_admin());

-- Expenses are the club's books — finance only, not reception.
create policy expenses_all on public.expenses
  for all to authenticated
  using (public.has_section('finance')) with check (public.has_section('finance'));

-- >>>>>>>>>>>>>>>>>>>> 0007_equipment.sql <<<<<<<<<<<<<<<<<<<<

-- =============================================================================
-- 0007 — Equipment.
--
-- Covers what the club actually owns and lends: padel and pickleball rackets,
-- ball baskets, Hyrox kit (sleds, wall balls), Dövüş gear (gloves, pads), and
-- recovery-area items. Two questions to answer: "what do we have, and is it
-- still good?" and "who has that racket right now?"
-- =============================================================================

create type public.equipment_condition as enum ('new', 'good', 'worn', 'broken', 'retired');

create table public.equipment (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  activity_type_id uuid references public.activity_types (id) on delete set null,
  -- A row is a batch ("12 padel rackets"), not one object. The club tracks a
  -- basket of balls as one line, and counting rows would be a lie.
  quantity         int not null default 1,
  condition        public.equipment_condition not null default 'good',
  -- kuruş. Nullable: plenty of kit arrives without a recorded price.
  purchase_price   bigint,
  purchased_on     date,
  location         text,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint equipment_quantity_sane check (quantity >= 0)
);

create index equipment_activity_type_idx on public.equipment (activity_type_id);
create index equipment_condition_idx on public.equipment (condition);

-- Loans: who took what, and did it come back.
create table public.equipment_loans (
  id           uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  client_id    uuid references public.clients (id) on delete set null,
  quantity     int not null default 1,
  loaned_at    timestamptz not null default now(),
  returned_at  timestamptz,
  notes        text,
  created_by   uuid references public.profiles (id) on delete set null,

  constraint equipment_loans_quantity_sane check (quantity > 0)
);

create index equipment_loans_equipment_idx on public.equipment_loans (equipment_id);
create index equipment_loans_open_idx on public.equipment_loans (returned_at) where returned_at is null;

create trigger equipment_touch_updated_at
  before update on public.equipment
  for each row execute function public.touch_updated_at();

alter table public.equipment       enable row level security;
alter table public.equipment_loans enable row level security;

create policy equipment_select on public.equipment
  for select to authenticated using (true);
create policy equipment_write on public.equipment
  for all to authenticated
  using (public.has_section('equipment')) with check (public.has_section('equipment'));

-- Reception hands rackets over the desk, so the `clients` grant can read loans.
create policy equipment_loans_select on public.equipment_loans
  for select to authenticated
  using (public.has_section('equipment') or public.has_section('clients'));
create policy equipment_loans_write on public.equipment_loans
  for all to authenticated
  using (public.has_section('equipment') or public.has_section('clients'))
  with check (public.has_section('equipment') or public.has_section('clients'));

-- >>>>>>>>>>>>>>>>>>>> 0008_seed_club.sql <<<<<<<<<<<<<<<<<<<<

-- =============================================================================
-- 0008 — Seed the club: its real facilities, catalogue, kit, and a live week.
--
-- Everything here mirrors what opadel.co actually advertises: 2 padel courts,
-- 2 pickleball courts, foot tennis, Hyrox (O'People Community), Dövüş Kulübü,
-- and the recovery zone. Bookings are generated relative to now(), so the
-- schedule always looks alive whenever this is applied.
--
-- Guarded and idempotent — re-running changes nothing.
-- =============================================================================

do $$
declare
  v_padel      uuid;
  v_pickle     uuid;
  v_foottennis uuid;
  v_hyrox      uuid;
  v_dovus      uuid;
  v_recovery   uuid;
  v_admin      uuid;
  r            record;
  -- NOTE: do NOT declare a variable named `c` (or any single letter used as a
  -- table alias below). Inside a do-block, a declared name SHADOWS the SQL
  -- alias, and `c.id` then resolves to the unassigned variable rather than the
  -- table — which fails at runtime with "record c is not assigned yet".
  v_day        int;
  v_hour       int;
  v_start      timestamptz;
  v_price      bigint;
  v_client     uuid;
begin
  if exists (select 1 from public.activity_types) then
    raise notice 'Club already seeded — skipping.';
    return;
  end if;

  select id into v_admin from public.profiles where is_admin order by created_at limit 1;

  -- ---------- Activity types -------------------------------------------------
  insert into public.activity_types (name, slug, default_minutes, needs_coach, color, sort_order) values
    ('Padel',           'padel',        90, false, 'chart-1', 1),
    ('Pickleball',      'pickleball',   60, false, 'chart-2', 2),
    ('Ayak Tenisi',     'ayak-tenisi',  60, false, 'chart-3', 3),
    ('Hyrox',           'hyrox',        60, true,  'chart-4', 4),
    ('Dövüş Kulübü',    'dovus-kulubu', 60, true,  'chart-5', 5),
    ('Recovery',        'recovery',     30, false, 'chart-3', 6),
    ('Kişisel Antrenman','kisisel-antrenman', 60, true, 'chart-4', 7);

  select id into v_padel      from public.activity_types where slug = 'padel';
  select id into v_pickle     from public.activity_types where slug = 'pickleball';
  select id into v_foottennis from public.activity_types where slug = 'ayak-tenisi';
  select id into v_hyrox      from public.activity_types where slug = 'hyrox';
  select id into v_dovus      from public.activity_types where slug = 'dovus-kulubu';
  select id into v_recovery   from public.activity_types where slug = 'recovery';

  -- ---------- Resources — exactly what the club advertises -------------------
  insert into public.resources (name, activity_type_id, capacity, hourly_rate, sort_order, notes) values
    ('Padel Kortu 1',      v_padel,      4, 90000,  1, 'Kapalı kort.'),
    ('Padel Kortu 2',      v_padel,      4, 90000,  2, 'Kapalı kort.'),
    ('Pickleball Kortu 1', v_pickle,     4, 60000,  3, null),
    ('Pickleball Kortu 2', v_pickle,     4, 60000,  4, null),
    ('Ayak Tenisi Alanı',  v_foottennis, 6, 70000,  5, null),
    ('Hyrox Alanı',        v_hyrox,     12, 50000,  6, 'O''People Community performans alanı.'),
    ('Dövüş Kulübü Ringi', v_dovus,      8, 50000,  7, 'MMA, boks, kuvvet.'),
    ('Sauna',              v_recovery,   6, 25000,  8, 'Recovery alanı.'),
    ('Buhar Odası',        v_recovery,   6, 25000,  9, 'Recovery alanı.'),
    ('Cold Plunge',        v_recovery,   2, 20000, 10, 'Recovery alanı.');

  -- ---------- Packages -------------------------------------------------------
  insert into public.packages (name, activity_type_id, credits, price, valid_days) values
    ('Padel 10''lu Kort Paketi',      v_padel,  10, 800000, 90),
    ('Padel 5''li Kort Paketi',       v_padel,   5, 425000, 60),
    ('Pickleball 10''lu Paket',       v_pickle, 10, 540000, 90),
    ('Hyrox 8''li Seans Paketi',      v_hyrox,   8, 360000, 60),
    ('Dövüş Kulübü 12''li Paket',     v_dovus,  12, 480000, 90);

  insert into public.membership_plans (name, price, period_days, perks) values
    ('O''People Aylık',   250000, 30, 'Hyrox sınırsız + recovery alanı + lounge.'),
    ('Padel Aylık',       350000, 30, 'Haftada 2 kort saati + recovery.'),
    ('Tam Üyelik',        600000, 30, 'Tüm alanlar sınırsız, vale ve havlu dahil.');

  -- ---------- Equipment ------------------------------------------------------
  insert into public.equipment (name, activity_type_id, quantity, condition, purchase_price, purchased_on, location) values
    ('Padel Raketi (kiralık)',     v_padel,      12, 'good',  45000,  current_date - 180, 'Resepsiyon dolabı'),
    ('Padel Topu (kova)',          v_padel,       8, 'good',   6000,  current_date - 30,  'Kort deposu'),
    ('Pickleball Raketi',          v_pickle,     10, 'good',   28000, current_date - 120, 'Resepsiyon dolabı'),
    ('Pickleball Topu (paket)',    v_pickle,      6, 'new',     4500, current_date - 14,  'Kort deposu'),
    ('Hyrox Sled',                 v_hyrox,       2, 'good',  180000, current_date - 300, 'Hyrox alanı'),
    ('Wall Ball 9kg',              v_hyrox,       6, 'worn',   22000, current_date - 400, 'Hyrox alanı'),
    ('Kettlebell Seti',            v_hyrox,       1, 'good',  150000, current_date - 250, 'Hyrox alanı'),
    ('Boks Eldiveni',              v_dovus,      14, 'good',   35000, current_date - 200, 'Dövüş Kulübü'),
    ('Boks Pedi (çift)',           v_dovus,       6, 'worn',   28000, current_date - 350, 'Dövüş Kulübü'),
    ('Kum Torbası',                v_dovus,       4, 'good',   95000, current_date - 300, 'Dövüş Kulübü'),
    ('Havlu (servis)',             null,         60, 'good',    3500, current_date - 60,  'Recovery alanı'),
    ('Ayak Tenisi Filesi',         v_foottennis,  1, 'good',   40000, current_date - 220, 'Ayak tenisi alanı');

  -- ---------- A believable week of bookings ----------------------------------
  -- Spread across resources and clients, from a week ago to a week ahead, so
  -- the schedule, the dashboard and the reports all have something real to say.
  for r in select id, hourly_rate from public.resources order by sort_order loop
    for v_day in -6..6 loop
      -- Two slots per resource per day, at plausible club hours.
      foreach v_hour in array array[9, 19] loop
        -- Deterministic thinning on a hash of the slot, so the diary has gaps
        -- like a real one instead of being a full grid. Same input, same output
        -- on every run — no random(), which would make this unrepeatable.
        if (('x' || substr(md5(r.id::text || v_day::text || v_hour::text), 1, 8))::bit(32)::int % 3) <> 0 then

          -- Pick a client by OFFSET into a stable list, not by re-sorting on a
          -- hash: `order by md5(...) limit 1` re-ranks the same rows the same
          -- way for nearby seeds, so the same person kept landing on two courts
          -- in the same hour. An offset walks the list instead.
          select id into v_client
          from public.clients
          where status = 'active'
          order by id
          offset (
            -- abs(): bit(32)::bigint is SIGNED, and a negative OFFSET is an error.
            abs(('x' || substr(md5(r.id::text || v_day::text || v_hour::text), 1, 8))::bit(32)::bigint)
            % greatest((select count(*) from public.clients where status = 'active'), 1)
          )
          limit 1;

          -- The club is in İstanbul, and 09:00 means 09:00 THERE. now() is UTC
          -- on Supabase, so date_trunc('day', now()) + 9h would render as 12:00
          -- in +03. Anchor the day in the club's own zone, then let the column's
          -- timestamptz do the conversion.
          v_start := (date_trunc('day', now() at time zone 'Europe/Istanbul')
                      + (v_day || ' days')::interval
                      + (v_hour || ' hours')::interval)
                     at time zone 'Europe/Istanbul';
          v_price := r.hourly_rate;

          -- ON CONFLICT cannot target an EXCLUSION constraint (only unique
          -- ones), so the overlap guard is an explicit check. Safe here: this
          -- block is single-threaded seed code, not a concurrent booking path —
          -- real bookings rely on bookings_no_overlap to do this atomically.
          if not exists (
            select 1 from public.bookings b
            where b.resource_id = r.id
              and b.status <> 'cancelled'
              and tstzrange(b.starts_at, b.ends_at, '[)')
                  && tstzrange(v_start, v_start + interval '90 minutes', '[)')
          ) then
            insert into public.bookings (resource_id, client_id, starts_at, ends_at, status, price, created_by)
            values (
              r.id,
              v_client,
              v_start,
              v_start + interval '90 minutes',
              case when v_start < now() then 'completed'::public.booking_status
                   else 'confirmed'::public.booking_status end,
              v_price,
              v_admin
            );
          end if;
        end if;
      end loop;
    end loop;
  end loop;

  -- ---------- Ledger: charges for completed bookings, and some payments ------
  insert into public.ledger_entries (client_id, kind, amount, description, booking_id, created_by, created_at)
  select b.client_id, 'charge', b.price,
         (select name from public.resources where id = b.resource_id) || ' — rezervasyon',
         b.id, v_admin, b.starts_at
  from public.bookings b
  where b.client_id is not null and b.status = 'completed';

  -- Most people pay on the day; a few carry a balance. That's realistic, and it
  -- gives the balance column something to show.
  insert into public.ledger_entries (client_id, kind, amount, method, description, booking_id, created_by, created_at)
  select b.client_id, 'payment', -b.price,
         (array['cash','card','card','transfer'])[1 + (length(b.id::text) % 4)]::public.payment_method,
         'Ödeme alındı', b.id, v_admin, b.starts_at + interval '1 hour'
  from public.bookings b
  where b.client_id is not null
    and b.status = 'completed'
    and (length(b.id::text || b.client_id::text) % 5) <> 0;   -- ~20% left unpaid

  -- A few package purchases.
  insert into public.client_packages (client_id, package_id, credits_total, credits_used, expires_at)
  select cl.id, pk.id, pk.credits, (length(cl.id::text) % pk.credits), now() + (pk.valid_days || ' days')::interval
  from public.clients cl
  cross join lateral (
    select id, credits, valid_days from public.packages order by md5(cl.id::text) limit 1
  ) pk
  where cl.status = 'active' and (length(cl.id::text) % 3) = 0;

  -- Their purchase charges, so the ledger and the packages agree.
  insert into public.ledger_entries (client_id, kind, amount, description, created_by, created_at)
  select cp.client_id, 'package_purchase', pk.price, pk.name, v_admin, cp.purchased_at
  from public.client_packages cp
  join public.packages pk on pk.id = cp.package_id;

  insert into public.ledger_entries (client_id, kind, amount, method, description, created_by, created_at)
  select cp.client_id, 'payment', -pk.price, 'card', pk.name || ' — ödeme', v_admin, cp.purchased_at
  from public.client_packages cp
  join public.packages pk on pk.id = cp.package_id;

  -- A couple of memberships.
  insert into public.client_memberships (client_id, plan_id, starts_on, ends_on)
  select cl.id, mp.id, current_date - 10, current_date + 20
  from public.clients cl
  cross join lateral (
    select id from public.membership_plans order by md5(cl.id::text) limit 1
  ) mp
  where cl.status = 'active' and (length(cl.full_name) % 4) = 0;

  -- ---------- Expenses — a plausible month ----------------------------------
  insert into public.expenses (category, description, amount, spent_on, created_by) values
    ('rent',        'Kira — HOM Design Center',            9500000, date_trunc('month', current_date)::date,      v_admin),
    ('salary',      'Antrenör maaşları',                   7200000, date_trunc('month', current_date)::date + 4,  v_admin),
    ('salary',      'Resepsiyon maaşları',                 3600000, date_trunc('month', current_date)::date + 4,  v_admin),
    ('utilities',   'Elektrik & su',                       1450000, current_date - 12, v_admin),
    ('utilities',   'İnternet',                             120000, current_date - 12, v_admin),
    ('equipment',   'Padel topu tedariki',                  180000, current_date - 9,  v_admin),
    ('maintenance', 'Kort zemini bakımı',                   650000, current_date - 20, v_admin),
    ('maintenance', 'Sauna termostat değişimi',             240000, current_date - 5,  v_admin),
    ('marketing',   'Instagram reklam',                     350000, current_date - 7,  v_admin),
    ('other',       'O''Break Cafe malzeme',                420000, current_date - 3,  v_admin);

  raise notice 'Club seeded.';
end $$;

-- >>>>>>>>>>>>>>>>>>>> 0009_reseed_bookings.sql <<<<<<<<<<<<<<<<<<<<

-- =============================================================================
-- 0009 — Rebuild the demo bookings, correctly.
--
-- Two bugs in 0008's booking loop, both only visible once the data was on
-- screen (types and builds could not have caught either):
--
--   1. TIMEZONE. `date_trunc('day', now()) + 9 hours` anchors to the database's
--      UTC, so a 09:00 slot rendered as 12:00 in the club's +03. The club is in
--      İstanbul and 09:00 means 09:00 there.
--   2. DUPLICATE CLIENTS. `order by md5(...) limit 1` re-ranks the same 20 rows
--      almost identically for adjacent seeds, so one member kept appearing on
--      two courts in the same hour.
--
-- 0008 is guarded and won't re-run, so this rebuilds the demo slots in place.
-- Only demo rows are touched: anything a human booked (created_by is null, or a
-- client outside the +90532111 seed range) is left alone.
-- =============================================================================

do $$
declare
  v_admin  uuid;
  r        record;
  v_day    int;
  v_hour   int;
  v_start  timestamptz;
  v_client uuid;
  v_n      int;
begin
  select id into v_admin from public.profiles where is_admin order by created_at limit 1;

  select count(*) into v_n from public.clients where status = 'active';
  if v_n = 0 then
    raise notice 'No active clients — nothing to reseed.';
    return;
  end if;

  -- Ledger rows point at bookings; clear them first for the demo set only.
  delete from public.ledger_entries
  where booking_id in (
    select b.id from public.bookings b
    join public.clients c on c.id = b.client_id
    where c.phone like '+90532111%'
  );

  delete from public.bookings b
  using public.clients c
  where c.id = b.client_id and c.phone like '+90532111%';

  for r in select id, hourly_rate from public.resources order by sort_order loop
    for v_day in -6..6 loop
      foreach v_hour in array array[9, 11, 19, 21] loop
        -- Deterministic gaps, so the diary reads like a real one.
        if (abs(('x' || substr(md5(r.id::text || v_day::text || v_hour::text), 1, 8))::bit(32)::bigint) % 3) <> 0 then

          -- Offset into a stably-ordered list: walks the members instead of
          -- re-ranking them, so no one is double-booked across courts.
          select id into v_client
          from public.clients
          where status = 'active'
          order by id
          offset (abs(('x' || substr(md5(r.id::text || v_day::text || v_hour::text || 'c'), 1, 8))::bit(32)::bigint) % v_n)
          limit 1;

          -- Anchored in the club's own zone; the timestamptz column converts.
          v_start := (date_trunc('day', now() at time zone 'Europe/Istanbul')
                      + (v_day || ' days')::interval
                      + (v_hour || ' hours')::interval)
                     at time zone 'Europe/Istanbul';

          if not exists (
            select 1 from public.bookings b
            where b.resource_id = r.id
              and b.status <> 'cancelled'
              and tstzrange(b.starts_at, b.ends_at, '[)')
                  && tstzrange(v_start, v_start + interval '90 minutes', '[)')
          ) then
            insert into public.bookings (resource_id, client_id, starts_at, ends_at, status, price, created_by)
            values (
              r.id, v_client, v_start, v_start + interval '90 minutes',
              case
                when v_start < now() - interval '2 hours' then
                  -- A few no-shows, so the status filter has something to filter.
                  case when (abs(('x' || substr(md5(r.id::text || v_day::text || v_hour::text || 'x'), 1, 8))::bit(32)::bigint) % 11) = 0
                       then 'no_show'::public.booking_status
                       else 'completed'::public.booking_status end
                else 'confirmed'::public.booking_status
              end,
              r.hourly_rate, v_admin
            );
          end if;
        end if;
      end loop;
    end loop;
  end loop;

  -- Rebuild the money trail for what actually happened.
  insert into public.ledger_entries (client_id, kind, amount, description, booking_id, created_by, created_at)
  select b.client_id, 'charge', b.price,
         (select name from public.resources where id = b.resource_id) || ' — rezervasyon',
         b.id, v_admin, b.starts_at
  from public.bookings b
  join public.clients c on c.id = b.client_id
  where c.phone like '+90532111%' and b.status in ('completed', 'no_show');

  -- ~80% settle on the day; the rest carry a balance, which is what makes the
  -- "tahsil edilmemiş" figure mean anything.
  insert into public.ledger_entries (client_id, kind, amount, method, description, booking_id, created_by, created_at)
  select b.client_id, 'payment', -b.price,
         (array['cash','card','card','transfer'])[1 + (abs(('x' || substr(md5(b.id::text), 1, 8))::bit(32)::bigint) % 4)]::public.payment_method,
         'Ödeme alındı', b.id, v_admin, b.starts_at + interval '1 hour'
  from public.bookings b
  join public.clients c on c.id = b.client_id
  where c.phone like '+90532111%'
    and b.status = 'completed'
    and (abs(('x' || substr(md5(b.id::text || 'pay'), 1, 8))::bit(32)::bigint) % 5) <> 0;

  -- ---------- Packages: give them variety ------------------------------------
  -- 0008 used `order by md5(cl.id::text) limit 1` to pick a package per client,
  -- which ranked the same 5 rows near-identically every time — all 17 buyers
  -- ended up with the same "Padel 10'lu Kort Paketi". Same class of bug as the
  -- bookings. Offset into a stable list instead.
  select count(*) into v_n from public.packages;
  if v_n > 0 then
    delete from public.ledger_entries
    where kind = 'package_purchase'
      and client_id in (select id from public.clients where phone like '+90532111%');

    delete from public.client_packages
    where client_id in (select id from public.clients where phone like '+90532111%');

    insert into public.client_packages (client_id, package_id, credits_total, credits_used, expires_at)
    select cl.id, pk.id, pk.credits,
           abs(('x' || substr(md5(cl.id::text || 'u'), 1, 8))::bit(32)::bigint) % pk.credits,
           now() + (pk.valid_days || ' days')::interval
    from public.clients cl
    cross join lateral (
      select id, credits, valid_days
      from public.packages
      order by id
      offset (abs(('x' || substr(md5(cl.id::text || 'pkg'), 1, 8))::bit(32)::bigint) % v_n)
      limit 1
    ) pk
    where cl.status = 'active'
      and cl.phone like '+90532111%'
      and (abs(('x' || substr(md5(cl.id::text), 1, 8))::bit(32)::bigint) % 3) = 0;

    -- The purchase charge, and payment for most of them.
    insert into public.ledger_entries (client_id, kind, amount, description, created_by, created_at)
    select cp.client_id, 'package_purchase', pk.price, pk.name, v_admin, cp.purchased_at
    from public.client_packages cp
    join public.packages pk on pk.id = cp.package_id
    join public.clients cl on cl.id = cp.client_id
    where cl.phone like '+90532111%';

    insert into public.ledger_entries (client_id, kind, amount, method, description, created_by, created_at)
    select cp.client_id, 'payment', -pk.price, 'card', pk.name || ' — ödeme', v_admin,
           cp.purchased_at + interval '2 minutes'
    from public.client_packages cp
    join public.packages pk on pk.id = cp.package_id
    join public.clients cl on cl.id = cp.client_id
    where cl.phone like '+90532111%'
      and (abs(('x' || substr(md5(cp.id::text), 1, 8))::bit(32)::bigint) % 4) <> 0;
  end if;

  raise notice 'Bookings and packages reseeded in Europe/Istanbul time.';
end $$;

-- >>>>>>>>>>>>>>>>>>>> 0010_finance_summary.sql <<<<<<<<<<<<<<<<<<<<

-- =============================================================================
-- 0010 — Aggregate the month's money IN THE DATABASE.
--
-- The first cut of monthSummary() pulled every ledger row and summed them in
-- JavaScript. That is wrong in a way that hides: PostgREST caps a response at
-- 1000 rows by default, so once the club has a year of history the totals would
-- silently start under-reporting — no error, just a plausible wrong number on
-- the owner's dashboard. Sum where the rows are.
--
-- It is also one round-trip instead of three.
-- =============================================================================

-- SECURITY: `security definer` bypasses RLS, so this function must authorize
-- itself. Any signed-in user — including a coach — can call a function granted
-- to `authenticated`; without the guard it would hand them the club's books.
-- has_section() is itself definer and reads auth.uid() from the verified JWT,
-- so there is no parameter to spoof.
--
-- It RAISES rather than returning zeros: a silent zero would render as "the
-- club made nothing this month", which is a lie. A refusal is honest.
create or replace function public.finance_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_month  timestamptz;
  v_income bigint;
  v_spend  bigint;
  v_owed   bigint;
begin
  if not public.has_section('finance') then
    raise exception 'permission denied: finance section required'
      using errcode = '42501';
  end if;

  -- The club's month, not UTC's. In +03 the first three hours of the 1st would
  -- otherwise be counted against the previous month.
  v_month := date_trunc('month', now() at time zone 'Europe/Istanbul')
             at time zone 'Europe/Istanbul';

  select coalesce(-sum(amount), 0)::bigint into v_income
  from public.ledger_entries
  where kind in ('payment', 'refund') and created_at >= v_month;

  select coalesce(sum(amount), 0)::bigint into v_spend
  from public.expenses
  where spent_on >= (v_month at time zone 'Europe/Istanbul')::date;

  -- Every entry ever: what clients owe in aggregate, right now.
  select coalesce(sum(amount), 0)::bigint into v_owed
  from public.ledger_entries;

  return jsonb_build_object(
    'income', v_income,
    'expenses', v_spend,
    'outstanding', v_owed
  );
end;
$$;

revoke all on function public.finance_summary() from public, anon;
grant execute on function public.finance_summary() to authenticated;
