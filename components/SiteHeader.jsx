'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandMark } from '@/components/BrandMark';
import { AuthStatus } from '@/components/AuthStatus';
import { FxButton } from '@/components/FxButton';

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/process', label: 'Process' },
  { href: '/contact', label: 'Contact' },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link className="brand" href="/">
          <BrandMark />
          Solosis Software
        </Link>
        <nav className="nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label }) => {
            const isCurrent = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={isCurrent ? 'page' : undefined}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="header-actions">
          <AuthStatus />
          <FxButton
            className="small invert"
            href="/contact"
            lead="Start"
            tail=" a project"
            icon="plus"
            iconSide="before"
            label="Start a project"
          />
        </div>
      </div>
    </header>
  );
}
