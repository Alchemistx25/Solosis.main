import Link from 'next/link';
import { Typewriter } from '@/components/Typewriter';
import { MiniModel } from '@/components/MiniModel';

export const metadata = {
  title: 'Services',
  description: 'Web experiences, mobile apps, platforms, and internal tools built by Solosis Software.',
  alternates: { canonical: '/services' },
};

export default function ServicesPage() {
  return (
    <section id="services" className="page" data-page aria-labelledby="services-title">
      <div className="wrap">
        <div className="page-intro">
          <p className="eyebrow">Services</p>
          <Typewriter as="h1" id="services-title" text="What we build." />
          <p>
            Bring us an idea, a workflow that takes too long, or a product that needs a better
            experience.
          </p>
        </div>
        <div className="services-list">
          <article className="detail-row">
            <div className="detail-figure">
              <MiniModel shape="panes" />
            </div>
            <h2>Web experiences</h2>
            <p>Responsive websites, landing pages, and web apps that make the next step clear.</p>
          </article>
          <article className="detail-row">
            <div className="detail-figure">
              <MiniModel shape="slab" />
            </div>
            <h2>Apps and platforms</h2>
            <p>Mobile apps, dashboards, and portals designed around day-to-day use.</p>
          </article>
          <article className="detail-row">
            <div className="detail-figure">
              <MiniModel shape="gears" />
            </div>
            <h2>Tools and integrations</h2>
            <p>Connect the tools you use and automate the work you keep repeating.</p>
          </article>
        </div>
        <div className="page-end">
          <Link className="button" href="/contact">
            Discuss your project
          </Link>
        </div>
      </div>
    </section>
  );
}
