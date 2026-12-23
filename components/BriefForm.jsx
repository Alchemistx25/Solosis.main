'use client';

import { useState } from 'react';
import { PROJECT_TYPES, formatBrief } from '@/lib/brief';

export function BriefForm() {
  const [status, setStatus] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      name: String(data.get('name') || ''),
      email: String(data.get('email') || ''),
      type: String(data.get('type') || ''),
      details: String(data.get('details') || ''),
    };

    const result = formatBrief(payload);
    if (result.error) {
      setStatus(result.error);
      return;
    }

    const action = event.nativeEvent.submitter?.value || 'copy';

    if (action === 'download') {
      const url = URL.createObjectURL(
        new Blob([result.text], { type: 'text/plain;charset=utf-8' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Solosis_Project_Brief.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('Brief downloaded.');
      return;
    }

    // Write immediately inside the submit gesture so clipboard access isn't lost.
    try {
      await navigator.clipboard.writeText(result.text);
      setStatus('Brief copied.');
    } catch {
      setStatus('Clipboard access is unavailable here. Use Download brief.');
    }
  }

  return (
    <form id="brief-form" action="/api/brief" method="post" onSubmit={handleSubmit}>
      <div className="fields">
        <label>
          Name
          <input name="name" autoComplete="name" maxLength={120} required />
        </label>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
      </div>
      <label className="select">
        Project type
        <select name="type" defaultValue={PROJECT_TYPES[0]}>
          {PROJECT_TYPES.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </label>
      <label>
        What do you want to build?
        <textarea name="details" maxLength={3000} required />
      </label>
      <div className="form-actions">
        <button className="button" type="submit" name="action" value="copy">
          Copy brief
        </button>
        <button className="button secondary" type="submit" name="action" value="download">
          Download brief
        </button>
      </div>
      <p className="status" role="status" id="brief-status">
        {status}
      </p>
    </form>
  );
}
