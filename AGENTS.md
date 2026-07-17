<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# O'Padel — conventions

Companions: **PRODUCT.md** (who/why) · **DESIGN.md** (how it looks) · **HANDOFF.md** (where we are).

## Two Next 16 facts that will bite

1. **`middleware.ts` is now `proxy.ts`.** It lives at `src/proxy.ts` and exports a named `proxy`
   function. Verified against `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`.
   The proxy only refreshes the session — it is an optimistic check, not authorization.
2. **`cookies()`, `params` and `searchParams` are async.** Await them.

## Stack

Next 16.2.10 · React 19.2.4 (pinned exact, no caret) · Tailwind v4 (CSS-first, `@theme inline` in
`globals.css`, **no `tailwind.config.js`**) · shadcn/ui on `radix-ui` (the unified package, not
`@radix-ui/react-*`) · `@supabase/ssr` · next-themes · sonner.

**Deliberately absent**: tanstack-query, react-hook-form, any ORM, `database.types.ts` codegen. The
pattern is Server Components + server actions + `revalidatePath`, native `<form action={...}>` with
`useActionState`, raw `supabase-js` against hand-written SQL. Don't reintroduce these without a
reason that survives being written down.

## The read/write split

- **`src/lib/data/*`** — reads. `cache()`-wrapped, take the request's `supabase` client as their
  first argument. Never mutate.
- **`src/lib/actions/*`** — writes. `"use server"`, return `ActionResult` from
  `src/lib/actions/types.ts`. Always start with a guard (`requireSection` / `requireAdmin`).
- **`src/lib/use-action.ts`** — the only way a client component fires an action. Optimistic → run →
  rollback + toast on failure. Don't hand-roll a second pattern.

Two form shapes, both legitimate:
- `useActionState` needs `(prevState, formData)`. Bind extra args: `action.bind(null, id)`.
- `useAction().run()` takes plain args, for buttons rather than forms.

## Security

- **RLS is the authorization**, not the UI. `requireSection()` exists to avoid showing an empty
  screen where "no permission" is the honest answer — it is not what keeps data safe. Every table
  gets policies.
- Helpers that policies call are `security definer` with `set search_path = ''` and fully-qualified
  references. That's what dodges self-referential RLS recursion; don't "simplify" it away.
- **`createServiceClient()` bypasses RLS entirely.** Every call site checks authorization itself
  first. It's `server-only` so importing it into a client component is a build error.
- `session_context()` reads `auth.uid()` internally — no parameter for a client to tamper with.

## Access model

Single-tenant, so there is **no `club_id` anywhere**. Access is per-**section** (`clients`,
`bookings`, `resources`, `finance`, `equipment`, `staff`, `reports`). `is_admin` implicitly grants
every section, in SQL (`has_section()`) and in TS (`canAccess()`) — keep those two in step.

## Database

Hand-written SQL in `supabase/migrations/`, numbered, applied by `npm run db:migrate` (raw `pg`,
tracked in `public._migrations`, each file in its own transaction). Needs `SUPABASE_DB_URL` (the
**session pooler** string) in `.env.local`.

No `SUPABASE_DB_URL`? `supabase/ALL_MIGRATIONS.sql` is a regenerable bundle for the dashboard SQL
editor. It's a fallback, not the source — edit the numbered files.

`src/lib/types.ts` mirrors the schema by hand. Change a migration, change that file.

## Design

**Read DESIGN.md before touching UI.** The one rule to internalise: the brand lime `#c5d61d` carries
**black text only** (white on it is 1.57:1). `--primary` is black; the lime is `--accent`.

`npm run check:contrast` verifies every pairing in both themes. It has already caught two real bugs.
A failure is a bug, not a suggestion. Change a color token in `globals.css` → mirror it in
`scripts/check-contrast.mjs` → re-run.

## Turkish

The UI is Turkish; code, comments and commits are English. Fonts must load `latin-ext` or ş/ğ/ı/İ
break. Use `toLocaleUpperCase("tr-TR")` — the dotless-ı rule means the default is wrong.

## Marking partial scope

Anything deliberately shipped small carries a `// SCOPE(<phase>): … GROWS LATER → …` tag in code,
a row in HANDOFF.md's scope ledger, and a visible "yakında" affordance. All three, so nobody
mistakes 10%-done for finished.
