import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { getSessionContext, canAccess } from "@/lib/data/session";
import { countClientsByStatus } from "@/lib/data/clients";
import { todaySummary } from "@/lib/data/bookings";
import { monthSummary } from "@/lib/data/finance";
import { PageHeader } from "@/components/shell/page-header";
import { StatTile } from "@/components/shell/stat-tile";
import { Button } from "@/components/ui/button";
import { money, formatSlot } from "@/lib/format";

export default async function DashboardPage() {
  const ctx = await getSessionContext();

  const showBookings = canAccess(ctx, "bookings");
  const showClients = canAccess(ctx, "clients");
  const showFinance = canAccess(ctx, "finance");

  // Only fetch what this user may see. A coach without the finance grant costs
  // no finance query, and RLS would return nothing anyway.
  const [today, clients, month] = await Promise.all([
    showBookings ? todaySummary(ctx.supabase) : null,
    showClients ? countClientsByStatus(ctx.supabase) : null,
    showFinance ? monthSummary(ctx.supabase) : null,
  ]);

  const firstName = ctx.profile.full_name.split(" ")[0] || "";

  return (
    <>
      <PageHeader
        title={firstName ? `Merhaba, ${firstName}` : "Panel"}
        description="Bugün kulüpte olan biten."
      />

      <div className="flex flex-wrap gap-3">
        {today && (
          <StatTile
            label="Bugünkü rezervasyon"
            value={String(today.count)}
            hint={money(today.revenue)}
          />
        )}
        {clients && (
          <StatTile
            label="Aktif üye"
            value={String(clients.active)}
            hint={`${clients.total} toplam`}
          />
        )}
        {month && (
          <>
            <StatTile label="Bu ay gelir" value={money(month.income)} tone="positive" />
            <StatTile
              label="Tahsil edilmemiş"
              value={money(month.outstanding)}
              tone={month.outstanding > 0 ? "negative" : "default"}
            />
          </>
        )}
      </div>

      {today && (
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-medium">Sıradaki</h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/bookings">
                Tüm program
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>

          {today.upcoming.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
              <CalendarDays className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-sm text-muted-foreground">
                Bugün için kalan rezervasyon yok.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-border">
              {today.upcoming.map((b) => (
                <Link
                  key={b.id}
                  href="/bookings"
                  className="flex items-center gap-4 border-b border-border px-4 py-3 transition-colors duration-150 last:border-0 hover:bg-muted/50"
                >
                  <span className="w-28 shrink-0 text-sm font-medium tabular-nums">
                    {formatSlot(b.starts_at, b.ends_at)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {b.resource?.name ?? "—"}
                  </span>
                  <span className="min-w-0 truncate text-sm text-muted-foreground">
                    {b.client?.full_name ?? "Misafir"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
