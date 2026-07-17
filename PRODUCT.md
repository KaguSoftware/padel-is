# Product

## Register

product

## Platform

web

## Users

Staff of O'Padel (İstanbul Sarıyer Padel & Wellness Kulübü) — and only staff. Three kinds:

- **Yönetici (admin/owner)** — sees everything, grants access, is the only one who can delete.
- **Resepsiyon (front desk)** — the heaviest user. Books courts, checks members in, takes payment,
  usually with someone standing at the desk waiting. Speed matters more than beauty here.
- **Antrenör (coach)** — checks their own schedule, marks attendance. Often on a phone, between
  sessions, one-handed.

Clients are **records, not users**. They never sign in; there is no member portal. When a member
books, a staff member does it for them.

## Product Purpose

Run the club. The club is much more than padel: 2 padel courts, 2 pickleball courts, a foot-tennis
area, Hyrox performance training (O'People Community), a combat sports club (Dövüş Kulübü), a
recovery zone (sauna / steam / cold plunge), O'Break Cafe, and a Lounge & Co-working space.

The public site sells all of that. Nothing runs it. Staff have no single place to answer: who is on
which court right now, what a member owes or has left on a package, which coach is teaching what,
what equipment exists, what the club made this month.

Success is a front desk that answers any of those in one screen, and an owner who can see the
month's money without a spreadsheet.

## Positioning

One system for a club that is many clubs at once — every court, discipline and recovery room on the
same booking spine, every payment on the same member ledger.

## Brand Personality

Precise, quiet, quick. The voice is plain Turkish, the way staff actually speak: "Üye eklendi", not
"Üye kaydı başarıyla oluşturulmuştur". Errors say what went wrong and what to do, never a code.

The public brand is bold — acid lime, big type, heavy motion. That's the marketing register. Inside
the tool the same brand shows up as restraint: the lime marks what matters and nothing else.

## Anti-references

- **The club's own website**, as an interface model. GSAP scroll-triggers, parallax, a magic cursor,
  split-text reveals — correct for selling, hostile to someone doing data entry 40 hours a week.
- **A generic SaaS admin template.** Rounded-card grids of hero metrics, purple gradients,
  everything-is-a-widget dashboards.
- **Fake completeness.** Placeholder tiles and dead nav that imply modules exist. Unbuilt things say
  "yakında" and mean it.

## Design Principles

- **The desk is the constraint.** Someone is standing there. If a task takes two clicks it must not
  take four; if it needs a search, that search runs while they type.
- **Say what's real.** One honest number beats six invented ones. Partial scope is labelled, in the
  UI and in the code (`SCOPE(...)` tags + the HANDOFF ledger), so 10%-done never reads as finished.
- **Verify, don't eyeball.** Contrast is measured by a script that fails the build's intent, not
  judged by looking. The same instinct applies to RLS: prove a coach can't read finance, don't
  assume.
- **The brand serves the work.** The lime is the loudest thing here precisely because it's used
  least.
- **Model the club, not the sport.** Padel is one of seven things this place does. Anything hardcoded
  to "court" will be wrong within a month.

## Accessibility & Inclusion

WCAG 2.2 AA as the floor, enforced by `npm run check:contrast` for every token pairing in both
themes — the club's own site fails this and we deliberately don't inherit it. Full keyboard reach on
every flow; visible focus rings (lime, and it passes). Errors announced with `role="alert"`, not
just coloured red. `prefers-reduced-motion` honoured globally. Turkish text needs `latin-ext` — a
missing ş or ğ is a bug.
