"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/data/session";
import { createServiceClient } from "@/lib/supabase/service";
import { ok, fail, type ActionResult } from "@/lib/actions/types";
import { ALL_SECTIONS, type Section, type StaffRole } from "@/lib/types";

/**
 * Invite a staff member.
 *
 * Uses the service-role client because creating an auth user is not something
 * RLS can express — it's an Auth Admin API call. requireAdmin() above is what
 * authorizes it; the database will not second-guess a service-role key, so that
 * check is load-bearing, not decorative.
 */
export async function createStaff(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "reception") as StaffRole;

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return fail("Geçerli bir e-posta girin.");
  if (fullName.length < 2) return fail("İsim en az 2 karakter olmalı.");
  if (password.length < 8) return fail("Şifre en az 8 karakter olmalı.");

  const admin = createServiceClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role },
  });

  if (error) {
    if (/already/i.test(error.message))
      return fail("Bu e-posta zaten kayıtlı.");
    return fail(error.message);
  }

  // The on_auth_user_created trigger already made the profile row; this fills in
  // the parts the trigger can't know.
  await admin
    .from("profiles")
    .update({ full_name: fullName, email, role, is_admin: role === "admin" })
    .eq("id", data.user.id);

  revalidatePath("/staff");
  return ok(`${fullName} eklendi.`);
}

export async function updateStaffRole(
  userId: string,
  role: StaffRole,
): Promise<ActionResult> {
  const ctx = await requireAdmin();

  // An admin demoting themselves would lock the club out of its own system if
  // they're the last one. Cheaper to refuse than to explain later.
  if (userId === ctx.userId && role !== "admin")
    return fail("Kendi yönetici yetkinizi kaldıramazsınız.");

  const { error } = await ctx.supabase
    .from("profiles")
    .update({ role, is_admin: role === "admin" })
    .eq("id", userId);
  if (error) return fail(error.message);

  revalidatePath("/staff");
  return ok("Rol güncellendi.");
}

export async function setStaffActive(
  userId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const ctx = await requireAdmin();
  if (userId === ctx.userId && !isActive)
    return fail("Kendi hesabınızı pasife alamazsınız.");

  const { error } = await ctx.supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", userId);
  if (error) return fail(error.message);

  revalidatePath("/staff");
  return ok(isActive ? "Hesap aktif edildi." : "Hesap pasife alındı.");
}

/** Replace a staff member's section grants with exactly this set. */
export async function setStaffSections(
  userId: string,
  sections: Section[],
): Promise<ActionResult> {
  const ctx = await requireAdmin();

  const valid = sections.filter((s) => ALL_SECTIONS.includes(s));

  // Delete-then-insert rather than a diff: the set is at most 7 rows, and one
  // authoritative write is easier to reason about than three conditional ones.
  const { error: delError } = await ctx.supabase
    .from("section_memberships")
    .delete()
    .eq("user_id", userId);
  if (delError) return fail(delError.message);

  if (valid.length > 0) {
    const { error } = await ctx.supabase
      .from("section_memberships")
      .insert(valid.map((section) => ({ user_id: userId, section })));
    if (error) return fail(error.message);
  }

  revalidatePath("/staff");
  return ok("Yetkiler güncellendi.");
}
