import Link from 'next/link';
import { HeroLogo3D } from '@/components/HeroLogo3D';
import { Typewriter } from '@/components/Typewriter';
import { WordReveal } from '@/components/WordReveal';
import { MiniModel } from '@/components/MiniModel';

export const metadata = {
  alternates: { canonical: '/' },
};

const SERVICES = [
  {
    shape: 'panes',
    title: 'Web experiences',
    description: 'Responsive websites, landing pages, and web apps that make the next step clear.',
  },
  {
    shape: 'slab',
    title: 'Apps and platforms',
    description: 'Mobile apps, dashboards, and portals designed around day-to-day use.',
  },
  {
    shape: 'gears',
    title: 'Tools and integrations',
    description: 'Connect the tools you use and automate the work you keep repeating.',
  },
];

export default function HomePage() {
  return (
    <section id="home" data-page aria-labelledby="home-title">
      <HeroLogo3D />
      <div className="home-services" aria-labelledby="home-services-title">
        <div className="wrap">
          <div className="home-services-head">
            <div>
              <p className="eyebrow">Services</p>
              <Typewriter id="home-services-title" text="What we build." />
            </div>
            <Link className="text-link" href="/services">
              View all services
            </Link>
          </div>
          <div className="home-services-grid">
            {SERVICES.map(({ shape, title, description }) => (
              <article key={title} className="service-card">
                <div className="service-figure">
                  <MiniModel shape={shape} />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
      <div className="home-close">
        <div className="wrap">
          <WordReveal text="From idea to release." />
          <Link className="button secondary" href="/process">
            See how we work
          </Link>
        </div>
      </div>
    </section>
  );
}
