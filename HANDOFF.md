# O'Padel — Handoff

> Read this first when starting a fresh chat. Companions: **PRODUCT.md** (who/why) ·
> **DESIGN.md** (how it looks) · **AGENTS.md** (conventions + Next 16 traps).

## Working style

- **Collaborate.** Agree before locking significant or user-facing decisions; propose with a
  recommendation rather than committing unilaterally.
- **Plan mode** for non-trivial work; the owner approves before build.
- **Make partial scope obvious.** Anything deliberately small gets all three: a row in the scope
  ledger below, a `// SCOPE(<phase>): … GROWS LATER → …` tag in code, and a visible "yakında"
  affordance. 10%-done must never read as finished.
- **Verify, don't claim.** If it wasn't run, say so.
- Keep this file honest — edit in place, don't just append.

## What this is

The internal system for **O'Padel** (İstanbul Sarıyer Padel & Wellness Kulübü) — staff-only, no
member portal. The club is far more than padel: 2 padel courts, 2 pickleball courts, foot tennis,
Hyrox (O'People Community), Dövüş Kulübü, recovery (sauna/steam/cold plunge), O'Break Cafe, Lounge &
co-working. Their public site (opadel.co) sells it; nothing ran it. This does.

Current goal: prove the foundation with the **Üyeler (clients)** module end-to-end, then grow module
by module.

## Stack & environment

Next 16.2.10 · React 19.2.4 (pinned exact) · Tailwind v4 (no config file) · shadcn/ui on `radix-ui`
· `@supabase/ssr` · next-themes · sonner. Windows dev box. Deploy target: Vercel (not set up yet).

Supabase project `xupnjbmurvuocljdojuj`. **Confirmed: it uses ES256 asymmetric JWT keys**, which is
why `getClaims()` verifies locally instead of paying a ~300ms auth round-trip per request. If that
ever reverts to an HS256 shared secret, `getClaims()` silently falls back to a network call — still
correct, just slower.

Secrets live in `.env.local` (gitignored via `.env*`). **Never** commit them or paste them into docs.

## Conventions

See **AGENTS.md** — it's the real reference. The three that bite hardest:

1. **`middleware.ts` is `proxy.ts` in Next 16** (`src/proxy.ts`, named `proxy` export). It only
   refreshes the session; it is not authorization.
2. **RLS is the authorization.** `requireSection()` only avoids showing an empty screen where "no
   permission" is the honest answer.
3. **The lime `#c5d61d` takes black text only** (white on it = 1.57:1). `--primary` is black.

## Current status

**All eight modules are built** (commits `35984a7`, `d53af78`). `npm run build` and
`npx tsc --noEmit` pass; `npm run check:contrast` passes 16/16 in both themes.

| Module | State |
|---|---|
| Panel | Today's bookings, member count, month income, outstanding. Only queries what the user's grants allow |
| Rezervasyonlar | Day view, local status tabs, create/complete/no-show/cancel. **DB-enforced conflict prevention** |
| Üyeler | List with local tabs + Turkish search, create/edit/detail, admin-only delete |
| Kortlar & Alanlar | The club's 10 real bookable areas, grouped by activity, CRUD |
| Finans | Ledger, expenses, payments, charges, month totals, outstanding |
| Ekipman | 12 real items, condition tracking, search, CRUD |
| Personel | Roles + **section-grant toggles** (the access model made tangible) |
| Raporlar | Revenue by resource / activity / expense category |

**The three things worth knowing about the architecture:**
1. **Nothing is called "court".** A `resource` is anything bookable, an `activity_type` is what
   happens on it. Adding a court or a discipline is a row.
2. **Double-booking is impossible**, enforced by a gist exclusion constraint — not by app code,
   which cannot be atomic across two staff on two phones.
3. **One signed ledger** carries all three payment models. Balance is `sum(amount)`, never stored.

**Verified in a real browser against the live database (2026-07-17)**, via Playwright:
- Signed out → `/` returns 307 to `/login`. Sign-in as `testuser@gmail.com` works.
- 20 seed members load through RLS. Turkish search ("ayşe" → Ayşe Demir) works.
- Tabs filter **locally** — "Pasif" → 2 rows, **no URL change, no network request**.
- Detail page renders (direct GET 200, h1 "Ayşe Demir"). Dark mode toggles. No console errors.
- No horizontal overflow at 390px.
- **RLS proven both ways**: the same `clients` query returns `[]` anonymously and real rows for the
  signed-in admin. The database enforces it, not the UI.
- `session_context()` returns the profile in one round-trip. `"sections": []` for the admin is
  correct — `is_admin` grants everything implicitly.
- **Confirmed the project uses ES256 keys**, so `getClaims()` really does verify locally.

**Still unverified:** create/edit/delete write paths (only reads were driven), and a
coach-without-grant session (no second user exists yet — the RLS proof used anon vs admin).

**Migrations were applied by hand** in the Supabase SQL editor; `npm run db:migrate` has still never
run (no `SUPABASE_DB_URL`).

**Fixed during verification** — three bugs the screenshots caught that types and builds could not:
1. Every member's email rendered lime. Tailwind v4's preflight doesn't reset anchor colour, so text
   inside a `<Link>` inherited the browser default. Fixed in the base layer.
2. The lime "Aktif" badge was on ~85% of rows, making the most ordinary state the loudest thing on
   screen — exactly the failure DESIGN.md warns about. Normal is now quiet.
3. "yakında" chips out-shouted live nav items. Toned to an outline.

Plus one the contrast script caught: dark-mode `--destructive` at L 0.65 gave a white label only
3.45:1 — on the *delete* button. Held at L 0.58 (4.60:1).

## File map (key files)

| File | What it does |
|---|---|
| `src/proxy.ts` + `src/lib/supabase/proxy.ts` | Session refresh; optimistic signed-in check |
| `src/lib/data/session.ts` | `getSessionContext()`, `canAccess()`, `requireSection()`, `requireAdmin()` |
| `src/lib/actions/types.ts` | The `ActionResult` contract every action returns |
| `src/lib/use-action.ts` | The one way a client component fires an action |
| `src/app/globals.css` | The verified OKLCH token ramp + the `court-line` signature |
| `scripts/check-contrast.mjs` | Proves every pairing. Has caught 2 real bugs |
| `supabase/migrations/0001_foundation.sql` | Identity, sections, RLS helpers, `session_context()` |
| `supabase/ALL_MIGRATIONS.sql` | Regenerable bundle for the dashboard SQL editor |
| `src/components/shell/nav-items.ts` | Nav + which modules are still `comingSoon` |

## Roadmap / next steps

1. **← ACTIVE: apply `supabase/MIGRATION_0009_TO_0010.sql`.** Until it runs, `/finance` and `/` error
   (they call a `finance_summary` RPC that doesn't exist yet) and bookings show 3 hours off.
2. Verify the write paths in a browser — create/edit/delete were never driven, only reads.
3. Get `SUPABASE_DB_URL` (session pooler) into `.env.local` so `npm run db:migrate` works and the
   SQL-editor detour goes away.
4. Sell a package / burn a credit at the desk — the tables exist, the UI doesn't.
5. Client detail: show booking history + balance on the same page.
6. Deploy to Vercel.

## Deliberately partial — grows later (scope ledger)

All eight nav items are live. What's thin:

| Area | What shipped now | Intended full shape | Grows in |
|---|---|---|---|
| Client detail | Name/phone/email/status/notes | Booking history, balance, package credits on the same page | Next |
| Bookings | Day view (list). Conflict prevention is real and enforced by the DB | Week/resource grid, drag to reschedule, recurring bookings | Later |
| Packages/memberships | Tables + seed data exist; **no UI to sell or burn a credit** | Sell a package at the desk, decrement on booking, expiry warnings | Next |
| Equipment loans | `equipment_loans` table exists; **no UI** | Lend a racket to a member, see what's out | Later |
| Finance | Payments, charges, expenses, balances | Refunds, per-coach commission, exportable monthly reports | Later |
| Reports | Revenue by resource / activity / expense category, this month | Date-range picker, occupancy %, trends over time | Later |
| Lists | 200-row cap on clients, 200 on ledger | Pagination once the club outgrows it | When needed |
| Cafe / co-working | Out of scope by decision | — | — |

## Gotchas / open issues

- **Rotate the service-role key.** It was shared in plaintext in chat during setup. It bypasses RLS
  entirely.
- **`testuser@gmail.com` / `12345678` is the bootstrap admin** and is hardcoded into
  `0004_bootstrap_admin.sql`. Before go-live, change that email to the real ops account and
  deactivate the test one. The password is trivially weak.
- **The folder name is `padel i.s`** — a space and a dot. npm rejects it as a package name, so
  `create-next-app` cannot run in place here. It was scaffolded elsewhere and copied in. `package.json`
  is named `opadel-is`.
- **Copying `node_modules` over this path is pathologically slow** on Windows — it timed out. If you
  ever need to move the project, copy source and reinstall.
- **`src/lib/types.ts` mirrors the schema by hand.** No codegen. Change a migration → change that
  file.
- **`canAccess()` (TS) and `has_section()` (SQL) encode the same rule twice.** They must stay in
  step; admins implicitly hold every section in both.
- **Don't reintroduce** tanstack-query, react-hook-form, or an ORM without writing down why. Their
  absence is a decision, not an oversight.

## Running it

```bash
npm run dev              # http://localhost:3000
npm run build            # production build
npm run typecheck        # tsc --noEmit
npm run check:contrast   # verify every design token pairing (both themes)

npm run db:migrate       # needs SUPABASE_DB_URL — not yet available
# Fallback while that's missing: paste supabase/ALL_MIGRATIONS.sql into the
# Supabase dashboard SQL editor.

npm run bootstrap:admin -- <email> "<name>" "<password>"   # needs the service-role key
```
