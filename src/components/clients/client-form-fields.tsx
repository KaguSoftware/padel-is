import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CLIENT_STATUS_LABELS, type Client, type ClientStatus } from "@/lib/types";

const STATUSES: ClientStatus[] = ["active", "inactive", "blocked"];

/** Shared by the create dialog and the edit form so the two can't drift apart. */
export function ClientFormFields({
  client,
  invalid,
}: {
  client?: Client;
  invalid?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="full_name">
          İsim <span className="text-destructive">*</span>
        </Label>
        <Input
          id="full_name"
          name="full_name"
          defaultValue={client?.full_name}
          required
          maxLength={120}
          autoComplete="off"
          aria-invalid={invalid}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="phone">Telefon</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={client?.phone ?? ""}
            placeholder="0532 123 45 67"
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-posta</Label>
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={client?.email ?? ""}
            autoComplete="off"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="status">Durum</Label>
        {/* Native select on purpose: it's a plain one-of-three choice, it works
            inside a form action with zero JS, and reinventing it would buy
            nothing but bugs. */}
        <select
          id="status"
          name="status"
          defaultValue={client?.status ?? "active"}
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {CLIENT_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Not</Label>
        <Textarea
          id="notes"
          name="notes"
          defaultValue={client?.notes ?? ""}
          rows={3}
          placeholder="Sakatlık, tercih edilen kort, seviye…"
        />
      </div>
    </div>
  );
}
