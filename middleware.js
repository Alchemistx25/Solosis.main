import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env';

// Server Components cannot write cookies, so refreshing the Supabase session
// has to happen here. Two rules this file has to respect or sessions drop:
//
//   1. Nothing may run between creating the client and awaiting the claims
//      call. Any await in that gap can let the cookie jar desync.
//   2. The response object returned must be the one the cookie handler built.
//      Constructing a fresh NextResponse at the end discards the rotated
//      tokens and logs the user out roughly every hour.
export async function middleware(request) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // A Supabase outage must not take the marketing site down with it. On
  // failure we fall through as "signed out": public pages render normally and
  // only /admin redirects to sign-in.
  let claims = null;
  try {
    const { data } = await supabase.auth.getClaims();
    claims = data?.claims ?? null;
  } catch (error) {
    console.error('[middleware] session refresh failed:', error?.message || error);
  }

  // Only a signed-in check. Whether the user is an *admin* is decided by the
  // database via is_admin(), re-checked inside the page itself — middleware is
  // a redirect convenience, never the authorization boundary.
  if (!claims && request.nextUrl.pathname.startsWith('/admin')) {
    const signIn = request.nextUrl.clone();
    signIn.pathname = '/signin';
    signIn.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    const redirectResponse = NextResponse.redirect(signIn);
    // Rule 2 again: a fresh response would drop any cookies the handler above
    // rotated. Unreachable today (no claims means nothing was refreshed), but
    // the next person to add a check here should not have to rediscover it.
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and image files, which never need a session.
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|opengraph-image|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)',
  ],
};
