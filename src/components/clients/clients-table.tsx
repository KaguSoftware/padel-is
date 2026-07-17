import Link from "next/link";
import { Users, SearchX } from "lucide-react";
import { StatusBadge } from "./status-badge";
import { NewClientDialog } from "./new-client-dialog";
import type { Client } from "@/lib/types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}

function formatPhone(phone: string | null) {
  if (!phone) return null;
  // +905321234567 -> 0532 123 45 67, how Turkish staff read a number.
  const d = phone.replace(/\D/g, "");
  const local = d.startsWith("90") ? d.slice(2) : d;
  if (local.length !== 10) return phone;
  return `0${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 8)} ${local.slice(8)}`;
}

export function ClientsTable({
  clients,
  filtered,
}: {
  clients: Client[];
  isAdmin: boolean;
  filtered: boolean;
}) {
  // Two different empty states. "No results for your filter" and "no members at
  // all" are different problems and deserve different answers.
  if (clients.length === 0 && filtered) {
    return (
      <div className="grid place-items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
        <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
        <h2 className="mt-4 font-display text-base font-medium">Sonuç yok</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground text-pretty">
          Aramanıza uyan üye bulunamadı. Farklı bir isim, telefon veya durum
          deneyin.
        </p>
      </div>
    );
  }

  if (clients.length === 0) {
    return (
      <div className="grid place-items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
        <div className="court-line mb-6 h-0.5 w-24" aria-hidden="true" />
        <Users className="size-8 text-muted-foreground" aria-hidden="true" />
        <h2 className="mt-4 font-display text-base font-medium">
          Henüz üye yok
        </h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground text-pretty">
          İlk üyeyi ekleyin. Rezervasyonlar ve ödemeler üyelere bağlanır, bu
          yüzden burası her şeyin başladığı yer.
        </p>
        <div className="mt-5">
          <NewClientDialog />
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[36rem] text-sm">
        <caption className="sr-only">Kulüp üyeleri listesi</caption>
        <thead>
          <tr className="border-b border-border text-left">
            <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">
              Üye
            </th>
            <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">
              Telefon
            </th>
            <th scope="col" className="px-4 py-3 font-medium text-muted-foreground">
              Durum
            </th>
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => (
            <tr
              key={c.id}
              className="border-b border-border transition-colors duration-150 last:border-0 hover:bg-muted/50"
            >
              <td className="px-4 py-3">
                <Link
                  href={`/clients/${c.id}`}
                  className="flex items-center gap-3 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium">
                    {initials(c.full_name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.full_name}</span>
                    {c.email && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.email}
                      </span>
                    )}
                  </span>
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {formatPhone(c.phone) ?? "—"}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={c.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
