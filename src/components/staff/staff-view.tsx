"use client";

import { useState } from "react";
import { UserCog, Check } from "lucide-react";
import { setStaffSections, updateStaffRole, setStaffActive } from "@/lib/actions/staff";
import { useAction } from "@/lib/use-action";
import { NewStaffDialog } from "./new-staff-dialog";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import {
  ALL_SECTIONS,
  ROLE_LABELS,
  SECTION_LABELS,
  type Section,
  type StaffRole,
} from "@/lib/types";
import type { StaffRow } from "@/lib/data/staff";

function SectionGrants({
  member,
  disabled,
}: {
  member: StaffRow;
  disabled: boolean;
}) {
  // Optimistic local copy: toggling a grant should feel instant. useAction rolls
  // this back if the server refuses.
  const [granted, setGranted] = useState<Set<Section>>(new Set(member.sections));
  const { pending, run } = useAction();

  if (member.is_admin) {
    return (
      <span className="text-xs text-muted-foreground">
        Yönetici — tüm bölümlere erişir
      </span>
    );
  }

  function toggle(section: Section) {
    const next = new Set(granted);
    const had = next.has(section);
    had ? next.delete(section) : next.add(section);

    run(() => setStaffSections(member.id, [...next]), {
      optimistic: () => setGranted(next),
      rollback: () => setGranted(new Set(granted)),
    });
  }

  return (
    <div className="flex flex-wrap gap-1">
      {ALL_SECTIONS.map((s) => {
        const on = granted.has(s);
        return (
          <button
            key={s}
            type="button"
            disabled={disabled || pending}
            aria-pressed={on}
            onClick={() => toggle(s)}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs transition-colors duration-150 outline-none",
              "focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
              on
                ? "bg-accent font-medium text-accent-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            {on && <Check className="size-3" />}
            {SECTION_LABELS[s]}
          </button>
        );
      })}
    </div>
  );
}

export function StaffView({
  staff,
  isAdmin,
  currentUserId,
}: {
  staff: StaffRow[];
  isAdmin: boolean;
  currentUserId: string;
}) {
  const { pending, run } = useAction();

  if (staff.length === 0) {
    return (
      <EmptyState
        icon={UserCog}
        title="Personel yok"
        description="Ekibi ekleyin ve her birine yalnızca ihtiyaç duyduğu bölümlerin yetkisini verin."
        action={isAdmin ? <NewStaffDialog /> : undefined}
        signature
      />
    );
  }

  return (
    <>
      {isAdmin && (
        <div className="mb-4 flex justify-end">
          <NewStaffDialog />
        </div>
      )}

      <div className="space-y-3">
        {staff.map((m) => {
          const isSelf = m.id === currentUserId;
          return (
            <div
              key={m.id}
              className={cn(
                "rounded-lg border border-border bg-card p-4",
                !m.is_active && "opacity-60",
              )}
            >
              <div className="flex flex-wrap items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium">
                  {initials(m.full_name || m.email)}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{m.full_name || m.email}</span>
                    {isSelf && (
                      <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                        siz
                      </span>
                    )}
                    {!m.is_active && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                        Pasif
                      </span>
                    )}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{m.email}</p>
                </div>

                {isAdmin ? (
                  <select
                    value={m.role}
                    disabled={pending || isSelf}
                    onChange={(e) =>
                      run(() => updateStaffRole(m.id, e.target.value as StaffRole), {
                        success: "Rol güncellendi.",
                      })
                    }
                    aria-label={`${m.full_name} rolü`}
                    className="h-8 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {(Object.keys(ROLE_LABELS) as StaffRole[]).map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                ) : (
                  <span className="text-sm text-muted-foreground">{ROLE_LABELS[m.role]}</span>
                )}

                {isAdmin && !isSelf && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      run(() => setStaffActive(m.id, !m.is_active), {
                        success: m.is_active ? "Pasife alındı." : "Aktif edildi.",
                      })
                    }
                  >
                    {m.is_active ? "Pasife al" : "Aktif et"}
                  </Button>
                )}
              </div>

              <div className="mt-3 border-t border-border pt-3">
                <p className="mb-2 text-xs text-muted-foreground">Bölüm yetkileri</p>
                <SectionGrants member={m} disabled={!isAdmin} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
