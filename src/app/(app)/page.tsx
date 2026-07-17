import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { getSessionContext, canAccess } from "@/lib/data/session";
import { countClientsByStatus } from "@/lib/data/clients";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";

export default async function DashboardPage() {
  const ctx = await getSessionContext();
  const showClients = canAccess(ctx, "clients");

  // Only the clients module exists so far, so only its numbers are real. The
  // dashboard grows a row per module rather than shipping fake tiles now.
  const counts = showClients
    ? await countClientsByStatus(ctx.supabase)
    : null;

  const firstName = ctx.profile.full_name.split(" ")[0] || "";

  return (
    <>
      <PageHeader
        title={firstName ? `Merhaba, ${firstName}` : "Panel"}
        description="O'Padel kulüp yönetim sistemi."
      />

      {counts && (
        <div className="flex flex-wrap gap-3">
          <Link
            href="/clients"
            className="group flex min-w-56 flex-1 items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors duration-150 hover:border-accent-ink/40"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted">
              <Users className="size-5 text-muted-foreground" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-semibold leading-none">
                {counts.total}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                üye · {counts.active} aktif
              </span>
            </span>
            <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        </div>
      )}

      {/* SCOPE(P1): the dashboard is deliberately one tile. GROWS LATER -> today's
          bookings, court occupancy, and revenue land as their modules do. Saying
          so beats an empty screen that looks broken. */}
      <div className="mt-8 rounded-lg border border-dashed border-border p-6">
        <h2 className="font-display text-base font-medium">Yakında</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground text-pretty">
          Bugünün rezervasyonları, kort doluluğu ve günlük ciro bu panelde
          görünecek. Şu anda yalnızca <strong className="font-medium">Üyeler</strong>{" "}
          modülü hazır.
        </p>
        {showClients && (
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href="/clients">
              Üyelere git
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        )}
      </div>
    </>
  );
}
