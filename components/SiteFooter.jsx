import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <Link className="brand" href="/">
          <BrandMark />
          Solosis Software
        </Link>
        <Link href="/contact">Contact</Link>
      </div>
    </footer>
  );
}
