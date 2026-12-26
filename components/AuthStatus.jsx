'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Reads auth state in the browser rather than in the root layout on purpose:
// calling cookies() in the layout would opt every marketing page out of static
// rendering. The trade-off is a brief unauthenticated state on first paint,
// which `loading` keeps invisible instead of flashing "Sign in" at people who
// are already signed in.
export function AuthStatus() {
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data?.user ?? null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return <span className="auth-status" aria-hidden="true" />;
  }

  if (!user) {
    return (
      <Link className="auth-link" href={`/signin?next=${encodeURIComponent(pathname)}`}>
        Sign in
      </Link>
    );
  }

  const label = user.email || 'Signed in';

  return (
    <div className="auth-status">
      <span className="auth-email" title={label}>
        {label}
      </span>
      <form action="/auth/signout" method="post">
        <button className="auth-link" type="submit">
          Sign out
        </button>
      </form>
    </div>
  );
}
