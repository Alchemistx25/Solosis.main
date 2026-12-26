import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';
import { CONTACT_EMAIL } from '@/lib/site';

const FOOTER_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/process', label: 'Process' },
  { href: '/contact', label: 'Contact' },
];

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="brand" href="/">
              <BrandMark />
              Solosis Software
            </Link>
            <p>
              We design and build websites, apps, and internal tools around how people actually use
              them.
            </p>
          </div>
          <nav className="footer-nav" aria-label="Footer navigation">
            <p className="footer-heading">Pages</p>
            <ul>
              {FOOTER_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="footer-cta">
            <p className="footer-heading">Start a project</p>
            <p>Share what you want to build and prepare a project brief in minutes.</p>
            <a className="footer-email" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            <Link className="button small invert" href="/contact">
              Prepare a brief
            </Link>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© {year} Solosis Software</p>
          <div className="footer-meta">
            <Link href="/privacy">Privacy</Link>
            <span aria-hidden="true">·</span>
            <span>Independent software studio</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
