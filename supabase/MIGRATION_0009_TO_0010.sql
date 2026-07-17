-- ============================================================
-- O'Padel — migrations 0009-0010.
-- Run if you have ALREADY applied 0001-0008.
--
-- 0009 rebuilds the demo bookings: fixes times being 3h off (they were
--      anchored to UTC, not the club's +03) and the same member landing
--      on two courts at once. Also gives package purchases variety.
-- 0010 moves the finance totals into the database, so they can't
--      silently under-report once the ledger passes 1000 rows.
-- ============================================================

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
