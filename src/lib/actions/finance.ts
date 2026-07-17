"use server";

import { revalidatePath } from "next/cache";
import { requireSection, requireAdmin } from "@/lib/data/session";
import { ok, fail, type ActionResult } from "@/lib/actions/types";
import { parseMoney } from "@/lib/format";
import type { ExpenseCategory, LedgerKind, PaymentMethod } from "@/lib/types";

/** Record money received from a client. */
export async function recordPayment(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("finance");

  const clientId = String(formData.get("client_id") ?? "");
  const amount = parseMoney(String(formData.get("amount") ?? ""));
  const method = String(formData.get("method") ?? "cash") as PaymentMethod;
  const description = String(formData.get("description") ?? "").trim();

  if (!clientId) return fail("Üye seçin.");
  if (amount === null || amount <= 0) return fail("Geçerli bir tutar girin.");

  const { error } = await ctx.supabase.from("ledger_entries").insert({
    client_id: clientId,
    kind: "payment" as LedgerKind,
    // Negative: a payment reduces what the client owes. The ledger's sign
    // convention is the whole reason balance is just sum(amount).
    amount: -amount,
    method,
    description: description || "Ödeme alındı",
    created_by: ctx.userId,
  });
  if (error) return fail(error.message);

  revalidatePath("/finance");
  revalidatePath("/clients");
  return ok("Ödeme kaydedildi.");
}

/** Charge a client manually (a fee, a fine, an off-booking sale). */
export async function recordCharge(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("finance");

  const clientId = String(formData.get("client_id") ?? "");
  const amount = parseMoney(String(formData.get("amount") ?? ""));
  const description = String(formData.get("description") ?? "").trim();

  if (!clientId) return fail("Üye seçin.");
  if (amount === null || amount <= 0) return fail("Geçerli bir tutar girin.");
  if (!description) return fail("Açıklama gerekli.");

  const { error } = await ctx.supabase.from("ledger_entries").insert({
    client_id: clientId,
    kind: "charge" as LedgerKind,
    amount, // positive: they owe it
    description,
    created_by: ctx.userId,
  });
  if (error) return fail(error.message);

  revalidatePath("/finance");
  revalidatePath("/clients");
  return ok("Borç kaydedildi.");
}

export async function createExpense(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("finance");

  const description = String(formData.get("description") ?? "").trim();
  const amount = parseMoney(String(formData.get("amount") ?? ""));
  const category = String(formData.get("category") ?? "other") as ExpenseCategory;
  const spentOn = String(formData.get("spent_on") ?? "");

  if (!description) return fail("Açıklama gerekli.");
  if (amount === null || amount <= 0) return fail("Geçerli bir tutar girin.");
  if (!spentOn) return fail("Tarih gerekli.");

  const { error } = await ctx.supabase.from("expenses").insert({
    description,
    amount,
    category,
    spent_on: spentOn,
    created_by: ctx.userId,
  });
  if (error) return fail(error.message);

  revalidatePath("/finance");
  return ok("Gider kaydedildi.");
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  const ctx = await requireSection("finance");
  const { error } = await ctx.supabase.from("expenses").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/finance");
  return ok("Gider silindi.");
}

/** Admin-only: the ledger is history, and history shouldn't be casually edited. */
export async function deleteLedgerEntry(id: string): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const { error } = await ctx.supabase.from("ledger_entries").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/finance");
  revalidatePath("/clients");
  return ok("Kayıt silindi.");
}
