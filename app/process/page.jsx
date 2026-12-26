import { FxButton } from '@/components/FxButton';

export const metadata = {
  title: 'Process',
  description: 'A clear scope, a prototype you can try, and a tested product you can take over.',
  alternates: { canonical: '/process' },
};

export default function ProcessPage() {
  return (
    <section id="process" className="page" data-page aria-labelledby="process-title">
      <div className="wrap">
        <div className="page-intro">
          <p className="eyebrow">Process</p>
          <h1 id="process-title">
            How we work.
          </h1>
          <p>A clear scope, a prototype you can try, and a tested product you can take over.</p>
        </div>
        <div className="steps">
          <article className="step">
            <h2>Define</h2>
            <p>Agree on the problem, who it affects, and what the first release needs to do.</p>
          </article>
          <article className="step">
            <h2>Prototype</h2>
            <p>Try the main flows early so your feedback shapes the build.</p>
          </article>
          <article className="step">
            <h2>Build and hand over</h2>
            <p>
              Test the agreed scope and hand over the product with the details you need to run it.
            </p>
          </article>
        </div>
        <div className="page-end">
          <FxButton
            href="/contact"
            lead="Start"
            tail=" a project"
            icon="plus"
            iconSide="before"
            label="Start a project"
          />
        </div>
      </div>
    </section>
  );
}
