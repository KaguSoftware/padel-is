"use client";

import { useMemo, useState } from "react";
import { Dumbbell, Search, X } from "lucide-react";
import { EquipmentDialog } from "./equipment-dialog";
import { EmptyState } from "@/components/shell/empty-state";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { money } from "@/lib/format";
import {
  EQUIPMENT_CONDITION_LABELS,
  type ActivityType,
  type Equipment,
  type EquipmentCondition,
} from "@/lib/types";

// Only the states that need someone to DO something carry colour.
const CONDITION_STYLES: Record<EquipmentCondition, string> = {
  new: "bg-muted text-foreground",
  good: "bg-muted text-muted-foreground",
  worn: "bg-[var(--warning)]/15 text-foreground",
  broken: "bg-destructive/12 text-destructive",
  retired: "bg-muted text-muted-foreground/70",
};

export function EquipmentView({
  equipment,
  activityTypes,
}: {
  equipment: Equipment[];
  activityTypes: ActivityType[];
  isAdmin: boolean;
}) {
  const [tab, setTab] = useState<string>("all");
  const [term, setTerm] = useState("");

  const typeById = useMemo(
    () => new Map(activityTypes.map((t) => [t.id, t])),
    [activityTypes],
  );

  const tabs = useMemo(() => {
    const used = new Set(equipment.map((e) => e.activity_type_id).filter(Boolean));
    return activityTypes.filter((t) => used.has(t.id));
  }, [equipment, activityTypes]);

  const visible = useMemo(() => {
    const q = term.trim().toLocaleLowerCase("tr-TR");
    return equipment.filter((e) => {
      if (tab !== "all" && e.activity_type_id !== tab) return false;
      if (!q) return true;
      return (
        e.name.toLocaleLowerCase("tr-TR").includes(q) ||
        (e.location ?? "").toLocaleLowerCase("tr-TR").includes(q)
      );
    });
  }, [equipment, tab, term]);

  const totalValue = useMemo(
    () => equipment.reduce((s, e) => s + (e.purchase_price ?? 0) * e.quantity, 0),
    [equipment],
  );

  const needsAttention = equipment.filter(
    (e) => e.condition === "broken" || e.condition === "worn",
  ).length;

  if (equipment.length === 0) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="Henüz ekipman yok"
        description="Raketler, toplar, Hyrox ve Dövüş Kulübü ekipmanları — kulübün sahip olduğu her şeyi buraya ekleyin."
        action={<EquipmentDialog activityTypes={activityTypes} />}
        signature
      />
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="İsim veya konum"
            aria-label="Ekipman ara"
            className="pl-9"
          />
          {term && (
            <button
              type="button"
              onClick={() => setTerm("")}
              aria-label="Aramayı temizle"
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div role="tablist" aria-label="Türe göre filtrele" className="flex flex-wrap items-center gap-0.5 rounded-lg bg-muted p-0.5">
          {[{ id: "all", name: "Tümü" }, ...tabs].map((t) => {
            const selected = tab === t.id;
            const count =
              t.id === "all"
                ? equipment.length
                : equipment.filter((e) => e.activity_type_id === t.id).length;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                  selected ? "bg-background font-medium text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.name}
                <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="ml-auto">
          <EquipmentDialog activityTypes={activityTypes} />
        </div>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        Toplam değer <span className="font-medium text-foreground tabular-nums">{money(totalValue)}</span>
        {needsAttention > 0 && <> · {needsAttention} parça bakım veya değişim bekliyor</>}
      </p>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">Ekipman listesi</caption>
          <thead>
            <tr className="border-b border-border text-left">
              <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Ekipman</th>
              <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Adet</th>
              <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Durum</th>
              <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Konum</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">İşlemler</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => {
              const type = e.activity_type_id ? typeById.get(e.activity_type_id) : null;
              return (
                <tr key={e.id} className="border-b border-border transition-colors duration-150 last:border-0 hover:bg-muted/50">
                  <td className="px-4 py-3">
                    <span className="block font-medium">{e.name}</span>
                    {type && <span className="block text-xs text-muted-foreground">{type.name}</span>}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{e.quantity}</td>
                  <td className="px-4 py-3">
                    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", CONDITION_STYLES[e.condition])}>
                      {EQUIPMENT_CONDITION_LABELS[e.condition]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{e.location ?? "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <EquipmentDialog item={e} activityTypes={activityTypes} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
