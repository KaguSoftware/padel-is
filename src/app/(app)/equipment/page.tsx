import type { Metadata } from "next";
import { requireSection } from "@/lib/data/session";
import { listEquipment } from "@/lib/data/equipment";
import { listActivityTypes } from "@/lib/data/resources";
import { PageHeader } from "@/components/shell/page-header";
import { EquipmentView } from "@/components/equipment/equipment-view";

export const metadata: Metadata = { title: "Ekipman" };

export default async function EquipmentPage() {
  const ctx = await requireSection("equipment");
  const [equipment, activityTypes] = await Promise.all([
    listEquipment(ctx.supabase),
    listActivityTypes(ctx.supabase),
  ]);

  return (
    <>
      <PageHeader
        title="Ekipman"
        description="Kulübün sahip olduğu ve ödünç verdiği her şey."
      />
      <EquipmentView
        equipment={equipment}
        activityTypes={activityTypes}
        isAdmin={ctx.isAdmin}
      />
    </>
  );
}
