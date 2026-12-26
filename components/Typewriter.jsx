'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Types `text` out character by character the first time it scrolls into view.
 *
 * The full string is always present twice: once visually hidden for assistive
 * tech and search engines, and once as an invisible sizer that reserves the
 * final box so the surrounding layout never reflows mid-type.
 */
export function Typewriter({ text, as: Tag = 'h2', speed = 118, className = '', id }) {
  const ref = useRef(null);
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) {
      setTyped(text);
      setDone(true);
      return;
    }

    let timer;
    let index = 0;
    let started = false;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started) return;
        started = true;
        observer.disconnect();

        const step = () => {
          index += 1;
          setTyped(text.slice(0, index));
          if (index < text.length) {
            timer = setTimeout(step, speed);
          } else {
            setDone(true);
          }
        };
        // A short beat after the section settles reads better than starting
        // the instant the heading clips the viewport edge.
        timer = setTimeout(step, 420);
      },
      { threshold: 0.4 },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [text, speed]);

  return (
    <Tag className={`typewriter ${className}`.trim()} id={id} ref={ref} data-done={done ? 'true' : undefined}>
      <span className="sr-only">{text}</span>
      <span className="tw-sizer" aria-hidden="true">
        {text}
      </span>
      <span className="tw-live" aria-hidden="true">
        {typed}
        <span className="tw-cursor" />
      </span>
    </Tag>
  );
}
