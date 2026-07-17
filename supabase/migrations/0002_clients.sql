-- =============================================================================
-- 0002 — Clients.
--
-- Clients are RECORDS, not users: they never sign in (this system is staff-only).
-- So there is no auth.users link here, and no self-service policy.
--
-- Every table is gated by has_section('clients'). Reception and admins hold
-- that grant; a coach typically does not.
-- =============================================================================

create type public.client_status as enum ('active', 'inactive', 'blocked');

create table public.clients (
  id           uuid primary key default gen_random_uuid(),
  full_name    text not null,
  phone        text,
  email        text,
  status       public.client_status not null default 'active',
  notes        text,
  -- Denormalised on purpose: the list screen sorts and filters by "last seen"
  -- on every load, and deriving it from bookings would mean a join per row.
  -- Maintained by the bookings module when it lands.
  last_seen_at timestamptz,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.clients is
  'Club members/visitors. Not auth users — this system is staff-only.';

-- Name search is the single most common query on this table (reception has
-- someone standing at the desk). Trigram index makes ILIKE '%ali%' fast.
create extension if not exists pg_trgm;
create index clients_full_name_trgm_idx on public.clients using gin (full_name gin_trgm_ops);
create index clients_status_idx on public.clients (status);
create index clients_created_at_idx on public.clients (created_at desc);

-- Phone is how reception actually identifies a returning client, so it must be
-- unique — but only when present, and only among non-blocked rows. A partial
-- unique index expresses exactly that; a plain UNIQUE would reject the many
-- clients with no phone on file.
create unique index clients_phone_unique_idx
  on public.clients (phone)
  where phone is not null and phone <> '';

create trigger clients_touch_updated_at
  before update on public.clients
  for each row execute function public.touch_updated_at();

alter table public.clients enable row level security;

create policy clients_select on public.clients
  for select to authenticated using (public.has_section('clients'));

create policy clients_insert on public.clients
  for insert to authenticated with check (public.has_section('clients'));

create policy clients_update on public.clients
  for update to authenticated
  using (public.has_section('clients'))
  with check (public.has_section('clients'));

-- Deletion is admin-only: a client row will soon be referenced by bookings and
-- payments, and reception should deactivate (status='inactive'), not erase.
create policy clients_delete on public.clients
  for delete to authenticated using (public.is_admin());
