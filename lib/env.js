// Public environment values only. Anything in here is safe to ship to the
// browser. Server-only secrets (the service role key, the Discord webhook)
// are read directly inside the server modules that need them, so they can
// never be pulled into a client bundle by an accidental import.
//
// These must be written as literal `process.env.NEXT_PUBLIC_*` lookups:
// Next replaces them at build time by matching the source text, so a
// computed key such as process.env[name] would silently become undefined.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    'Missing Supabase environment variables. Copy .env.example to .env.local and fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
  );
}
