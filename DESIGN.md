# Design

## Theme

Light and dark, both first-class, following the OS by default. Reception works at a bright desk by
the door; coaches check schedules on a phone in a dim corridor between sessions. Neither is the
"real" one.

Mood: *the club at 7am — courts swept, lines crisp, nothing decorative*. The tool disappears into
the task.

## Register

**Product.** Design serves the work. The bar is earned familiarity: a member of staff who has used
any decent booking tool should trust this one immediately and never pause at a subtly-off control.
The public site (opadel.co) is marketing — GSAP, parallax, magic cursor, split-text reveals. **None
of that belongs here.** Same brand, different job.

## Color (OKLCH)

Strategy: **Restrained** — near-neutral surfaces, the lime on ≤10% of the surface.

Taken from the live site's own tokens (`opadel.co/public/template/css/custom.css`), not invented:

| Site token | Value | Ours |
|---|---|---|
| `--accent-color` | `#c5d61d` | `--accent: oklch(0.835 0.184 115.5)` — unchanged, exact |
| `--primary-color` | `#000000` | `--primary: oklch(0.145 0 0)` |
| `--bg-color` | `#F7F7F7` | `--background: oklch(1 0 0)` (pure white; see below) |
| `--text-color` | `#808080` | **rejected** — fails AA at 3.69:1 |

### The rule that shapes everything

Measured, not eyeballed (`npm run check:contrast`):

```
white text on the lime  =  1.57:1   unreadable
black text on the lime  = 12.00:1
```

**The lime is a surface for black text. It is never a fill under white text.** So:

- `--primary` is near-black and primary buttons are black with white labels. In dark mode this
  inverts to a white button with black label. The lime is *not* the button color.
- `--accent` is the lime, spent only on: the active nav item, the focus ring, key CTAs, "live now"
  state, and chart series 1. Nowhere else. If everything is highlighted, nothing is.
- `--accent-ink` is the lime rewritten as **text** on light surfaces. The brand lime at L 0.835 only
  reaches 3.54:1 on white, and naively darkening it falls out of the sRGB gamut (the browser clips
  it to a color you didn't author). Solved for the lightest in-gamut lime at hue 115.5 clearing
  4.5:1: `oklch(0.54 0.123 115.5)` → `#6c7600` → 4.94:1. In dark mode no such variant is needed —
  the brand lime hits 12.26:1 on the background.
- The site's body gray fails WCAG AA. `--muted-foreground` is 7.77:1 instead. Staff read dense
  tables all day; elegance that can't be read is not elegance.

Surfaces are pure neutral (chroma 0). The brand's character lives in the lime and the typography,
never in a tinted canvas.

**Semantic:** success `oklch(0.55 0.13 150)` · warning `oklch(0.68 0.15 70)` · destructive
`oklch(0.577 0.245 27.325)`. Full saturation only on active states.

Every pairing is verified in both themes by `scripts/check-contrast.mjs`, which runs in CI-able form
via `npm run check:contrast`. **A failure there is a bug, not a suggestion.** It has already caught
two real ones.

## Typography

The site's two families, both already on Google Fonts:

- **Manrope** — everything: body, labels, buttons, tables, data.
- **Bricolage Grotesque** (`font-display`) — page titles and dialog titles only. It's a
  personality face; in a data row it would be noise.

They pair on a real contrast axis (geometric-humanist sans vs. a quirky grotesque), not as two
lookalike sans-serifs.

Both load `latin-ext` — non-negotiable for Turkish (ş ğ ı İ ö ç ü). Fixed rem scale, not fluid;
users sit at a consistent DPI and a clamp-scaled heading in a sidebar looks worse, not better.
`font-variant-numeric: tabular-nums` globally so money and phone columns line up.

## Shape & density

Radius `0.625rem`. Control height `h-9`. Comfortable, not cramped: reception is typing while someone
waits at the desk.

## Components

shadcn/ui on Radix (`radix-nova`, base neutral, CSS variables). Every interactive element ships
**default · hover · focus · active · disabled · loading · error**.

- Loading is **skeletons** that hold the table's shape, never a spinner in the middle of content.
- **Empty states teach.** "Henüz üye yok" explains that bookings and payments hang off members, and
  offers the button. A separate "no search results" state exists, because a filter that found
  nothing is a different problem from a club with no members.
- Active nav is a full tinted shape. **Never a side-stripe.**
- Destructive actions confirm, and the dialog points at the non-destructive alternative
  (deactivate rather than delete).

## Layout

Fixed 240px sidebar (the second neutral layer) + sticky topbar. Responsive is **structural**:
sidebar → mobile slide-over (Sheet), tables scroll inside their own container so the page body never
scrolls sideways. Flex for 1D, Grid for 2D.

## Motion

150–250ms, ease-out, state-conveying only: hover, focus, selection, loading. No page-load
choreography — staff load into a task, they don't want to watch it arrive. `prefers-reduced-motion`
kills all of it globally in `globals.css`.

## Signature

**The court line** — one lime rule, faded at both ends, echoing the painted line on a padel court.
It appears in exactly two places: the login screen and large empty states. Never in the working
chrome. The daily UI stays quiet; the personality lives in the accent and those two moments.

## Anti-references

- The site's own marketing motion. Right for a landing page, wrong for a tool used 40 hours a week.
- Lime-as-primary-button. It's the brand color, so the reflex is to paint the CTA with it — it fails
  contrast outright.
- Dashboard tiles of fake data. The dashboard shows one real number and says plainly what isn't
  built yet.
