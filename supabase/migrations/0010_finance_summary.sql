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
