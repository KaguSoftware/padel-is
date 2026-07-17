"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { createBooking } from "@/lib/actions/bookings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ActivityType, Client, Profile, Resource } from "@/lib/types";

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      Rezerve et
    </Button>
  );
}

export function BookingDialog({
  resources,
  activityTypes,
  clients,
  coaches,
  date,
  defaultResourceId,
  defaultTime,
  trigger,
}: {
  resources: Resource[];
  activityTypes: ActivityType[];
  clients: Client[];
  coaches: Profile[];
  date: string;
  defaultResourceId?: string;
  defaultTime?: string;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(createBooking, null);
  const [resourceId, setResourceId] = useState(defaultResourceId ?? "");

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message);
      setOpen(false);
    }
  }, [state]);

  const active = useMemo(() => resources.filter((r) => r.is_active), [resources]);
  const selected = active.find((r) => r.id === resourceId);
  const type = selected?.activity_type_id
    ? activityTypes.find((t) => t.id === selected.activity_type_id)
    : null;

  // Picking a court should fill in its rate and its usual duration. Reception
  // shouldn't have to remember that padel is 90 minutes at ₺900.
  const suggestedMinutes = type?.default_minutes ?? 90;
  const suggestedPrice = selected
    ? ((selected.hourly_rate / 100) * (suggestedMinutes / 60)).toFixed(2)
    : "0";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="size-4" />
            Yeni rezervasyon
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Yeni rezervasyon</DialogTitle>
          <DialogDescription>
            Aynı alan ve saatte ikinci bir rezervasyon veritabanı tarafından
            engellenir.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="resource_id">
              Alan <span className="text-destructive">*</span>
            </Label>
            <select
              id="resource_id"
              name="resource_id"
              required
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">— seçin —</option>
              {active.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="date">Tarih</Label>
              <Input id="date" name="date" type="date" defaultValue={date} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="time">Saat</Label>
              <Input
                id="time"
                name="time"
                type="time"
                defaultValue={defaultTime ?? "09:00"}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="minutes">Süre (dk)</Label>
              <Input
                id="minutes"
                name="minutes"
                type="number"
                min={15}
                max={480}
                step={15}
                // key forces a remount when the suggestion changes, so the
                // defaultValue actually updates as the user picks a court.
                key={`m-${suggestedMinutes}`}
                defaultValue={suggestedMinutes}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="client_id">Üye</Label>
            <select id="client_id" name="client_id" className={SELECT_CLASS} defaultValue="">
              <option value="">— üyesiz (misafir) —</option>
              {clients
                .filter((c) => c.status !== "blocked")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="coach_id">
                Antrenör {type?.needs_coach && <span className="text-muted-foreground">(önerilir)</span>}
              </Label>
              <select id="coach_id" name="coach_id" className={SELECT_CLASS} defaultValue="">
                <option value="">— yok —</option>
                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name || c.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Ücret (₺)</Label>
              <Input
                id="price"
                name="price"
                type="number"
                min={0}
                step="0.01"
                key={`p-${suggestedPrice}`}
                defaultValue={suggestedPrice}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Not</Label>
            <Textarea id="notes" name="notes" rows={2} />
          </div>

          {state && !state.ok && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.message}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <SubmitButton />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
