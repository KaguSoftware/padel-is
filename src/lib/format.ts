// Formatting lives here so money and dates look identical everywhere. A second
// spelling of "₺" or a hand-rolled date is how a UI starts to feel sloppy.

const TRY = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const TRY_EXACT = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
});

/**
 * Kuruş -> "₺2.500". Everything in the database is integer kuruş; this is the
 * ONLY place that divides by 100. If you find yourself writing `/ 100`
 * elsewhere, use this instead.
 */
export function money(kurus: number): string {
  return TRY.format(kurus / 100);
}

/** Kuruş -> "₺2.500,00". For ledgers and invoices, where the kuruş matter. */
export function moneyExact(kurus: number): string {
  return TRY_EXACT.format(kurus / 100);
}

/** "2.500" -> 250000 kuruş. Accepts what a Turkish user actually types. */
export function parseMoney(input: string): number | null {
  const cleaned = input.trim().replace(/[₺\s.]/g, "").replace(",", ".");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

const DATE = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const DATE_SHORT = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
});

const TIME = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
});

const WEEKDAY = new Intl.DateTimeFormat("tr-TR", { weekday: "long" });

export const formatDate = (iso: string) => DATE.format(new Date(iso));
export const formatDateShort = (iso: string) => DATE_SHORT.format(new Date(iso));
export const formatTime = (iso: string) => TIME.format(new Date(iso));
export const formatWeekday = (iso: string) => WEEKDAY.format(new Date(iso));
export const formatDateTime = (iso: string) =>
  `${DATE_SHORT.format(new Date(iso))} ${TIME.format(new Date(iso))}`;

/** "09:00 – 10:30" for a booking row. */
export function formatSlot(startIso: string, endIso: string): string {
  return `${TIME.format(new Date(startIso))} – ${TIME.format(new Date(endIso))}`;
}

/** Turkish phone: +905321234567 -> "0532 123 45 67", as staff read it. */
export function formatPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("90") ? digits.slice(2) : digits;
  if (local.length !== 10) return phone;
  return `0${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 8)} ${local.slice(8)}`;
}

/** Two-letter initials, Turkish-aware (i -> İ, not I). */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}

/** Today at 00:00 local, as an ISO string — the anchor for "today" queries. */
export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** YYYY-MM-DD in LOCAL time. toISOString() would shift the day in +03. */
export function toDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
