import { CONTACT_EMAIL, SITE_NAME } from '@/lib/site';

export const PROJECT_TYPES = [
  'Website or web app',
  'Mobile app or platform',
  'Tool or integration',
  'Something else',
];

const ALLOWED_PROJECT_TYPES = new Set(PROJECT_TYPES);
const EMAIL_PATTERN = /^[^\s@]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

/**
 * Validates and normalises a brief payload into trimmed, length-capped fields.
 * Single source of truth for validation: the contact API and the mailto
 * formatter both go through this, so they cannot drift apart.
 */
export function normalizeBrief(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Invalid project brief payload.' };
  }

  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';
  const email = typeof input.email === 'string' ? input.email.trim().slice(0, 254) : '';
  const rawType = typeof input.type === 'string' ? input.type.trim() : '';
  const type = ALLOWED_PROJECT_TYPES.has(rawType) ? rawType : PROJECT_TYPES[0];
  const details = typeof input.details === 'string' ? input.details.trim().slice(0, 3000) : '';

  if (!name || !details) {
    return { error: 'Enter your name and a project description.' };
  }

  if (!email || !EMAIL_PATTERN.test(email)) {
    return { error: 'Enter a valid email address.' };
  }

  return { name, email, type, details };
}

export function formatBrief(input) {
  const fields = normalizeBrief(input);
  if (fields.error) return { error: fields.error };

  const { name, email, type, details } = fields;

  const text = [
    `${SITE_NAME} — Project brief`,
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Project type: ${type}`,
    '',
    details,
  ].join('\n');

  // Spreads every normalised field, `details` included, so callers that need
  // the raw message (the Discord embed) and callers that only need the
  // formatted text (the mailer) can both read what they want from one object.
  return { text, subject: `Project brief: ${type} — ${name}`, ...fields };
}

export function buildBriefMailto({ subject, text }) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}
