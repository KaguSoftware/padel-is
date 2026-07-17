"use server";

import { revalidatePath } from "next/cache";
import { requireSection, requireAdmin } from "@/lib/data/session";
import { ok, fail, type ActionResult } from "@/lib/actions/types";
import type { ClientStatus } from "@/lib/types";

// Turkish mobile numbers are entered every which way at a reception desk
// (0532…, +90 532…, 532 …). Normalise to digits so the unique index actually
// catches duplicates instead of storing four spellings of one person.
function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("90")) return `+${digits}`;
  if (digits.startsWith("0")) return `+90${digits.slice(1)}`;
  if (digits.length === 10) return `+90${digits}`;
  return `+${digits}`;
}

function parse(formData: FormData) {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phoneRaw = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const status = String(formData.get("status") ?? "active") as ClientStatus;
  return {
    full_name: fullName,
    phone: phoneRaw ? normalisePhone(phoneRaw) : null,
    email: email || null,
    notes: notes || null,
    status,
  };
}

function validate(v: ReturnType<typeof parse>): string | null {
  if (v.full_name.length < 2) return "İsim en az 2 karakter olmalı.";
  if (v.full_name.length > 120) return "İsim en fazla 120 karakter olabilir.";
  if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email))
    return "Geçerli bir e-posta girin.";
  if (v.phone && v.phone.replace(/\D/g, "").length < 10)
    return "Telefon numarası eksik görünüyor.";
  if (!["active", "inactive", "blocked"].includes(v.status))
    return "Geçersiz durum.";
  return null;
}

export async function createClientRecord(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("clients");
  const values = parse(formData);
  const problem = validate(values);
  if (problem) return fail(problem);

  const { error } = await ctx.supabase
    .from("clients")
    .insert({ ...values, created_by: ctx.userId });

  if (error) {
    // 23505 = unique_violation, which here can only be the partial phone index.
    if (error.code === "23505")
      return fail("Bu telefon numarası başka bir üyeye kayıtlı.");
    return fail(error.message);
  }

  revalidatePath("/clients");
  return ok("Üye eklendi.");
}

export async function updateClientRecord(
  id: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("clients");
  const values = parse(formData);
  const problem = validate(values);
  if (problem) return fail(problem);

  const { error } = await ctx.supabase.from("clients").update(values).eq("id", id);
  if (error) {
    if (error.code === "23505")
      return fail("Bu telefon numarası başka bir üyeye kayıtlı.");
    return fail(error.message);
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return ok("Üye güncellendi.");
}

/** Reception's "remove" — the row stays, so bookings and payments keep resolving. */
export async function setClientStatus(
  id: string,
  status: ClientStatus,
): Promise<ActionResult> {
  const ctx = await requireSection("clients");
  const { error } = await ctx.supabase.from("clients").update({ status }).eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return ok("Durum güncellendi.");
}

/** Admin-only, and genuinely destructive — see the RLS policy in 0002. */
export async function deleteClientRecord(id: string): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const { error } = await ctx.supabase.from("clients").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/clients");
  return ok("Üye silindi.");
}
