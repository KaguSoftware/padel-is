import type { Metadata } from "next";
import { requireSection } from "@/lib/data/session";
import { listBookings } from "@/lib/data/bookings";
import { listResources, listActivityTypes } from "@/lib/data/resources";
import { listClients } from "@/lib/data/clients";
import { listCoaches } from "@/lib/data/staff";
import { PageHeader } from "@/components/shell/page-header";
import { BookingsView } from "@/components/bookings/bookings-view";
import { addDays, toDateInput } from "@/lib/format";

export const metadata: Metadata = { title: "Rezervasyonlar" };

type SearchParams = Promise<{ d?: string }>;

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const ctx = await requireSection("bookings");
  const { d } = await searchParams;

  // The DAY is in the URL — unlike the status tabs, which are view state. A day
  // is a location: staff share "look at the 19th" links and expect back/forward
  // to work. The tabs and search inside the day stay local.
  const day = d ? new Date(`${d}T00:00`) : new Date();
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  const end = addDays(start, 1);

  const [bookings, resources, activityTypes, clients, coaches] = await Promise.all([
    listBookings(ctx.supabase, start.toISOString(), end.toISOString()),
    listResources(ctx.supabase),
    listActivityTypes(ctx.supabase),
    listClients(ctx.supabase),
    listCoaches(ctx.supabase),
  ]);

  return (
    <>
      <PageHeader
        title="Rezervasyonlar"
        description="Günlük program. Çakışan rezervasyon veritabanı seviyesinde engellenir."
      />
      <BookingsView
        bookings={bookings}
        resources={resources}
        activityTypes={activityTypes}
        clients={clients}
        coaches={coaches}
        date={toDateInput(start)}
        isAdmin={ctx.isAdmin}
      />
    </>
  );
}
