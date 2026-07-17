import type { Equipment } from "@/lib/types";
import type { SessionContext } from "@/lib/data/session";

export async function listEquipment(
  supabase: SessionContext["supabase"],
): Promise<Equipment[]> {
  const { data, error } = await supabase
    .from("equipment")
    .select("*")
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}
