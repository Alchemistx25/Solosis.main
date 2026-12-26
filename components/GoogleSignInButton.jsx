'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export function GoogleSignInButton({ next = '/', label = 'Continue with Google' }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function signIn() {
    setPending(true);
    setError('');

    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });

    if (signInError) {
      setError(signInError.message);
      setPending(false);
    }
    // On success the browser navigates to Google, so leave `pending` set.
  }

  return (
    <>
      <button className="button google-button" type="button" onClick={signIn} disabled={pending}>
        <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" focusable="false">
          <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62Z" />
          <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
          <path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33Z" />
          <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
        </svg>
        {pending ? 'Redirecting…' : label}
      </button>
      {error ? (
        <p className="status" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
