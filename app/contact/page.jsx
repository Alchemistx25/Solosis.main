import { BriefForm } from '@/components/BriefForm';

export const metadata = {
  title: 'Contact',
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
        </div>
        <div className="brief-panel">
          <h2>Prepare a project brief</h2>
          <p>Copy or download your brief when it’s ready.</p>
          <BriefForm />
        </div>
      </div>
    </section>
  );
}
