"use server";

import { revalidatePath } from "next/cache";
import { requireSection, requireAdmin } from "@/lib/data/session";
import { ok, fail, type ActionResult } from "@/lib/actions/types";
import type { BookingStatus } from "@/lib/types";

export async function createBooking(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireSection("bookings");

  const resourceId = String(formData.get("resource_id") ?? "");
  const clientId = String(formData.get("client_id") ?? "");
  const coachId = String(formData.get("coach_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const minutes = Number(formData.get("minutes") ?? 90);
  const priceLira = Number(formData.get("price") ?? 0);
  const notes = String(formData.get("notes") ?? "").trim();

  if (!resourceId) return fail("Kort veya alan seçin.");
  if (!date || !time) return fail("Tarih ve saat gerekli.");
  if (!Number.isFinite(minutes) || minutes < 15 || minutes > 480)
    return fail("Süre 15–480 dakika arasında olmalı.");

  // Built from local date+time parts: `new Date("2026-07-17T09:00")` is parsed
  // in the browser/server's own zone, which is what the club means by 09:00.
  const starts = new Date(`${date}T${time}`);
  if (Number.isNaN(starts.getTime())) return fail("Geçersiz tarih veya saat.");
  const ends = new Date(starts.getTime() + minutes * 60_000);

  const { error } = await ctx.supabase.from("bookings").insert({
    resource_id: resourceId,
    client_id: clientId || null,
    coach_id: coachId || null,
    starts_at: starts.toISOString(),
    ends_at: ends.toISOString(),
    price: Math.round(priceLira * 100), // lira in the form, kuruş in the DB
    notes: notes || null,
    created_by: ctx.userId,
  });

  if (error) {
    // 23P01 = exclusion_violation, i.e. bookings_no_overlap fired. This is the
    // database refusing a double-booking — the one error here that is a real
    // answer rather than a fault, so it gets a real sentence.
    if (error.code === "23P01")
      return fail("Bu kort seçilen saatte zaten dolu. Başka bir saat seçin.");
    return fail(error.message);
  }

  revalidatePath("/bookings");
  revalidatePath("/");
  return ok("Rezervasyon oluşturuldu.");
}

export async function setBookingStatus(
  id: string,
  status: BookingStatus,
): Promise<ActionResult> {
  const ctx = await requireSection("bookings");
  const { error } = await ctx.supabase.from("bookings").update({ status }).eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/bookings");
  revalidatePath("/");
  return ok("Durum güncellendi.");
}

export async function deleteBooking(id: string): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const { error } = await ctx.supabase.from("bookings").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/bookings");
  return ok("Rezervasyon silindi.");
}
