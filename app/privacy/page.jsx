import { CONTACT_EMAIL, SITE_NAME } from '@/lib/site';

export const metadata = {
  title: 'Privacy',
  description: `How ${SITE_NAME} handles project brief submissions and privacy.`,
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <section id="privacy" className="page" data-page aria-labelledby="privacy-title">
      <div className="wrap">
        <div className="page-intro">
          <p className="eyebrow">Privacy</p>
          <h1 id="privacy-title">Simple privacy.</h1>
          <p>
            This website does not use advertising trackers or third-party analytics cookies. We only
            collect the information you choose to send us.
          </p>
        </div>
        <div className="services-list">
          <article className="detail-row">
            <h2>Project briefs</h2>
            <p>
              When you submit the contact form, your name, email, project type, and message are
              emailed to {CONTACT_EMAIL} so we can respond. Submissions are not stored in a website
              database.
            </p>
          </article>
          <article className="detail-row">
            <h2>Server protection</h2>
            <p>
              Your IP address may be held briefly in server memory solely to prevent automated form
              spam and is discarded automatically after a short window.
            </p>
          </article>
          <article className="detail-row">
            <h2>Your data</h2>
            <p>
              To ask what we have received from you or request deletion of an email thread, write to{' '}
              <a className="inline-link" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
