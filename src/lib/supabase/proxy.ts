import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase session cookie on every request and bounces signed-out
 * traffic to /login.
 *
 * This is an OPTIMISTIC check only — it proves a session exists, not what the
 * user may do. Real authorization is `requireSection()` / `requireAdmin()` in
 * the page, backed by RLS in the database. Next's own docs are explicit that
 * proxy is not a session-management or authorization solution.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do not put code between createServerClient and this call. It refreshes the
  // auth token, and anything in between risks random logouts that are miserable
  // to reproduce.
  //
  // getClaims() rather than getUser(): it reads and refreshes the session the
  // same way, but verifies the JWT locally against the project's JWKS instead
  // of paying an auth-server round-trip on EVERY request. If the project uses a
  // legacy HS256 shared secret it transparently falls back to a network call —
  // still correct, just slower.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;

  const { pathname } = request.nextUrl;
  const isAuthRoute = pathname.startsWith("/login");

  if (!user && !isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Send them back where they were headed once they sign in.
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
