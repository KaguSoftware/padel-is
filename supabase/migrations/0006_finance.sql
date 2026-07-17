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
