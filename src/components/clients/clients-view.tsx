"use client";

import { useMemo, useState, useDeferredValue } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ClientsTable } from "./clients-table";
import { cn } from "@/lib/utils";
import { CLIENT_STATUS_LABELS, type Client, type ClientStatus } from "@/lib/types";

type Tab = ClientStatus | "all";

const TABS: Tab[] = ["all", "active", "inactive", "blocked"];
const TAB_LABELS: Record<Tab, string> = { all: "Tümü", ...CLIENT_STATUS_LABELS };

/**
 * The clients list, filtered ENTIRELY in the browser.
 *
 * The server sends every client once; switching a tab or typing a search never
 * touches the network. Reception is standing at a desk with someone waiting —
 * a round-trip to filter a few hundred rows they already have would be latency
 * for nothing, and it would flash a skeleton over data that never changed.
 *
 * This is also why the filter state is NOT in the URL: it's ephemeral view
 * state, not a location. (When the club outgrows the 200-row cap, the search
 * moves server-side and this decision gets revisited — see HANDOFF's ledger.)
 */
export function ClientsView({
  clients,
  isAdmin,
}: {
  clients: Client[];
  isAdmin: boolean;
}) {
  const [tab, setTab] = useState<Tab>("all");
  const [term, setTerm] = useState("");

  // Keeps typing responsive: the input updates immediately, the (heavier) list
  // re-filter is allowed to lag a frame behind.
  const deferredTerm = useDeferredValue(term);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: clients.length, active: 0, inactive: 0, blocked: 0 };
    for (const client of clients) c[client.status]++;
    return c;
  }, [clients]);

  const visible = useMemo(() => {
    const q = deferredTerm.trim().toLocaleLowerCase("tr-TR");
    return clients.filter((c) => {
      if (tab !== "all" && c.status !== tab) return false;
      if (!q) return true;
      // Digits-only compare for phones, so "0532 123" matches "+905321234567".
      const phone = (c.phone ?? "").replace(/\D/g, "");
      const qDigits = q.replace(/\D/g, "");
      return (
        c.full_name.toLocaleLowerCase("tr-TR").includes(q) ||
        (c.email ?? "").toLocaleLowerCase("tr-TR").includes(q) ||
        (qDigits.length > 0 && phone.includes(qDigits))
      );
    });
  }, [clients, tab, deferredTerm]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="İsim, telefon veya e-posta"
            aria-label="Üye ara"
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

        {/* Real tabs semantics, so arrow keys and screen readers behave. */}
        <div
          role="tablist"
          aria-label="Duruma göre filtrele"
          className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5"
        >
          {TABS.map((t) => {
            const selected = tab === t;
            return (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setTab(t)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors duration-150 outline-none",
                  "focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "bg-background font-medium text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {TAB_LABELS[t]}
                <span
                  className={cn(
                    "ml-1.5 text-xs tabular-nums",
                    selected ? "text-muted-foreground" : "text-muted-foreground/70",
                  )}
                >
                  {counts[t]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Announce the result count for anyone not watching the rows change. */}
      <p className="sr-only" aria-live="polite">
        {visible.length} üye listeleniyor
      </p>

      <ClientsTable
        clients={visible}
        isAdmin={isAdmin}
        filtered={tab !== "all" || term.trim().length > 0}
      />
    </>
  );
}
