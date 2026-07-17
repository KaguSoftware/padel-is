import type { Booking, Client, Resource } from "@/lib/types";
import type { SessionContext } from "@/lib/data/session";

/** A booking with the joined rows the schedule actually needs to render. */
export type BookingRow = Booking & {
  resource: Pick<Resource, "id" | "name" | "activity_type_id"> | null;
  client: Pick<Client, "id" | "full_name" | "phone"> | null;
};

/**
 * Bookings in a window. One query with embedded resource/client — PostgREST
 * resolves the joins server-side, so this is a single round-trip rather than
 * an N+1 over rows.
 */
export async function listBookings(
  supabase: SessionContext["supabase"],
  fromIso: string,
  toIso: string,
): Promise<BookingRow[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(
      `*,
       resource:resources ( id, name, activity_type_id ),
       client:clients ( id, full_name, phone )`,
    )
    .gte("starts_at", fromIso)
    .lt("starts_at", toIso)
    .order("starts_at");

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as BookingRow[];
}

export async function listBookingsForClient(
  supabase: SessionContext["supabase"],
  clientId: string,
): Promise<BookingRow[]> {
  const { data } = await supabase
    .from("bookings")
    .select(
      `*,
       resource:resources ( id, name, activity_type_id ),
       client:clients ( id, full_name, phone )`,
    )
    .eq("client_id", clientId)
    .order("starts_at", { ascending: false })
    .limit(50);
  return (data ?? []) as unknown as BookingRow[];
}

/** Today's numbers for the dashboard. */
export async function todaySummary(
  supabase: SessionContext["supabase"],
): Promise<{ count: number; revenue: number; upcoming: BookingRow[] }> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const rows = await listBookings(supabase, start.toISOString(), end.toISOString());
  const billable = rows.filter((b) => b.status !== "cancelled");

  return {
    count: billable.length,
    revenue: billable.reduce((sum, b) => sum + b.price, 0),
    upcoming: rows
      .filter((b) => b.status === "confirmed" && new Date(b.ends_at) >= new Date())
      .slice(0, 6),
  };
}
