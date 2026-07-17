"use client";

import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/shell/empty-state";
import { cn } from "@/lib/utils";
import { money } from "@/lib/format";
import { EXPENSE_CATEGORY_LABELS, type ActivityType, type Expense, type Resource } from "@/lib/types";
import type { BookingRow } from "@/lib/data/bookings";

type Tab = "resources" | "activities" | "expenses";

/**
 * A horizontal bar. Plain CSS width — a charting library for a proportion this
 * simple would be 40kB to draw a rectangle.
 */
function Bar({
  label,
  value,
  max,
  display,
}: {
  label: string;
  value: number;
  max: number;
  display: string;
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="grid grid-cols-[10rem_1fr_auto] items-center gap-3 py-1.5">
      <span className="truncate text-sm" title={label}>{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${label}: ${display}`}>
        <span
          className="block h-full rounded-full bg-accent transition-[width] duration-300 [transition-timing-function:var(--ease-out-quart)]"
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="text-sm tabular-nums text-muted-foreground">{display}</span>
    </div>
  );
}

export function ReportsView({
  bookings,
  resources,
  activityTypes,
  expenses,
}: {
  bookings: BookingRow[];
  resources: Resource[];
  activityTypes: ActivityType[];
  expenses: Expense[];
}) {
  const [tab, setTab] = useState<Tab>("resources");

  const billable = useMemo(
    () => bookings.filter((b) => b.status !== "cancelled"),
    [bookings],
  );

  // Revenue per resource — which courts actually earn.
  const byResource = useMemo(() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const r of resources) map.set(r.id, { name: r.name, count: 0, revenue: 0 });
    for (const b of billable) {
      const row = map.get(b.resource_id);
      if (!row) continue;
      row.count++;
      row.revenue += b.price;
    }
    return [...map.values()].filter((r) => r.count > 0).sort((a, b) => b.revenue - a.revenue);
  }, [billable, resources]);

  const byActivity = useMemo(() => {
    const resourceType = new Map(resources.map((r) => [r.id, r.activity_type_id]));
    const typeName = new Map(activityTypes.map((t) => [t.id, t.name]));
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const b of billable) {
      const typeId = resourceType.get(b.resource_id);
      const name = (typeId && typeName.get(typeId)) || "Diğer";
      const row = map.get(name) ?? { name, count: 0, revenue: 0 };
      row.count++;
      row.revenue += b.price;
      map.set(name, row);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [billable, resources, activityTypes]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      const label = EXPENSE_CATEGORY_LABELS[e.category];
      map.set(label, (map.get(label) ?? 0) + e.amount);
    }
    return [...map.entries()]
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);
  }, [expenses]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "resources", label: "Alanlara göre" },
    { id: "activities", label: "Aktiviteye göre" },
    { id: "expenses", label: "Gider dağılımı" },
  ];

  if (billable.length === 0 && expenses.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="Rapor için henüz veri yok"
        description="Rezervasyonlar ve giderler biriktikçe bu sayfa doluluk ve gelir dağılımını gösterecek."
        signature
      />
    );
  }

  const maxResource = Math.max(...byResource.map((r) => r.revenue), 1);
  const maxActivity = Math.max(...byActivity.map((a) => a.revenue), 1);
  const maxCategory = Math.max(...byCategory.map((c) => c.total), 1);

  return (
    <>
      <div role="tablist" aria-label="Rapor türü" className="mb-5 flex flex-wrap items-center gap-0.5 rounded-lg bg-muted p-0.5">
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
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-5">
        {tab === "resources" && (
          <>
            <h2 className="mb-4 font-display text-base font-medium">Alanlara göre gelir</h2>
            {byResource.length === 0 ? (
              <p className="text-sm text-muted-foreground">Bu ay rezervasyon yok.</p>
            ) : (
              byResource.map((r) => (
                <Bar
                  key={r.name}
                  label={r.name}
                  value={r.revenue}
                  max={maxResource}
                  display={`${money(r.revenue)} · ${r.count}`}
                />
              ))
            )}
          </>
        )}

        {tab === "activities" && (
          <>
            <h2 className="mb-4 font-display text-base font-medium">Aktiviteye göre gelir</h2>
            {byActivity.length === 0 ? (
              <p className="text-sm text-muted-foreground">Bu ay rezervasyon yok.</p>
            ) : (
              byActivity.map((a) => (
                <Bar
                  key={a.name}
                  label={a.name}
                  value={a.revenue}
                  max={maxActivity}
                  display={`${money(a.revenue)} · ${a.count}`}
                />
              ))
            )}
          </>
        )}

        {tab === "expenses" && (
          <>
            <h2 className="mb-4 font-display text-base font-medium">Gider dağılımı</h2>
            {byCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">Kayıtlı gider yok.</p>
            ) : (
              byCategory.map((c) => (
                <Bar key={c.name} label={c.name} value={c.total} max={maxCategory} display={money(c.total)} />
              ))
            )}
          </>
        )}
      </div>
    </>
  );
}
