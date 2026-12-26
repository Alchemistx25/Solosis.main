import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { formatBrief } from '@/lib/brief';
import { sendContactToDiscord } from '@/lib/discord';
import { isSmtpConfigured, sendBriefEmail } from '@/lib/mailer';
import { readBoundedBody } from '@/lib/http';

// nodemailer needs Node APIs, so this route cannot run on the Edge runtime.
export const runtime = 'nodejs';

const RATE_LIMIT_COUNT = 3;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

function json(body, status) {
  return NextResponse.json(body, { status });
}

// Supabase auth cookies are SameSite=Lax, which already blocks cross-site POSTs
// from forms, but checking Origin costs nothing and closes the gap for clients
// that send it loosely.
function originAllowed(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true; // Same-origin fetches may omit it entirely.

  try {
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!originAllowed(request)) {
    return json({ error: 'Request origin is not allowed.' }, 403);
  }

  const mediaType = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    return json({ error: 'Expected application/json.' }, 415);
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  if (!claims?.sub) {
    return json({ error: 'Sign in to send a message.' }, 401);
  }

  // Drained with a hard byte cap rather than request.json(): Content-Length is
  // optional, so a chunked request could otherwise stream an unbounded body
  // straight into the JSON parser.
  const body = await readBoundedBody(request);
  if (body.error) return json({ error: body.error }, body.status);

  let payload;
  try {
    payload = JSON.parse(body.raw || '');
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  // formatBrief wraps the same validation and additionally produces the `text`
  // and `subject` the mailer needs, so one call covers validation and both
  // notification channels.
  const fields = formatBrief(payload);
  if (fields.error) {
    return json({ error: fields.error }, 400);
  }

  // Rate limit, counted in the database so it holds across serverless instances.
  const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
  const { count, error: countError } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', claims.sub)
    .gte('created_at', since);

  if (countError) {
    // Fail closed. Failing open here would turn any database blip into an
    // open relay pointed at the Discord channel.
    console.error('[contact] rate limit check failed:', countError.message);
    return json({ error: 'Could not send your message right now. Please try again shortly.' }, 503);
  }

  if ((count ?? 0) >= RATE_LIMIT_COUNT) {
    return json(
      { error: `You've sent ${RATE_LIMIT_COUNT} messages in the past hour. Please email us directly instead.` },
      429,
    );
  }

  // Discord goes first so the notification still lands if the insert fails:
  // being told about an enquiry matters more than archiving it. The flag is
  // then written in the same insert, which avoids needing an update policy.
  // Generated up front so the Discord embed can carry the same id the row
  // gets, making a notification traceable back to its record.
  const messageId = crypto.randomUUID();

  // Both channels are attempted together rather than in series: one being slow
  // should not delay the other, and neither is allowed to reject, so a failure
  // in one cannot lose the message the other delivered.
  const [discord, email] = await Promise.all([
    sendContactToDiscord({
      name: fields.name,
      email: fields.email,
      projectType: fields.type,
      details: fields.details,
      messageId,
    }),
    sendAdminEmail(fields),
  ]);

  if (!discord.ok) {
    console.error('[contact] discord delivery failed:', discord.error);
  }
  if (!email.ok) {
    console.error('[contact] email delivery failed:', email.error);
  }

  const { error: insertError } = await supabase.from('messages').insert({
    id: messageId,
    user_id: claims.sub,
    name: fields.name,
    email: fields.email,
    project_type: fields.type,
    details: fields.details,
    discord_sent: discord.ok,
    email_sent: email.ok,
  });

  if (insertError) {
    console.error('[contact] insert failed:', insertError.message);
  }

  // Nothing landed at all: tell the truth rather than showing a false success.
  if (!discord.ok && !email.ok && insertError) {
    return json(
      { error: 'We could not deliver your message. Please email us directly.' },
      502,
    );
  }

  return NextResponse.json({
    ok: true,
    delivered: { discord: discord.ok, email: email.ok, stored: !insertError },
  });
}

// Mirrors sendContactToDiscord's contract: never throws, always reports.
// SMTP being unconfigured is a normal state rather than an error -- Discord is
// the primary channel and email was added alongside it.
async function sendAdminEmail(fields) {
  if (!isSmtpConfigured()) {
    return { ok: false, error: 'SMTP is not configured.' };
  }
  try {
    await sendBriefEmail({
      name: fields.name,
      email: fields.email,
      subject: fields.subject,
      text: fields.text,
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error?.message || 'unknown error' };
  }
}

export function GET() {
  return NextResponse.json({ error: 'Method Not Allowed.' }, { status: 405, headers: { Allow: 'POST' } });
}
