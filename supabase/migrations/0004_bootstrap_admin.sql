-- =============================================================================
-- 0004 — Bootstrap the first admin.
--
-- The chicken-and-egg: this system is single-tenant and staff-only, so there is
-- no public signup, and section grants can only be handed out by an admin.
-- Nobody can create the first admin from inside the app.
--
-- This closes it once. It backfills a profiles row for any auth user that
-- predates the handle_new_user() trigger (i.e. anyone created before 0001 ran),
-- then promotes the address below to admin.
--
-- CHANGE THIS EMAIL to the real O'Padel operations account before go-live, and
-- demote/remove the test account:
--   update public.profiles set is_admin = false, is_active = false
--   where email = 'testuser@gmail.com';
--
-- Idempotent: re-running promotes the same row again and inserts nothing new.
-- =============================================================================

-- 1. Backfill profiles for auth users created before the trigger existed.
insert into public.profiles (id, full_name, email, role)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)),
  coalesce(u.email, ''),
  coalesce((u.raw_user_meta_data ->> 'role')::public.staff_role, 'reception')
from auth.users u
on conflict (id) do nothing;

-- 2. Promote the founding account. is_admin implicitly grants every section, so
--    there are no section_memberships rows to write.
update public.profiles
set is_admin  = true,
    role      = 'admin',
    is_active = true,
    full_name = case when full_name = '' then 'O''Padel Yönetici' else full_name end
where email = 'testuser@gmail.com';

-- 3. Fail loudly rather than leaving a system nobody can administer. A silent
--    no-op here would look like success and lock everyone out.
do $$
begin
  if not exists (select 1 from public.profiles where is_admin) then
    raise exception
      'Bootstrap failed: no admin exists. Create the auth user first (Supabase dashboard -> Authentication -> Users), then re-run this migration.';
  end if;
end $$;
