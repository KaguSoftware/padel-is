"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { updateClientRecord, deleteClientRecord } from "@/lib/actions/clients";
import { useAction } from "@/lib/use-action";
import { ClientFormFields } from "./client-form-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Client } from "@/lib/types";

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          Kaydediliyor
        </>
      ) : (
        "Değişiklikleri kaydet"
      )}
    </Button>
  );
}

function DeleteClientButton({ client }: { client: Client }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { pending, run } = useAction();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 className="size-4" />
          Sil
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Üyeyi sil</DialogTitle>
          <DialogDescription>
            <strong className="font-medium text-foreground">
              {client.full_name}
            </strong>{" "}
            kalıcı olarak silinecek. Bu işlem geri alınamaz. Üyeyi kayıtlarda
            tutmak için bunun yerine durumunu{" "}
            <strong className="font-medium text-foreground">Pasif</strong> yapın.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Vazgeç
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() =>
              run(() => deleteClientRecord(client.id), {
                success: "Üye silindi.",
                onSuccess: () => router.push("/clients"),
              })
            }
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            Kalıcı olarak sil
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EditClientForm({
  client,
  isAdmin,
}: {
  client: Client;
  isAdmin: boolean;
}) {
  // bind the id so the action keeps the (prevState, formData) shape useActionState needs.
  const [state, formAction] = useActionState(
    updateClientRecord.bind(null, client.id),
    null,
  );

  useEffect(() => {
    if (state?.ok) toast.success(state.message);
  }, [state]);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <ClientFormFields client={client} invalid={state?.ok === false} />

      {state && !state.ok && (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-2 border-t border-border pt-4">
        <SaveButton />
        {/* Deleting is admin-only in RLS too — this just avoids showing a button
            that would fail. */}
        {isAdmin && (
          <div className="ml-auto">
            <DeleteClientButton client={client} />
          </div>
        )}
      </div>
    </form>
  );
}
