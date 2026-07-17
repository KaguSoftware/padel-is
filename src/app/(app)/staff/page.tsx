import type { Metadata } from "next";
import { requireSection } from "@/lib/data/session";
import { listStaff } from "@/lib/data/staff";
import { PageHeader } from "@/components/shell/page-header";
import { StaffView } from "@/components/staff/staff-view";

export const metadata: Metadata = { title: "Personel" };

export default async function StaffPage() {
  const ctx = await requireSection("staff");
  const staff = await listStaff(ctx.supabase);

  return (
    <>
      <PageHeader
        title="Personel"
        description="Kim çalışıyor ve hangi bölümlere erişebiliyor."
      />
      <StaffView staff={staff} isAdmin={ctx.isAdmin} currentUserId={ctx.userId} />
    </>
  );
}
