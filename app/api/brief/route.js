import { NextResponse } from 'next/server';
import { buildBriefMailto, formatBrief } from '@/lib/brief';
import { CONTACT_EMAIL } from '@/lib/site';

const MAX_BODY_BYTES = 16 * 1024;
const ALLOWED_METHODS = 'POST, OPTIONS';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderHtmlPage({ title, heading, body, status = 200 }) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} | Solosis Software</title>
<style>
  body{margin:0;padding:48px 24px;background:#f6f6f6;color:#101010;font-family:"Helvetica Neue",Arial,sans-serif;line-height:1.55}
  main{max-width:640px;margin:0 auto;background:#fff;border:1px solid #ddd;border-radius:10px;padding:32px}
  h1{margin:0 0 12px;font-size:1.75rem;letter-spacing:-.04em}
  p{margin:0 0 18px;color:#525252}
  textarea{width:100%;min-height:220px;box-sizing:border-box;padding:12px;border:1px solid #ddd;border-radius:6px;font:inherit;background:#fcfcfc;color:#101010;margin-bottom:18px}
  a{display:inline-flex;align-items:center;min-height:42px;padding:0 16px;border-radius:7px;background:#101010;color:#fff;text-decoration:none;font-weight:650;font-size:.9rem}
</style>
</head>
<body>
<main>
  <h1>${escapeHtml(heading)}</h1>
  ${body}
  <a href="/contact">Back to contact</a>
</main>
</body>
</html>`;

  return new NextResponse(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

async function readBoundedBody(request) {
  const rawLength = request.headers.get('content-length');
  if (rawLength !== null) {
    const parsedLength = Number(rawLength);
    if (!Number.isFinite(parsedLength) || parsedLength < 0) {
      return { status: 400, error: 'Invalid Content-Length header.' };
    }
    if (parsedLength > MAX_BODY_BYTES) {
      return { status: 413, error: 'Request body is too large.' };
    }
  }

  if (!request.body) {
    return { raw: '' };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return { status: 413, error: 'Request body is too large.' };
      }
      chunks.push(value);
    }
  } catch {
    return { status: 400, error: 'Could not read request body.' };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { raw: new TextDecoder('utf-8').decode(combined) };
}

function methodNotAllowed() {
  return NextResponse.json(
    { error: 'Method Not Allowed.' },
    { status: 405, headers: { Allow: ALLOWED_METHODS } },
  );
}

export async function POST(request) {
  const bodyResult = await readBoundedBody(request);
  if (bodyResult.error) {
    return NextResponse.json({ error: bodyResult.error }, { status: bodyResult.status });
  }

  const mediaType = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const isForm = mediaType === 'application/x-www-form-urlencoded';
  let payload;
  let action = 'copy';

  if (mediaType === 'application/json') {
    try {
      payload = JSON.parse(bodyResult.raw || '{}');
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }
  } else if (isForm) {
    const params = new URLSearchParams(bodyResult.raw);
    payload = Object.fromEntries(params);
    const requested = params.get('action');
    action = requested === 'copy' || requested === 'email' ? requested : 'download';
  } else {
    return NextResponse.json({ error: 'Unsupported content type.' }, { status: 415 });
  }

  const result = formatBrief(payload);
  if (result.error) {
    if (isForm) {
      return renderHtmlPage({
        title: 'Brief error',
        heading: 'Check your project brief',
        body: `<p>${escapeHtml(result.error)}</p>`,
        status: 400,
      });
    }
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  if (isForm && (action === 'copy' || action === 'email')) {
    const mailtoHref = buildBriefMailto(result);
    return renderHtmlPage({
      title: 'Project brief ready',
      heading: 'Your project brief is ready',
      body: `<p>Open it in your email app to send to ${escapeHtml(CONTACT_EMAIL)}, or select and copy the text below.</p><textarea readonly aria-label="Project brief">${escapeHtml(result.text)}</textarea><p><a href="${escapeHtml(mailtoHref)}">Email ${escapeHtml(CONTACT_EMAIL)}</a></p>`,
      status: 200,
    });
  }

  if (isForm && action === 'download') {
    return new NextResponse(result.text, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Solosis_Project_Brief.txt"',
      },
    });
  }

  return NextResponse.json({ text: result.text });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { Allow: ALLOWED_METHODS } });
}

export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
