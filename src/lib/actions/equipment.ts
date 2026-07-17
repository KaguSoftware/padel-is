"use server";

import { revalidatePath } from "next/cache";
import { requireSection, requireAdmin } from "@/lib/data/session";
import { ok, fail, type ActionResult } from "@/lib/actions/types";
import { parseMoney } from "@/lib/format";
import type { EquipmentCondition } from "@/lib/types";

function parse(formData: FormData) {
  const price = String(formData.get("purchase_price") ?? "").trim();
  return {
    name: String(formData.get("name") ?? "").trim(),
    activity_type_id: String(formData.get("activity_type_id") ?? "") || null,
    quantity: Number(formData.get("quantity") ?? 1),
    condition: String(formData.get("condition") ?? "good") as EquipmentCondition,
    purchase_price: price ? parseMoney(price) : null,
    purchased_on: String(formData.get("purchased_on") ?? "") || null,
    location: String(formData.get("location") ?? "").trim() || null,
    notes: String(formData.get("notes") ?? "").trim() || null,
  };
}

function validate(v: ReturnType<typeof parse>): string | null {
  if (v.name.length < 2) return "İsim en az 2 karakter olmalı.";
  if (!Number.isFinite(v.quantity) || v.quantity < 0)
    return "Adet 0 veya daha fazla olmalı.";
  return null;
}

export async function createEquipment(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("equipment");
  const values = parse(formData);
  const problem = validate(values);
  if (problem) return fail(problem);

  const { error } = await ctx.supabase.from("equipment").insert(values);
  if (error) return fail(error.message);

  revalidatePath("/equipment");
  return ok("Ekipman eklendi.");
}

export async function updateEquipment(
  id: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("equipment");
  const values = parse(formData);
  const problem = validate(values);
  if (problem) return fail(problem);

  const { error } = await ctx.supabase.from("equipment").update(values).eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/equipment");
  return ok("Ekipman güncellendi.");
}

export async function deleteEquipment(id: string): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const { error } = await ctx.supabase.from("equipment").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/equipment");
  return ok("Ekipman silindi.");
}
