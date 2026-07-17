import { cache } from "react";
import type { Client } from "@/lib/types";
import type { SessionContext } from "@/lib/data/session";

/**
 * Every client the caller may see, newest first.
 *
 * Deliberately unfiltered: the list screen filters by tab and search in the
 * browser (see ClientsView), so the server's job is to hand over the set once.
 * RLS does the authorization — this returns zero rows for anyone without the
 * `clients` grant, so it is safe even if a caller forgets requireSection().
 */
export async function listClients(
  supabase: SessionContext["supabase"],
): Promise<Client[]> {
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .order("created_at", { ascending: false })
    // SCOPE(P1): a flat cap, not pagination. GROWS LATER -> server-side search +
    // pagination once the club passes a few hundred members, at which point
    // client-side filtering stops being the right trade.
    .limit(200);

  if (error) throw new Error(error.message);
  return data ?? [];
}

export const getClient = cache(async function getClient(
  supabase: SessionContext["supabase"],
  id: string,
): Promise<Client | null> {
  const { data } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data ?? null;
});

/** Counts for the dashboard tile. */
export async function countClientsByStatus(
  supabase: SessionContext["supabase"],
): Promise<{ total: number; active: number }> {
  const [{ count: total }, { count: active }] = await Promise.all([
    supabase.from("clients").select("*", { count: "exact", head: true }),
    supabase
      .from("clients")
      .select("*", { count: "exact", head: true })
      .eq("status", "active"),
  ]);
  return { total: total ?? 0, active: active ?? 0 };
}
