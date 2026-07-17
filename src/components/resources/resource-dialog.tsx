"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createResource, updateResource } from "@/lib/actions/resources";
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
import type { ActivityType, Resource } from "@/lib/types";

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      {label}
    </Button>
  );
}

export function ResourceDialog({
  resource,
  activityTypes,
}: {
  resource?: Resource;
  activityTypes: ActivityType[];
}) {
  const editing = Boolean(resource);
  const [open, setOpen] = useState(false);
  const action = editing
    ? updateResource.bind(null, resource!.id)
    : createResource;
  const [state, formAction] = useActionState(action, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message);
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="sm">
            <Pencil className="size-3.5" />
            Düzenle
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            Yeni alan
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? "Alanı düzenle" : "Yeni alan"}
          </DialogTitle>
          <DialogDescription>
            Kort, stüdyo, sauna — rezerve edilebilen her şey.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="name">
              İsim <span className="text-destructive">*</span>
            </Label>
            <Input id="name" name="name" defaultValue={resource?.name} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="activity_type_id">Aktivite türü</Label>
            <select
              id="activity_type_id"
              name="activity_type_id"
              defaultValue={resource?.activity_type_id ?? ""}
              className={SELECT_CLASS}
            >
              <option value="">— seçilmedi —</option>
              {activityTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="capacity">Kapasite</Label>
              <Input
                id="capacity"
                name="capacity"
                type="number"
                min={1}
                max={100}
                defaultValue={resource?.capacity ?? 4}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hourly_rate">Saatlik ücret (₺)</Label>
              <Input
                id="hourly_rate"
                name="hourly_rate"
                type="number"
                min={0}
                step="0.01"
                // Kuruş in the database, lira in the form — the only place the
                // two representations meet.
                defaultValue={resource ? resource.hourly_rate / 100 : 0}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Not</Label>
            <Textarea id="notes" name="notes" rows={2} defaultValue={resource?.notes ?? ""} />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="is_active"
              defaultChecked={resource?.is_active ?? true}
              className="size-4 accent-[var(--accent)]"
            />
            Aktif (rezervasyona açık)
          </label>

          {state && !state.ok && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.message}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <SubmitButton label={editing ? "Kaydet" : "Ekle"} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
