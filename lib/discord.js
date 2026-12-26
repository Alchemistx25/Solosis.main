// Discord webhook delivery. Server-only: the webhook URL is a bearer token in
// URL form — anyone holding it can post to the channel as you.

const EMBED_DESCRIPTION_LIMIT = 4096;
const FIELD_VALUE_LIMIT = 1024;

function truncate(value, limit) {
  const text = String(value ?? '');
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}

// Free text goes inside a fenced code block, which Discord renders literally:
// no markdown, no masked [text](url) links, no mention syntax. The only way
// out of a fence is another fence, so backtick runs are broken up.
function fence(value) {
  // Coerced, not assumed: this module's contract is that it never throws, and
  // a non-string `details` would otherwise take the whole request down from
  // outside the try block below.
  return String(value ?? '').replace(/`{2,}/g, (run) => run.split('').join('​'));
}

// Short single-line values sit outside a fence, so strip the characters that
// would let them break the embed layout.
function inlineSafe(value) {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/`/g, 'ˋ')
    .trim();
}

/**
 * Posts a contact message to the configured Discord webhook.
 * Never throws: returns a result so one failing channel cannot fail the request.
 */
export async function sendContactToDiscord({ name, email, projectType, details, messageId }) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return { ok: false, error: 'DISCORD_WEBHOOK_URL is not configured.' };
  }

  const payload = {
    username: 'Solosis Contact',
    // Belt and braces alongside the code fence: even if a mention string got
    // through, Discord is told to resolve none of them.
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: truncate(`New enquiry — ${inlineSafe(projectType)}`, 256),
        description: truncate(
          `\`\`\`\n${fence(details)}\n\`\`\``,
          EMBED_DESCRIPTION_LIMIT,
        ),
        color: 0x101010,
        fields: [
          { name: 'Name', value: truncate(inlineSafe(name), FIELD_VALUE_LIMIT), inline: true },
          { name: 'Email', value: truncate(inlineSafe(email), FIELD_VALUE_LIMIT), inline: true },
        ],
        footer: { text: truncate(`Message ${messageId}`, 2048) },
        timestamp: new Date().toISOString(),
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      // Without a timeout a hanging webhook would hold the serverless
      // function open until the platform kills it.
      signal: AbortSignal.timeout(8000),
    });

    // Webhooks answer 204 No Content on success.
    if (response.ok) {
      return { ok: true };
    }

    if (response.status === 429) {
      const retryAfter = await response.json().catch(() => ({}));
      return { ok: false, error: `Discord rate limited (retry after ${retryAfter.retry_after ?? '?'}s).` };
    }

    const body = await response.text().catch(() => '');
    return { ok: false, error: `Discord responded ${response.status}: ${truncate(body, 200)}` };
  } catch (error) {
    const reason = error?.name === 'TimeoutError' ? 'timed out' : error?.message || 'unknown error';
    return { ok: false, error: `Discord request failed: ${reason}` };
  }
}
