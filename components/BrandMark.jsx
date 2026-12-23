import { useId } from 'react';
import { outlines } from '@/lib/outlines';

const PATH_DATA = outlines
  .map((path) => `M${path.map(([x, y]) => `${x} ${-y}`).join('L')}Z`)
  .join('');

export function BrandMark() {
  const gradientId = useId();
  return (
    <svg
      viewBox="-1.65 -1.65 3.3 3.3"
      width="27"
      height="27"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="-1.4"
          y1="-1.5"
          x2="1.35"
          y2="1.4"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#fbfcff" />
          <stop offset="0.35" stopColor="#a5aaba" />
          <stop offset="0.61" stopColor="#e1e4ed" />
          <stop offset="1" stopColor="#777d8b" />
        </linearGradient>
      </defs>
      <path d={PATH_DATA} fill={`url(#${gradientId})`} />
    </svg>
  );
}
