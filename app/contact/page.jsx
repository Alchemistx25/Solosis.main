import { BriefForm } from '@/components/BriefForm';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata = {
  title: 'Contact',
  description: 'Share what you want to build and reach Solosis Software directly.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <section id="contact" className="page contact" data-page aria-labelledby="contact-title">
      <div className="wrap contact-layout">
        <div className="contact-copy">
          <p className="eyebrow">Contact</p>
          <h1 id="contact-title">
            Let’s talk
            <br />
            software.
          </h1>
          <p>Tell us what you want to build, who it’s for, and what you’d like it to do.</p>
          <div className="contact-direct">
            <p className="contact-label">Email directly</p>
            <a className="contact-email" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </div>
        </div>
        <div className="brief-panel">
          <h2>Send a project brief</h2>
          <p>Submit it directly here, or open, copy, or download it for your email app.</p>
          <BriefForm />
        </div>
      </div>
    </section>
  );
}
