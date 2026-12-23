import Link from 'next/link';
import { HeroLogo3D } from '@/components/HeroLogo3D';

export default function HomePage() {
  return (
    <section id="home" data-page aria-labelledby="home-title">
      <HeroLogo3D />
      <div className="home-close">
        <div className="wrap">
          <h2>From idea to release.</h2>
          <Link className="button secondary" href="/process">
            See how we work
          </Link>
        </div>
      </div>
    </section>
  );
}
