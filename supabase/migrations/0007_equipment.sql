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
