import type { Profile, Section } from "@/lib/types";
import type { SessionContext } from "@/lib/data/session";

export type StaffRow = Profile & { sections: Section[] };

/**
 * Everyone who works here, with their section grants.
 *
 * Two queries rather than a PostgREST embed: section_memberships has no foreign
 * key PostgREST can follow back to profiles in the direction we want, and
 * stitching two small result sets in memory is cheaper than the round-trip an
 * RPC would cost.
 */
export async function listStaff(
  supabase: SessionContext["supabase"],
): Promise<StaffRow[]> {
  const [{ data: profiles }, { data: grants }] = await Promise.all([
    supabase.from("profiles").select("*").order("full_name"),
    supabase.from("section_memberships").select("user_id, section"),
  ]);

  const bySection = new Map<string, Section[]>();
  for (const g of grants ?? []) {
    const list = bySection.get(g.user_id) ?? [];
    list.push(g.section as Section);
    bySection.set(g.user_id, list);
  }

  return (profiles ?? []).map((p) => ({
    ...(p as Profile),
    sections: bySection.get(p.id) ?? [],
  }));
}

/** Coaches, for the booking form's coach picker. */
export async function listCoaches(
  supabase: SessionContext["supabase"],
): Promise<Profile[]> {
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("is_active", true)
    .in("role", ["coach", "admin"])
    .order("full_name");
  return (data ?? []) as Profile[];
}
