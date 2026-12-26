'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PROJECT_TYPES, buildBriefMailto, formatBrief } from '@/lib/brief';
import { createClient } from '@/lib/supabase/client';
import { CONTACT_EMAIL } from '@/lib/site';

export function BriefForm() {
  const [status, setStatus] = useState('');
  const [isError, setIsError] = useState(false);
  const [sending, setSending] = useState(false);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data?.user ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  function report(message, failed = false) {
    setStatus(message);
    setIsError(failed);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') || ''),
      email: String(data.get('email') || ''),
      type: String(data.get('type') || ''),
      details: String(data.get('details') || ''),
    };

    const result = formatBrief(payload);
    if (result.error) {
      report(result.error, true);
      return;
    }

    const action = event.nativeEvent.submitter?.value || 'send';

    // Sending goes through /api/contact, which requires a signed-in session and
    // fans the message out to Discord, email and the archive in one request.
    if (action === 'send') {
      setSending(true);
      report('Sending…');
      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = await response.json().catch(() => ({}));

        if (!response.ok) {
          report(body.error || 'Could not send your message. Please try again.', true);
          return;
        }

        // Honest about partial delivery rather than showing a blanket success.
        const delivered = body.delivered || {};
        if (delivered.discord === false && delivered.email === false) {
          report(
            'Your message was saved, but neither notification channel confirmed. We will still see it — email us directly if you need a faster reply.',
            false,
          );
        } else {
          report('Message sent. We will reply to the email address above.');
        }
        form.reset();
      } catch {
        report('Network error. Check your connection, or email us directly.', true);
      } finally {
        setSending(false);
      }
      return;
    }

    if (action === 'email') {
      window.location.href = buildBriefMailto(result);
      report(
        `Opening your email app addressed to ${CONTACT_EMAIL}. If nothing opens, copy or download the brief.`,
      );
      return;
    }

    if (action === 'download') {
      const url = URL.createObjectURL(
        new Blob([result.text], { type: 'text/plain;charset=utf-8' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Solosis_Project_Brief.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      report(`Brief downloaded. Attach it in an email to ${CONTACT_EMAIL}.`);
      return;
    }

    // Write immediately inside the submit gesture so clipboard access isn't lost.
    try {
      await navigator.clipboard.writeText(result.text);
      report(`Brief copied. Paste it into an email to ${CONTACT_EMAIL}.`);
    } catch {
      report('Clipboard access is unavailable here. Use Open in email or Download brief.', true);
    }
  }

  return (
    // action/method keep the form working without JavaScript: a plain submit
    // falls through to the brief route, which renders a copyable brief.
    <form id="brief-form" action="/api/brief" method="post" onSubmit={handleSubmit}>
      <div className="fields">
        <label>
          Name
          <input
            name="name"
            autoComplete="name"
            maxLength={120}
            defaultValue={user?.user_metadata?.full_name || ''}
            key={`name-${user?.id || 'anon'}`}
            disabled={sending}
            required
          />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            defaultValue={user?.email || ''}
            key={`email-${user?.id || 'anon'}`}
            disabled={sending}
            required
          />
        </label>
      </div>
      <label className="select">
        Project type
        <select name="type" defaultValue={PROJECT_TYPES[0]} disabled={sending}>
          {PROJECT_TYPES.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </label>
      <label>
        What do you want to build?
        <textarea name="details" maxLength={3000} disabled={sending} required />
      </label>

      <div className="form-actions">
        {authLoading ? null : user ? (
          <button className="button" type="submit" name="action" value="send" disabled={sending}>
            {sending ? 'Sending…' : 'Send message'}
          </button>
        ) : (
          <Link className="button" href="/signin?next=%2Fcontact">
            Sign in to send
          </Link>
        )}
        <button className="button secondary" type="submit" name="action" value="email">
          Open in email
        </button>
        <button className="button secondary" type="submit" name="action" value="copy">
          Copy brief
        </button>
        <button className="button secondary" type="submit" name="action" value="download">
          Download brief
        </button>
      </div>

      {!authLoading && !user ? (
        <p className="form-note">
          Sending through the site needs a quick Google sign-in so we know the reply address is
          real. You can always email us directly instead.
        </p>
      ) : null}

      <p
        className={`status${isError ? ' status-error' : ''}`}
        role="status"
        aria-live="polite"
        id="brief-status"
      >
        {status}
      </p>
    </form>
  );
}
