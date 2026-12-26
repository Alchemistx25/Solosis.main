import { ImageResponse } from 'next/og';
import { outlines } from '@/lib/outlines';

export const size = {
  width: 192,
  height: 192,
};
export const contentType = 'image/png';

const PATH_DATA = outlines
  .map((path) => `M${path.map(([x, y]) => `${x} ${-y}`).join('L')}Z`)
  .join('');

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#101010',
          borderRadius: 38,
        }}
      >
        <svg viewBox="-1.65 -1.65 3.3 3.3" width="152" height="152">
          <path d={PATH_DATA} fill="#eceef2" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
