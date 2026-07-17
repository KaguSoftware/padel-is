import type { Metadata } from "next";
import { requireSection } from "@/lib/data/session";
import { listLedger, listExpenses, monthSummary } from "@/lib/data/finance";
import { listClients } from "@/lib/data/clients";
import { PageHeader } from "@/components/shell/page-header";
import { StatTile } from "@/components/shell/stat-tile";
import { FinanceView } from "@/components/finance/finance-view";
import { money } from "@/lib/format";

export const metadata: Metadata = { title: "Finans" };

export default async function FinancePage() {
  const ctx = await requireSection("finance");

  const [ledger, expenses, summary, clients] = await Promise.all([
    listLedger(ctx.supabase),
    listExpenses(ctx.supabase),
    monthSummary(ctx.supabase),
    listClients(ctx.supabase),
  ]);

  const net = summary.income - summary.expenses;

  return (
    <>
      <PageHeader
        title="Finans"
        description="Bu ay gelen ve giden para, üye bakiyeleri."
      />

      <div className="mb-6 flex flex-wrap gap-3">
        <StatTile label="Bu ay gelir" value={money(summary.income)} tone="positive" />
        <StatTile label="Bu ay gider" value={money(summary.expenses)} tone="negative" />
        <StatTile
          label="Net"
          value={money(net)}
          tone={net >= 0 ? "positive" : "negative"}
        />
        <StatTile
          label="Tahsil edilmemiş"
          value={money(summary.outstanding)}
          hint="Üyelerin toplam borcu"
          tone={summary.outstanding > 0 ? "negative" : "default"}
        />
      </div>

      <FinanceView
        ledger={ledger}
        expenses={expenses}
        clients={clients}
        isAdmin={ctx.isAdmin}
      />
    </>
  );
}
