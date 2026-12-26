'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Reveals a heading word by word, each rising from behind its own baseline
 * mask, with an optional arrow arriving last.
 *
 * Deliberately a different motion from Typewriter: the two headings sit on the
 * same page, so reusing one effect twice would read as a tic.
 */
export function WordReveal({ text, as: Tag = 'h2', arrow = true, className = '', id }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { threshold: 0.35 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const words = text.split(' ');

  return (
    <Tag
      className={`word-reveal ${className}`.trim()}
      id={id}
      ref={ref}
      data-visible={visible ? 'true' : undefined}
    >
      <span className="sr-only">{text}</span>
      <span className="wr-line" aria-hidden="true">
        {words.map((word, index) => (
          <span className="wr-word" key={`${word}-${index}`}>
            <span className="wr-inner" style={{ '--d': index }}>
              {word}
            </span>
          </span>
        ))}
        {arrow ? (
          <span className="wr-word wr-arrow">
            {/* Drawn rather than the → glyph: sized in `em` it still tracks the
                heading's clamp() font size exactly, but the stroke weight and
                head proportions are ours to match the type, instead of
                whatever Inter ships. */}
            <span className="wr-inner" style={{ '--d': words.length }}>
              <svg viewBox="0 0 40 24" aria-hidden="true" focusable="false">
                <path
                  d="M2 12h33M25.5 2.5 35.5 12l-10 9.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </span>
        ) : null}
      </span>
    </Tag>
  );
}
