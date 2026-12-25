'use client';

import { useState } from 'react';
import { PROJECT_TYPES, buildBriefMailto, formatBrief } from '@/lib/brief';
import { CONTACT_EMAIL } from '@/lib/site';

export function BriefForm() {
  const [status, setStatus] = useState('');
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') || ''),
      email: String(data.get('email') || ''),
      type: String(data.get('type') || ''),
      details: String(data.get('details') || ''),
      website: String(data.get('website') || ''),
    };

    const result = formatBrief(payload);
    if (result.error) {
      setStatus(result.error);
      return;
    }

    const action = event.nativeEvent.submitter?.value || 'send';

    if (action === 'email') {
      window.location.href = buildBriefMailto(result);
      setStatus(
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
      setStatus(`Brief downloaded. Attach it in an email to ${CONTACT_EMAIL}.`);
      return;
    }

    if (action === 'copy') {
      // Write immediately inside the submit gesture so clipboard access isn't lost.
      try {
        await navigator.clipboard.writeText(result.text);
        setStatus(`Brief copied. Paste it into an email to ${CONTACT_EMAIL}.`);
      } catch {
        setStatus('Clipboard access is unavailable here. Use Send brief or Download.');
      }
      return;
    }

    setIsSending(true);
    setStatus('Sending your brief…');
    try {
      const response = await fetch('/api/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, action: 'send' }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus(
          body.error ||
            `Could not send your brief right now. Please email ${CONTACT_EMAIL} directly.`,
        );
        return;
      }
      form.reset();
      setStatus('Brief sent. We will reply to your email shortly.');
    } catch {
      setStatus(
        `Network error while sending. Please email ${CONTACT_EMAIL} directly or use Copy/Download.`,
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form id="brief-form" action="/api/brief" method="post" onSubmit={handleSubmit}>
      <div className="honeypot" aria-hidden="true">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="fields">
        <label>
          Name
          <input name="name" autoComplete="name" maxLength={120} required disabled={isSending} />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            disabled={isSending}
          />
        </label>
      </div>
      <label className="select">
        Project type
        <select name="type" defaultValue={PROJECT_TYPES[0]} disabled={isSending}>
          {PROJECT_TYPES.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </label>
      <label>
        What do you want to build?
        <textarea name="details" maxLength={3000} required disabled={isSending} />
      </label>
      <div className="form-actions">
        <button className="button" type="submit" name="action" value="send" disabled={isSending}>
          {isSending ? 'Sending…' : 'Send brief'}
        </button>
        <div className="form-actions-secondary">
          <button
            className="button secondary"
            type="submit"
            name="action"
            value="email"
            disabled={isSending}
          >
            Open in email
          </button>
          <button
            className="button secondary"
            type="submit"
            name="action"
            value="copy"
            disabled={isSending}
          >
            Copy
          </button>
          <button
            className="button secondary"
            type="submit"
            name="action"
            value="download"
            disabled={isSending}
          >
            Download
          </button>
        </div>
      </div>
      <p className="status" role="status" aria-live="polite" id="brief-status">
        {status}
      </p>
    </form>
  );
}
