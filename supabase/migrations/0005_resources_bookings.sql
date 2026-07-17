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
