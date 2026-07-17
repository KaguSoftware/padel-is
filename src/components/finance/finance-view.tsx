"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Wallet, Trash2 } from "lucide-react";
import { deleteExpense } from "@/lib/actions/finance";
import { useAction } from "@/lib/use-action";
import { PaymentDialog, ChargeDialog, ExpenseDialog } from "./finance-dialogs";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { moneyExact, money, formatDateTime, formatDate } from "@/lib/format";
import {
  LEDGER_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  EXPENSE_CATEGORY_LABELS,
  type Client,
  type Expense,
} from "@/lib/types";
import type { LedgerRow } from "@/lib/data/finance";

type Tab = "ledger" | "expenses";

export function FinanceView({
  ledger,
  expenses,
  clients,
  isAdmin,
}: {
  ledger: LedgerRow[];
  expenses: Expense[];
  clients: Client[];
  isAdmin: boolean;
}) {
  const [tab, setTab] = useState<Tab>("ledger");
  const { pending, run } = useAction();

  const tabs: { id: Tab; label: string; count: number }[] = useMemo(
    () => [
      { id: "ledger", label: "Hareketler", count: ledger.length },
      { id: "expenses", label: "Giderler", count: expenses.length },
    ],
    [ledger.length, expenses.length],
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Finans görünümü" className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                tab === t.id
                  ? "bg-background font-medium text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">{t.count}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ExpenseDialog />
          <ChargeDialog clients={clients} />
          <PaymentDialog clients={clients} />
        </div>
      </div>

      {tab === "ledger" ? (
        ledger.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Henüz hareket yok"
            description="Rezervasyon ücretleri ve ödemeler burada birikir. İlk ödemeyi kaydedin."
            action={<PaymentDialog clients={clients} />}
            signature
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[42rem] text-sm">
              <caption className="sr-only">Finansal hareketler</caption>
              <thead>
                <tr className="border-b border-border text-left">
                  <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Tarih</th>
                  <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Üye</th>
                  <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Tür</th>
                  <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Açıklama</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium text-muted-foreground">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((e) => {
                  // Negative = money in. Showing the raw sign would read as
                  // "minus 900" for a payment received, which is nonsense at a
                  // desk — so the sign becomes colour + direction.
                  const isIncome = e.amount < 0;
                  return (
                    <tr key={e.id} className="border-b border-border transition-colors duration-150 last:border-0 hover:bg-muted/50">
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums">
                        {formatDateTime(e.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        {e.client ? (
                          <Link href={`/clients/${e.client.id}`} className="rounded-sm underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                            {e.client.full_name}
                          </Link>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-muted-foreground">{LEDGER_KIND_LABELS[e.kind]}</span>
                        {e.method && (
                          <span className="ml-1.5 text-xs text-muted-foreground/70">
                            · {PAYMENT_METHOD_LABELS[e.method]}
                          </span>
                        )}
                      </td>
                      <td className="max-w-64 truncate px-4 py-3 text-muted-foreground">{e.description}</td>
                      <td className={cn("whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums", isIncome ? "text-[var(--success)]" : "text-foreground")}>
                        {isIncome ? "+" : "−"}
                        {moneyExact(Math.abs(e.amount))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : expenses.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Henüz gider yok"
          description="Kira, maaş, bakım — kulübün ödediği her şey burada."
          action={<ExpenseDialog />}
          signature
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[36rem] text-sm">
            <caption className="sr-only">Giderler</caption>
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Tarih</th>
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Kategori</th>
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Açıklama</th>
                <th scope="col" className="px-4 py-3 text-right font-medium text-muted-foreground">Tutar</th>
                {isAdmin && <th scope="col" className="px-4 py-3"><span className="sr-only">Sil</span></th>}
              </tr>
            </thead>
            <tbody>
              {expenses.map((x) => (
                <tr key={x.id} className="border-b border-border transition-colors duration-150 last:border-0 hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums">{formatDate(x.spent_on)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {EXPENSE_CATEGORY_LABELS[x.category]}
                    </span>
                  </td>
                  <td className="max-w-72 truncate px-4 py-3">{x.description}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums">{money(x.amount)}</td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => run(() => deleteExpense(x.id), { success: "Gider silindi." })}
                        aria-label={`${x.description} giderini sil`}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
