import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client — BYPASSES RLS ENTIRELY.
 *
 * Only reach for this where RLS genuinely cannot express the need (creating a
 * staff auth user, the first-admin bootstrap). Every call site must do its own
 * authorization check first — usually `await requireAdmin()` — because the
 * database will not do it for you here.
 *
 * "server-only" makes importing this from a Client Component a build error
 * rather than a leaked key.
 */
export function createServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set.");

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
