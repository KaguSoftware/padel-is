"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Plus, Receipt, Wallet } from "lucide-react";
import { toast } from "sonner";
import { recordPayment, recordCharge, createExpense } from "@/lib/actions/finance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  type Client,
  type ExpenseCategory,
  type PaymentMethod,
} from "@/lib/types";
import { toDateInput } from "@/lib/format";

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

function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  );
}

/** Take money at the desk. */
export function PaymentDialog({ clients }: { clients: Client[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(recordPayment, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message);
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Wallet className="size-4" />
          Ödeme al
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Ödeme al</DialogTitle>
          <DialogDescription>Üyeden tahsil edilen tutarı kaydedin.</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="p_client">Üye <span className="text-destructive">*</span></Label>
            <select id="p_client" name="client_id" required className={SELECT_CLASS} defaultValue="">
              <option value="">— seçin —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.full_name}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="p_amount">Tutar (₺) <span className="text-destructive">*</span></Label>
              <Input id="p_amount" name="amount" inputMode="decimal" placeholder="900" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p_method">Yöntem</Label>
              <select id="p_method" name="method" className={SELECT_CLASS} defaultValue="cash">
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="p_desc">Açıklama</Label>
            <Input id="p_desc" name="description" placeholder="Kort ücreti" />
          </div>
          <ErrorNote message={state && !state.ok ? state.message : undefined} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Submit label="Kaydet" />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Add to what a member owes. */
export function ChargeDialog({ clients }: { clients: Client[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(recordCharge, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message);
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Plus className="size-4" />
          Borç ekle
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Borç ekle</DialogTitle>
          <DialogDescription>Rezervasyon dışı bir ücret.</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="c_client">Üye <span className="text-destructive">*</span></Label>
            <select id="c_client" name="client_id" required className={SELECT_CLASS} defaultValue="">
              <option value="">— seçin —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.full_name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="c_amount">Tutar (₺) <span className="text-destructive">*</span></Label>
            <Input id="c_amount" name="amount" inputMode="decimal" placeholder="450" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="c_desc">Açıklama <span className="text-destructive">*</span></Label>
            <Input id="c_desc" name="description" placeholder="Raket kiralama" required />
          </div>
          <ErrorNote message={state && !state.ok ? state.message : undefined} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Submit label="Kaydet" />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ExpenseDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(createExpense, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message);
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Receipt className="size-4" />
          Gider ekle
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Gider ekle</DialogTitle>
          <DialogDescription>Kulübün ödediği bir tutar.</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="e_desc">Açıklama <span className="text-destructive">*</span></Label>
            <Input id="e_desc" name="description" placeholder="Kort zemini bakımı" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="e_amount">Tutar (₺) <span className="text-destructive">*</span></Label>
              <Input id="e_amount" name="amount" inputMode="decimal" placeholder="6500" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="e_cat">Kategori</Label>
              <select id="e_cat" name="category" className={SELECT_CLASS} defaultValue="other">
                {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((c) => (
                  <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="e_date">Tarih</Label>
            <Input id="e_date" name="spent_on" type="date" defaultValue={toDateInput(new Date())} required />
          </div>
          <ErrorNote message={state && !state.ok ? state.message : undefined} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Submit label="Kaydet" />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
