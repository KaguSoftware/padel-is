import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * The request's Supabase client. Wrapped in React cache() so the layout, the
 * page, and every data helper in one request share ONE instance.
 *
 * That sharing is load-bearing rather than tidy: the data helpers are
 * cache()-keyed on the client they're handed, so a fresh client per call would
 * silently miss those caches and re-run identical queries.
 */
export const createClient = cache(async function createClient() {
  // Next 16: cookies() is async.
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component, where cookies are read-only.
            // Safe to ignore: the proxy refreshes the session on every request.
          }
        },
      },
    },
  );
});
