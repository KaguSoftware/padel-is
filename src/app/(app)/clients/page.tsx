import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSection } from "@/lib/data/session";
import { listClients } from "@/lib/data/clients";
import { PageHeader } from "@/components/shell/page-header";
import { ClientsView } from "@/components/clients/clients-view";
import { ClientsTableSkeleton } from "@/components/clients/clients-table-skeleton";
import { NewClientDialog } from "@/components/clients/new-client-dialog";

export const metadata: Metadata = { title: "Üyeler" };

async function ClientsList() {
  const ctx = await requireSection("clients");
  // Fetched ONCE. Tabs and search filter this array in the browser — see
  // ClientsView for why.
  const clients = await listClients(ctx.supabase);
  return <ClientsView clients={clients} isAdmin={ctx.isAdmin} />;
}

export default async function ClientsPage() {
  // Gate before rendering the chrome, so a coach without the grant never sees
  // the shell of a page they can't use.
  await requireSection("clients");

  return (
    <>
      <PageHeader
        title="Üyeler"
        description="Kulüp üyeleri ve ziyaretçileri."
        actions={<NewClientDialog />}
      />

      <Suspense fallback={<ClientsTableSkeleton />}>
        <ClientsList />
      </Suspense>
    </>
  );
}
