import type { Metadata } from "next";
import { requireSection } from "@/lib/data/session";
import { listBookings } from "@/lib/data/bookings";
import { listResources, listActivityTypes } from "@/lib/data/resources";
import { monthSummary, listExpenses } from "@/lib/data/finance";
import { countClientsByStatus } from "@/lib/data/clients";
import { PageHeader } from "@/components/shell/page-header";
import { StatTile } from "@/components/shell/stat-tile";
import { ReportsView } from "@/components/reports/reports-view";
import { money } from "@/lib/format";

export const metadata: Metadata = { title: "Raporlar" };

export default async function ReportsPage() {
  const ctx = await requireSection("reports");

  // This month so far.
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);

  const [bookings, resources, activityTypes, summary, expenses, clients] =
    await Promise.all([
      listBookings(ctx.supabase, start.toISOString(), end.toISOString()),
      listResources(ctx.supabase),
      listActivityTypes(ctx.supabase),
      monthSummary(ctx.supabase),
      listExpenses(ctx.supabase),
      countClientsByStatus(ctx.supabase),
    ]);

  const net = summary.income - summary.expenses;
  const billable = bookings.filter((b) => b.status !== "cancelled");

  return (
    <>
      <PageHeader
        title="Raporlar"
        description="Bu ayın özeti: doluluk, gelir, gider."
      />

      <div className="mb-6 flex flex-wrap gap-3">
        <StatTile label="Bu ay rezervasyon" value={String(billable.length)} />
        <StatTile label="Gelir" value={money(summary.income)} tone="positive" />
        <StatTile label="Gider" value={money(summary.expenses)} tone="negative" />
        <StatTile label="Net" value={money(net)} tone={net >= 0 ? "positive" : "negative"} />
        <StatTile label="Aktif üye" value={String(clients.active)} hint={`${clients.total} toplam`} />
      </div>

      <ReportsView
        bookings={bookings}
        resources={resources}
        activityTypes={activityTypes}
        expenses={expenses}
      />
    </>
  );
}
