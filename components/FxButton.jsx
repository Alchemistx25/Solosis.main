'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

const ICONS = {
  search: (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10.4 10.4 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M8 2.6v10.8M2.6 8h10.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  ),
};

/**
 * A button whose trailing words peel away on hover, letter by letter from the
 * end, while an icon takes their place. The button's width never changes.
 *
 * `lead` stays put, `tail` is the part that leaves. The whole visual row is
 * aria-hidden and a plain `label` is exposed to assistive tech, so screen
 * readers never read the split-up letters one at a time.
 */
export function FxButton({ href, lead, tail, icon = 'search', iconSide = 'after', className = '', label }) {
  const rowRef = useRef(null);
  const rootRef = useRef(null);

  // Each letter collapses its own width on hover, so each needs to know its
  // natural width first. CSS cannot transition from `auto`, hence measuring.
  useEffect(() => {
    const row = rowRef.current;
    const root = rootRef.current;
    if (!row || !root) return;

    let frame = 0;

    function measure() {
      // Mid-hover every width is 0; measuring then would bake that in.
      if (root.matches(':hover') || root.matches(':focus-visible')) return;

      const chars = [...row.querySelectorAll('.fx-char')];
      if (chars.length === 0) return;

      // Three passes, so a write never invalidates a pending read.
      for (const char of chars) char.style.removeProperty('--w');
      const widths = chars.map((char) => char.getBoundingClientRect().width);
      chars.forEach((char, index) => {
        char.style.setProperty('--w', `${widths[index]}px`);
      });
    }

    measure();

    // Inter is loaded with display:swap, so glyph widths change when the real
    // font replaces the fallback. Without this the letters keep fallback widths.
    document.fonts?.ready.then(measure).catch(() => {});

    function onResize() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, [lead, tail]);

  const letters = [...tail];
  const iconNode = <span className={`fx-icon fx-icon-${icon} fx-icon-${iconSide}`}>{ICONS[icon]}</span>;

  return (
    <Link className={`button fx-button ${className}`} href={href} ref={rootRef}>
      {/* Holds the resting width so the button never resizes. */}
      <span className="fx-sizer" aria-hidden="true">
        {lead}
        {tail}
      </span>

      <span className="fx-row" ref={rowRef} aria-hidden="true">
        {iconSide === 'before' ? iconNode : null}
        <span className="fx-lead">{lead}</span>
        <span className="fx-tail">
          {letters.map((char, index) => (
            <span
              // Letters leave from the end of the word, so the last one goes first.
              style={{ '--d': letters.length - 1 - index }}
              className="fx-char"
              key={`${char}-${index}`}
            >
              {char === ' ' ? ' ' : char}
            </span>
          ))}
        </span>
        {iconSide === 'after' ? iconNode : null}
      </span>

      <span className="sr-only">{label ?? `${lead}${tail}`}</span>
    </Link>
  );
}
