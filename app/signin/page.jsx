import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { CONTACT_EMAIL } from '@/lib/site';
import { safeInternalPath } from '@/lib/http';

export const metadata = {
  title: 'Sign in',
  description: 'Sign in to send a project enquiry to Solosis Software.',
  alternates: { canonical: '/signin' },
  robots: { index: false, follow: false },
};

export default async function SignInPage({ searchParams }) {
  const params = await searchParams;
  const next = safeInternalPath(params?.next, '/contact');
  const error = typeof params?.error === 'string' ? params.error : '';

  return (
    <section className="page signin" data-page aria-labelledby="signin-title">
      <div className="wrap signin-layout">
        <div className="signin-panel">
          <p className="eyebrow">Sign in</p>
          <h1 id="signin-title">Verify it&rsquo;s you.</h1>
          <p>
            We ask you to sign in before sending a message so we can be sure enquiries come from a
            real inbox we can reply to.
          </p>

          {error ? (
            <p className="status signin-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="signin-action">
            <GoogleSignInButton next={next} />
          </div>

          <p className="signin-alt">
            Would rather not sign in? Email us directly at{' '}
            <a className="text-link" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
