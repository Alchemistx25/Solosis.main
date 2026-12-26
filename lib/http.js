// Request helpers shared by the route handlers.

export const MAX_BODY_BYTES = 16 * 1024;

/**
 * Reads a request body as text, refusing to buffer more than `limit` bytes.
 *
 * Checking Content-Length alone is not enough: the header is optional, and a
 * chunked request simply omits it. So the declared length is used as a cheap
 * early reject, and the real cap is enforced while draining the stream.
 *
 * Returns `{ raw }` on success, or `{ status, error }` to send back as-is.
 */
export async function readBoundedBody(request, limit = MAX_BODY_BYTES) {
  const rawLength = request.headers.get('content-length');
  if (rawLength !== null) {
    const parsedLength = Number(rawLength);
    if (!Number.isFinite(parsedLength) || parsedLength < 0) {
      return { status: 400, error: 'Invalid Content-Length header.' };
    }
    if (parsedLength > limit) {
      return { status: 413, error: 'Request body is too large.' };
    }
  }

  if (!request.body) return { raw: '' };

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > limit) {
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

/**
 * Narrows a user-supplied `next` parameter to a path on this site.
 *
 * Open-redirect guard. `//evil.com` and `https://evil.com` are both accepted by
 * Response.redirect, and browsers normalise a backslash to a slash for http(s)
 * URLs, so `/\evil.com` is another way of writing `//evil.com`. Anything that
 * is not an unambiguous single-slash relative path is discarded.
 */
export function safeInternalPath(value, fallback = '/') {
  if (typeof value !== 'string') return fallback;
  // Control characters are stripped by URL parsers, so strip them before the
  // checks rather than letting "/\tevil" slip past as a relative path.
  const path = value.replace(/[\u0000-\u001f\u007f]/g, '');
  if (!path.startsWith('/')) return fallback;
  if (path.startsWith('//') || path.startsWith('/\\')) return fallback;
  return path;
}
