import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Section } from "@/lib/types";

export type SessionContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  profile: Profile;
  sections: Set<Section>;
  isAdmin: boolean;
};

/**
 * Who is signed in, and what may they see. Redirects to /login if signed out.
 *
 * cache()-wrapped so a layout and its page share ONE lookup per request rather
 * than each paying a round-trip. One RPC (not two queries) because the profile
 * and the grants are always needed together and always gate everything else on
 * the page — trips are the cost, not queries.
 */
export const getSessionContext = cache(
  async function getSessionContext(): Promise<SessionContext> {
    const supabase = await createClient();

    // getClaims() verifies the JWT locally; the proxy already refreshed it on
    // this request. See lib/supabase/proxy.ts for why this isn't getUser().
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) redirect("/login");

    const { data: row } = await supabase.rpc("session_context");
    const ctx = row as { profile: Profile; sections: Section[] } | null;

    // No profile means the account was deactivated (or the row vanished) while
    // the cookie is still valid — treat it as signed out.
    if (!ctx?.profile) redirect("/login");

    return {
      supabase,
      userId,
      profile: ctx.profile,
      sections: new Set<Section>(ctx.sections ?? []),
      isAdmin: ctx.profile.is_admin,
    };
  },
);

/** Admins hold every section implicitly — mirrors has_section() in SQL. */
export function canAccess(ctx: SessionContext, section: Section): boolean {
  return ctx.isAdmin || ctx.sections.has(section);
}

/**
 * Page guard. Sends anyone without the grant back to the dashboard.
 * RLS blocks the data regardless; this just avoids showing an empty screen
 * where a "no permission" answer is the honest one.
 */
export async function requireSection(section: Section): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!canAccess(ctx, section)) redirect("/");
  return ctx;
}

export async function requireAdmin(): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx.isAdmin) redirect("/");
  return ctx;
}

/**
 * The signed-in user's id, straight from the local JWT. For lightweight actions
 * that need an id and nothing else — skips the session_context round-trip.
 */
export async function getUserId(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<string | null> {
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}
