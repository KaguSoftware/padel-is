/**
 * The single contract every server action returns.
 *
 * `null` means "nothing to report" (the action redirected, or the optimistic UI
 * already said everything). Anything else is surfaced to the user by
 * useAction() — errors always as a toast, successes only when asked for.
 *
 * This lives in its own file on purpose: it is imported by every action module
 * AND by the client-side hook, so parking it inside one feature's action file
 * would make that file a dependency of the whole app.
 */
export type ActionResult = { ok: boolean; message: string } | null;

export const ok = (message = ""): ActionResult => ({ ok: true, message });
export const fail = (message: string): ActionResult => ({ ok: false, message });
