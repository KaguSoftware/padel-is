import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSection } from "@/lib/data/session";
import { getClient } from "@/lib/data/clients";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/clients/status-badge";
import { EditClientForm } from "@/components/clients/edit-client-form";

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const ctx = await requireSection("clients");
  const { id } = await params;
  const client = await getClient(ctx.supabase, id);
  return { title: client?.full_name ?? "Üye" };
}

export default async function ClientDetailPage({ params }: { params: Params }) {
  const ctx = await requireSection("clients");
  const { id } = await params;

  // getClient is cache()d, so generateMetadata's call above already warmed this.
  const client = await getClient(ctx.supabase, id);
  if (!client) notFound();

  return (
    <>
      <Link
        href="/clients"
        className="mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" />
        Üyeler
      </Link>

      <PageHeader
        title={client.full_name}
        actions={<StatusBadge status={client.status} />}
      />

      <div className="max-w-2xl">
        <EditClientForm client={client} isAdmin={ctx.isAdmin} />
      </div>
    </>
  );
}
