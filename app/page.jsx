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

const PROJECTS = [
  {
    name: 'Manna Billing Software',
    meta: 'Private client work · Desktop app',
    description:
      'Custom B2B billing software tailored to the business’s workflow, handling GST tax and recurring bills.',
    tags: ['B2B', 'Desktop software', 'GST tax', 'Recurring bills'],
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
      <div className="home-work" aria-labelledby="home-work-title">
        <div className="wrap">
          <div className="home-work-head">
            <p className="eyebrow">Selected work</p>
            <h2 id="home-work-title">Built for real workflows.</h2>
          </div>
          <div className="work-list">
            {PROJECTS.map(({ name, meta, description, tags }) => (
              <article key={name} className="work-row">
                <div className="work-title">
                  <p className="work-meta">{meta}</p>
                  <h3>{name}</h3>
                </div>
                <div className="work-body">
                  <p>{description}</p>
                  <ul className="tag-list" aria-label={`${name} highlights`}>
                    {tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                </div>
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
