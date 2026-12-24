import { ImageResponse } from 'next/og';
import { outlines } from '@/lib/outlines';
import { CONTACT_EMAIL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site';

export const alt = `${SITE_NAME} — Software that feels simple.`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

const PATH_DATA = outlines
  .map((path) => `M${path.map(([x, y]) => `${x} ${-y}`).join('L')}Z`)
  .join('');

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 76px',
          background: 'radial-gradient(circle at 82% 48%, #2c2c2c 0%, #141414 48%, #0d0d0d 100%)',
          color: '#f5f5f5',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <svg viewBox="-1.65 -1.65 3.3 3.3" width="44" height="44">
            <path d={PATH_DATA} fill="#e5e7ec" />
          </svg>
          <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em' }}>
            {SITE_NAME}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 820 }}>
          <span
            style={{
              fontSize: 20,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: '#a8a8a8',
              marginBottom: 20,
            }}
          >
            Independent software studio
          </span>
          <span
            style={{
              fontSize: 88,
              fontWeight: 700,
              lineHeight: 0.96,
              letterSpacing: '-0.055em',
              marginBottom: 24,
            }}
          >
            Software that feels simple.
          </span>
          <span style={{ fontSize: 28, color: '#c4c4c4', lineHeight: 1.35 }}>
            {SITE_DESCRIPTION}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255,255,255,0.14)',
            paddingTop: 24,
            fontSize: 22,
            color: '#a8a8a8',
          }}
        >
          <span>{new URL(SITE_URL).host}</span>
          <span>{CONTACT_EMAIL}</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
