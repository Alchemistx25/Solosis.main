import Link from 'next/link';

export const metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <section id="not-found" className="page" data-page aria-labelledby="not-found-title">
      <div className="wrap">
        <div className="page-intro">
          <p className="eyebrow">404</p>
          <h1 id="not-found-title">
            Page not found.
          </h1>
          <p>The page you requested could not be found.</p>
        </div>
        <div className="page-end">
          <Link className="button" href="/">
            Back to home
          </Link>
        </div>
      </div>
    </section>
  );
}
