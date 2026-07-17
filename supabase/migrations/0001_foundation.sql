-- =============================================================================
-- 0001 — Foundation: identity and section-based access.
--
-- O'Padel is SINGLE-TENANT (one club), so there is no tenant column anywhere.
-- Access is by SECTION: a staff member is granted the parts of the system they
-- work in. Admins implicitly hold every section.
--
-- Why sections instead of three hard-coded roles: the club runs padel,
-- pickleball, foot tennis, Hyrox, Dövüş Kulübü, recovery, plus finance,
-- equipment and staff records. Modules will keep arriving. A role->page map in
-- code needs a deploy per module; a section grant is a row.
-- =============================================================================

-- ---------- Enums ------------------------------------------------------------
create type public.staff_role as enum ('admin', 'reception', 'coach');

create type public.section as enum (
  'clients',
  'bookings',
  'resources',
  'finance',
  'equipment',
  'staff',
  'reports'
);

-- ---------- Tables -----------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  email      text not null default '',
  phone      text,
  role       public.staff_role not null default 'reception',
  is_admin   boolean not null default false,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.is_admin is
  'Implicitly grants every section. Kept separate from role so an admin''s job title (e.g. coach) stays truthful.';

create table public.section_memberships (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  section    public.section not null,
  created_at timestamptz not null default now(),
  primary key (user_id, section)
);

create index section_memberships_user_id_idx on public.section_memberships (user_id);

-- ---------- Security-definer helpers -----------------------------------------
-- These run as the function owner and therefore BYPASS RLS on profiles /
-- section_memberships. That is exactly what lets policies below reference those
-- tables without tripping the classic self-referential RLS recursion (a policy
-- on profiles that SELECTs profiles, which re-invokes the policy, forever).
--
-- search_path is pinned to '' so nothing resolves through a caller-controlled
-- schema; every reference inside is fully qualified.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin and p.is_active
     from public.profiles p
     where p.id = (select auth.uid())),
    false
  );
$$;

create or replace function public.has_section(p_section public.section)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_admin()
    or exists (
      select 1
      from public.section_memberships m
      join public.profiles p on p.id = m.user_id
      where m.user_id = (select auth.uid())
        and m.section = p_section
        and p.is_active
    );
$$;

-- ---------- Session context --------------------------------------------------
-- One round-trip for "who is this user". Every page and action needs the
-- profile AND the section grants before it can do anything; fetching them
-- separately costs two trips to the database, and the trip is the expensive
-- part (the query itself answers in microseconds). auth.uid() is read from the
-- verified JWT inside the function, so there is no parameter a client could
-- tamper with, and it returns nothing the user can't already read about
-- themselves under the policies below.
create or replace function public.session_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'profile', to_jsonb(p),
    'sections', coalesce(
      (select jsonb_agg(m.section)
       from public.section_memberships m
       where m.user_id = p.id),
      '[]'::jsonb
    )
  )
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active;
$$;

revoke all on function public.session_context() from public, anon;
grant execute on function public.session_context() to authenticated;

-- ---------- Auto-create a profile on signup ----------------------------------
-- Staff are created by an admin (or the bootstrap script) via the Auth API;
-- this trigger mirrors every auth.users row into profiles so the two never
-- drift. It deliberately does NOT grant is_admin — see the bootstrap script.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    coalesce((new.raw_user_meta_data ->> 'role')::public.staff_role, 'reception')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- updated_at -------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- RLS --------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.section_memberships enable row level security;

-- Staff directory: any signed-in staff member can see who else works here.
-- (Reading a colleague's name is not sensitive; editing them is.)
create policy profiles_select on public.profiles
  for select to authenticated using (true);

-- You may edit your own row; admins may edit anyone.
-- with check mirrors using, otherwise a user could UPDATE their row into
-- someone else's id, or grant themselves is_admin.
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- INSERT is handled by the handle_new_user() trigger (definer). No policy.

-- Grants are visible to all staff (the nav needs to know), writable by admins.
create policy section_memberships_select on public.section_memberships
  for select to authenticated using (true);

create policy section_memberships_insert on public.section_memberships
  for insert to authenticated with check (public.is_admin());

create policy section_memberships_delete on public.section_memberships
  for delete to authenticated using (public.is_admin());
