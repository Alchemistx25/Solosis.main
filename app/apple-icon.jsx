import { ImageResponse } from 'next/og';
import { outlines } from '@/lib/outlines';

export const size = {
  width: 180,
  height: 180,
};
export const contentType = 'image/png';

const PATH_DATA = outlines
  .map((path) => `M${path.map(([x, y]) => `${x} ${-y}`).join('L')}Z`)
  .join('');

export default function AppleIcon() {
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
        }}
      >
        <svg viewBox="-1.65 -1.65 3.3 3.3" width="136" height="136">
          <path d={PATH_DATA} fill="#eceef2" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
