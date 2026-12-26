export const SITE_NAME = 'Solosis Software';
// Canonical URLs, Open Graph tags, the sitemap and robots.txt all derive from
// this one value, so an `http://` here quietly publishes the whole site under
// the wrong scheme -- search engines treat http and https as separate sites.
// A misconfigured env var should not be able to cause that, so anything that
// is not a local address is pinned to https.
function canonicalOrigin(value) {
  const raw = (value || 'https://solosis.in').trim().replace(/\/+$/, '');
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|$|\/)/i.test(withScheme);
  return isLocal ? withScheme : withScheme.replace(/^http:\/\//i, 'https://');
}

export const SITE_URL = canonicalOrigin(process.env.NEXT_PUBLIC_SITE_URL);
export const CONTACT_EMAIL = 'contact@solosis.in';
export const SITE_DESCRIPTION =
  'We design and build websites, apps, and internal tools around how people actually use them.';
