import { SITE_URL } from '@/lib/site';

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // The pages also carry a noindex meta tag; this stops a crawler
      // spending its budget on them in the first place.
      disallow: ['/api/', '/admin', '/signin', '/auth/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
