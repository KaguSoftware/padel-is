import type { Metadata } from "next";
import { requireSection } from "@/lib/data/session";
import { listResources, listActivityTypes } from "@/lib/data/resources";
import { PageHeader } from "@/components/shell/page-header";
import { ResourcesView } from "@/components/resources/resources-view";

export const metadata: Metadata = { title: "Kortlar & Alanlar" };

export default async function ResourcesPage() {
  const ctx = await requireSection("resources");
  const [resources, activityTypes] = await Promise.all([
    listResources(ctx.supabase),
    listActivityTypes(ctx.supabase),
  ]);

  return (
    <>
      <PageHeader
        title="Kortlar & Alanlar"
        description="Rezerve edilebilen her şey: kortlar, stüdyolar, recovery alanları."
      />
      <ResourcesView
        resources={resources}
        activityTypes={activityTypes}
        isAdmin={ctx.isAdmin}
      />
    </>
  );
}
