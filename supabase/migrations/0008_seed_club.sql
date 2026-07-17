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
