"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createEquipment, updateEquipment } from "@/lib/actions/equipment";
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
import {
  EQUIPMENT_CONDITION_LABELS,
  type ActivityType,
  type Equipment,
  type EquipmentCondition,
} from "@/lib/types";

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      {label}
    </Button>
  );
}

export function EquipmentDialog({
  item,
  activityTypes,
}: {
  item?: Equipment;
  activityTypes: ActivityType[];
}) {
  const editing = Boolean(item);
  const [open, setOpen] = useState(false);
  const action = editing ? updateEquipment.bind(null, item!.id) : createEquipment;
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
            Yeni ekipman
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? "Ekipmanı düzenle" : "Yeni ekipman"}
          </DialogTitle>
          <DialogDescription>
            Bir satır bir parti demektir — “12 padel raketi” tek kayıt.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="eq_name">İsim <span className="text-destructive">*</span></Label>
            <Input id="eq_name" name="name" defaultValue={item?.name} required />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="eq_type">Aktivite türü</Label>
              <select id="eq_type" name="activity_type_id" defaultValue={item?.activity_type_id ?? ""} className={SELECT_CLASS}>
                <option value="">— genel —</option>
                {activityTypes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq_cond">Durum</Label>
              <select id="eq_cond" name="condition" defaultValue={item?.condition ?? "good"} className={SELECT_CLASS}>
                {(Object.keys(EQUIPMENT_CONDITION_LABELS) as EquipmentCondition[]).map((c) => (
                  <option key={c} value={c}>{EQUIPMENT_CONDITION_LABELS[c]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="eq_qty">Adet</Label>
              <Input id="eq_qty" name="quantity" type="number" min={0} defaultValue={item?.quantity ?? 1} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq_price">Alış (₺)</Label>
              <Input
                id="eq_price"
                name="purchase_price"
                inputMode="decimal"
                defaultValue={item?.purchase_price ? item.purchase_price / 100 : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq_on">Alış tarihi</Label>
              <Input id="eq_on" name="purchased_on" type="date" defaultValue={item?.purchased_on ?? ""} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="eq_loc">Konum</Label>
            <Input id="eq_loc" name="location" defaultValue={item?.location ?? ""} placeholder="Resepsiyon dolabı" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="eq_notes">Not</Label>
            <Textarea id="eq_notes" name="notes" rows={2} defaultValue={item?.notes ?? ""} />
          </div>

          {state && !state.ok && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.message}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Submit label={editing ? "Kaydet" : "Ekle"} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
