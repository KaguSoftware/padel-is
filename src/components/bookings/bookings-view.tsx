"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Check, X, UserX } from "lucide-react";
import { toast } from "sonner";
import { setBookingStatus } from "@/lib/actions/bookings";
import { useAction } from "@/lib/use-action";
import { BookingDialog } from "./booking-dialog";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatSlot, money, addDays, toDateInput } from "@/lib/format";
import {
  BOOKING_STATUS_LABELS,
  type ActivityType,
  type BookingStatus,
  type Client,
  type Profile,
  type Resource,
} from "@/lib/types";
import type { BookingRow } from "@/lib/data/bookings";

type Tab = BookingStatus | "all";
const TABS: Tab[] = ["all", "confirmed", "completed", "cancelled", "no_show"];
const TAB_LABELS: Record<Tab, string> = { all: "Tümü", ...BOOKING_STATUS_LABELS };

const STATUS_STYLES: Record<BookingStatus, string> = {
  // Only "confirmed" — the thing staff must act on today — carries the lime.
  confirmed: "bg-accent text-accent-foreground",
  completed: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground line-through",
  no_show: "bg-destructive/12 text-destructive",
};

export function BookingsView({
  bookings,
  resources,
  activityTypes,
  clients,
  coaches,
  date,
}: {
  bookings: BookingRow[];
  resources: Resource[];
  activityTypes: ActivityType[];
  clients: Client[];
  coaches: Profile[];
  date: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("all");
  const { pending, run } = useAction();

  const counts = useMemo(() => {
    const c: Record<Tab, number> = {
      all: bookings.length,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
      no_show: 0,
    };
    for (const b of bookings) c[b.status]++;
    return c;
  }, [bookings]);

  const visible = useMemo(
    () => (tab === "all" ? bookings : bookings.filter((b) => b.status === tab)),
    [bookings, tab],
  );

  const revenue = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== "cancelled")
        .reduce((s, b) => s + b.price, 0),
    [bookings],
  );

  const day = new Date(`${date}T00:00`);
  const isToday = toDateInput(new Date()) === date;
  const go = (d: Date) => router.push(`/bookings?d=${toDateInput(d)}`);

  return (
    <>
      {/* Day navigation. The day lives in the URL so it's shareable; everything
          below (tabs) is local view state. */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => go(addDays(day, -1))} aria-label="Önceki gün">
          <ChevronLeft className="size-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={() => go(addDays(day, 1))} aria-label="Sonraki gün">
          <ChevronRight className="size-4" />
        </Button>
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && go(new Date(`${e.target.value}T00:00`))}
          aria-label="Tarih seç"
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        {!isToday && (
          <Button variant="ghost" size="sm" onClick={() => go(new Date())}>
            Bugün
          </Button>
        )}
        <span className="ml-2 text-sm text-muted-foreground">
          {bookings.length} rezervasyon · {money(revenue)}
        </span>
        <div className="ml-auto">
          <BookingDialog
            resources={resources}
            activityTypes={activityTypes}
            clients={clients}
            coaches={coaches}
            date={date}
          />
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Duruma göre filtrele"
        className="mb-4 flex flex-wrap items-center gap-0.5 rounded-lg bg-muted p-0.5"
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
                "rounded-md px-3 py-1.5 text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "bg-background font-medium text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {TAB_LABELS[t]}
              <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">
                {counts[t]}
              </span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={tab === "all" ? "Bu gün boş" : "Bu durumda rezervasyon yok"}
          description={
            tab === "all"
              ? "Seçili günde rezervasyon yok. Yeni bir tane ekleyin veya başka bir güne bakın."
              : "Filtreyi değiştirin."
          }
          action={
            tab === "all" ? (
              <BookingDialog
                resources={resources}
                activityTypes={activityTypes}
                clients={clients}
                coaches={coaches}
                date={date}
              />
            ) : undefined
          }
          signature={tab === "all"}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[44rem] text-sm">
            <caption className="sr-only">Günün rezervasyonları</caption>
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Saat</th>
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Alan</th>
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Üye</th>
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Ücret</th>
                <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">Durum</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">İşlemler</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((b) => (
                <tr key={b.id} className="border-b border-border transition-colors duration-150 last:border-0 hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums">
                    {formatSlot(b.starts_at, b.ends_at)}
                  </td>
                  <td className="px-4 py-3">{b.resource?.name ?? "—"}</td>
                  <td className="px-4 py-3">
                    {b.client ? (
                      <Link
                        href={`/clients/${b.client.id}`}
                        className="rounded-sm underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {b.client.full_name}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">Misafir</span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{money(b.price)}</td>
                  <td className="px-4 py-3">
                    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", STATUS_STYLES[b.status])}>
                      {BOOKING_STATUS_LABELS[b.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {b.status === "confirmed" && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() => run(() => setBookingStatus(b.id, "completed"), { success: "Tamamlandı." })}
                        >
                          <Check className="size-3.5" />
                          Geldi
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() => run(() => setBookingStatus(b.id, "no_show"), { success: "Gelmedi olarak işaretlendi." })}
                        >
                          <UserX className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => run(() => setBookingStatus(b.id, "cancelled"), { success: "İptal edildi." })}
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
