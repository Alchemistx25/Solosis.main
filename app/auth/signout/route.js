import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// POST only: a GET sign-out can be triggered by any <img> tag on any site.
export async function POST(request) {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host');
  const base =
    process.env.NODE_ENV !== 'development' && forwardedHost ? `https://${forwardedHost}` : origin;

  return NextResponse.redirect(`${base}/`, { status: 303 });
}
