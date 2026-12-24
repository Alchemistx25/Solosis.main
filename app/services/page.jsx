import Link from 'next/link';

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
          <h1 id="services-title">
            What we build.
          </h1>
          <p>
            Bring us an idea, a workflow that takes too long, or a product that needs a better
            experience.
          </p>
        </div>
        <div className="services-list">
          <article className="detail-row">
            <h2>Web experiences</h2>
            <p>Responsive websites, landing pages, and web apps that make the next step clear.</p>
          </article>
          <article className="detail-row">
            <h2>Apps and platforms</h2>
            <p>Mobile apps, dashboards, and portals designed around day-to-day use.</p>
          </article>
          <article className="detail-row">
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
