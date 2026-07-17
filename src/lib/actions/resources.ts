"use server";

import { revalidatePath } from "next/cache";
import { requireSection, requireAdmin } from "@/lib/data/session";
import { ok, fail, type ActionResult } from "@/lib/actions/types";

function parse(formData: FormData) {
  return {
    name: String(formData.get("name") ?? "").trim(),
    activity_type_id: String(formData.get("activity_type_id") ?? "") || null,
    capacity: Number(formData.get("capacity") ?? 4),
    hourly_rate: Math.round(Number(formData.get("hourly_rate") ?? 0) * 100),
    notes: String(formData.get("notes") ?? "").trim() || null,
    is_active: formData.get("is_active") === "on",
  };
}

function validate(v: ReturnType<typeof parse>): string | null {
  if (v.name.length < 2) return "İsim en az 2 karakter olmalı.";
  if (!Number.isFinite(v.capacity) || v.capacity < 1 || v.capacity > 100)
    return "Kapasite 1–100 arasında olmalı.";
  if (!Number.isFinite(v.hourly_rate) || v.hourly_rate < 0)
    return "Geçerli bir ücret girin.";
  return null;
}

export async function createResource(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("resources");
  const values = parse(formData);
  const problem = validate(values);
  if (problem) return fail(problem);

  const { error } = await ctx.supabase.from("resources").insert(values);
  if (error) return fail(error.message);

  revalidatePath("/resources");
  return ok("Alan eklendi.");
}

export async function updateResource(
  id: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("resources");
  const values = parse(formData);
  const problem = validate(values);
  if (problem) return fail(problem);

  const { error } = await ctx.supabase.from("resources").update(values).eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/resources");
  return ok("Alan güncellendi.");
}

export async function deleteResource(id: string): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const { error } = await ctx.supabase.from("resources").delete().eq("id", id);
  if (error) {
    // 23503 = foreign_key_violation: bookings reference this resource. Deleting
    // would erase history, so the schema says restrict. Offer the real fix.
    if (error.code === "23503")
      return fail("Bu alanın rezervasyon geçmişi var. Silmek yerine pasife alın.");
    return fail(error.message);
  }

  revalidatePath("/resources");
  return ok("Alan silindi.");
}
