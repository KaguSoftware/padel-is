import { cache } from "react";
import type { ActivityType, Resource } from "@/lib/types";
import type { SessionContext } from "@/lib/data/session";

/** Reference data — cache()d because nearly every screen needs it. */
export const listActivityTypes = cache(async function listActivityTypes(
  supabase: SessionContext["supabase"],
): Promise<ActivityType[]> {
  const { data } = await supabase
    .from("activity_types")
    .select("*")
    .order("sort_order");
  return data ?? [];
});

export const listResources = cache(async function listResources(
  supabase: SessionContext["supabase"],
): Promise<Resource[]> {
  const { data } = await supabase.from("resources").select("*").order("sort_order");
  return data ?? [];
});
