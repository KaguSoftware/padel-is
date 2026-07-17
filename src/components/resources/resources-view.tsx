"use client";

import { useMemo, useState } from "react";
import { MapPin, Users } from "lucide-react";
import { ResourceDialog } from "./resource-dialog";
import { EmptyState } from "@/components/shell/empty-state";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ActivityType, Resource } from "@/lib/types";

export function ResourcesView({
  resources,
  activityTypes,
}: {
  resources: Resource[];
  activityTypes: ActivityType[];
  isAdmin: boolean;
}) {
  const [tab, setTab] = useState<string>("all");

  const typeById = useMemo(
    () => new Map(activityTypes.map((t) => [t.id, t])),
    [activityTypes],
  );

  // Only offer a tab for a type that actually has resources — an empty tab is a
  // dead end.
  const tabs = useMemo(() => {
    const used = new Set(resources.map((r) => r.activity_type_id).filter(Boolean));
    return activityTypes.filter((t) => used.has(t.id));
  }, [resources, activityTypes]);

  const visible = useMemo(
    () => (tab === "all" ? resources : resources.filter((r) => r.activity_type_id === tab)),
    [resources, tab],
  );

  if (resources.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title="Henüz alan yok"
        description="Kortları, stüdyoları ve recovery alanlarını ekleyin. Rezervasyonlar bunlara bağlanır."
        action={<ResourceDialog activityTypes={activityTypes} />}
        signature
      />
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Aktivite türüne göre filtrele"
          className="flex flex-wrap items-center gap-0.5 rounded-lg bg-muted p-0.5"
        >
          {[{ id: "all", name: "Tümü" }, ...tabs].map((t) => {
            const selected = tab === t.id;
            const count =
              t.id === "all"
                ? resources.length
                : resources.filter((r) => r.activity_type_id === t.id).length;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm outline-none transition-colors duration-150",
                  "focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "bg-background font-medium text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.name}
                <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="ml-auto">
          <ResourceDialog activityTypes={activityTypes} />
        </div>
      </div>

      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(17rem,1fr))]">
        {visible.map((r) => {
          const type = r.activity_type_id ? typeById.get(r.activity_type_id) : null;
          return (
            <div
              key={r.id}
              className={cn(
                "flex flex-col rounded-lg border border-border bg-card p-4",
                !r.is_active && "opacity-60",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate font-medium">{r.name}</h3>
                  {type && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{type.name}</p>
                  )}
                </div>
                {!r.is_active && (
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    Pasif
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" aria-hidden="true" />
                  {r.capacity} kişi
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {money(r.hourly_rate)}
                  <span className="font-normal text-muted-foreground">/saat</span>
                </span>
              </div>

              {r.notes && (
                <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{r.notes}</p>
              )}

              <div className="mt-3 flex justify-end border-t border-border pt-3">
                <ResourceDialog resource={r} activityTypes={activityTypes} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
