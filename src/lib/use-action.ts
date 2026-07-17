"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/types";

type RunOptions = {
  /** Toast on success. Omit for silent success (optimistic UI already showed it). */
  success?: string;
  /** Applied immediately, before the server responds. */
  optimistic?: () => void;
  /** Undo the optimistic change if the server rejects or throws. */
  rollback?: () => void;
  /** Runs after a successful result — e.g. close a dialog. */
  onSuccess?: () => void;
};

/**
 * The one way to fire a server action from a client component:
 * optimistic apply -> run -> on failure roll back and surface the reason.
 *
 * Centralised so every mutation in the app talks to the user identically.
 * Errors are ALWAYS toasted; success only when a message is given.
 */
export function useAction() {
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<ActionResult>, opts: RunOptions = {}) {
    opts.optimistic?.();
    startTransition(async () => {
      try {
        const result = await fn();
        if (result && !result.ok) {
          opts.rollback?.();
          toast.error(result.message);
          return;
        }
        if (opts.success) toast.success(opts.success);
        opts.onSuccess?.();
      } catch {
        opts.rollback?.();
        toast.error("Bir şeyler ters gitti. Lütfen tekrar deneyin.");
      }
    });
  }

  return { pending, run };
}
