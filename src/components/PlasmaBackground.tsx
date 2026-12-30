import React from 'react';
import type { PlasmaSettings } from '../utils/themes';

interface PlasmaBackgroundProps {
  settings: PlasmaSettings;
}

/**
 * Full-viewport GPU-composited plasma gradient backdrop driven by CSS variables
 * (--plasma-c1..c4, --plasma-opacity, --plasma-duration).
 * Uses dense, overlapping multi-stop Oklab gradients so the backdrop feels rich
 * and velvety with zero banding across light and dark modes.
 */
export const PlasmaBackground: React.FC<PlasmaBackgroundProps> = ({ settings }) => {
  if (!settings.enabled || settings.intensity <= 0) {
    return null;
  }

  const isAurora = settings.style === 'aurora';
  const isPrism = settings.style === 'prism';

  return (
    <div
      data-testid="plasma-background"
      data-plasma-style={settings.style}
      data-plasma-paused={settings.paused ? 'true' : 'false'}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-500 ${
        settings.paused ? 'plasma-paused' : ''
      }`}
      style={{ opacity: 'var(--plasma-opacity)' }}
    >
      {/* Dense base harmonic wash */}
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{
          background:
            'linear-gradient(135deg in oklab, color-mix(in oklab, var(--plasma-c4) 78%, transparent) 0%, color-mix(in oklab, var(--plasma-c1) 48%, transparent) 38%, color-mix(in oklab, var(--plasma-c2) 56%, transparent) 70%, color-mix(in oklab, var(--plasma-c3) 74%, transparent) 100%), radial-gradient(ellipse 108% 90% at 12% 8%, var(--plasma-c4) 0%, color-mix(in oklab, var(--plasma-c4) 86%, transparent) 26%, color-mix(in oklab, var(--plasma-c4) 52%, transparent) 52%, color-mix(in oklab, var(--plasma-c4) 18%, transparent) 74%, transparent 90%), radial-gradient(ellipse 102% 88% at 88% 92%, var(--plasma-c1) 0%, color-mix(in oklab, var(--plasma-c1) 84%, transparent) 28%, color-mix(in oklab, var(--plasma-c1) 50%, transparent) 54%, color-mix(in oklab, var(--plasma-c1) 18%, transparent) 76%, transparent 92%)',
        }}
      />

      {isPrism && (
        <div
          className="plasma-prism absolute left-1/2 top-1/2 h-[156vmax] w-[156vmax] rounded-full opacity-65 will-change-transform"
          style={{
            background:
              'conic-gradient(from 0deg in oklab, var(--plasma-c1), var(--plasma-c2), var(--plasma-c3), var(--plasma-c4), var(--plasma-c1))',
            maskImage:
              'radial-gradient(circle at center, black 0%, rgba(0,0,0,0.88) 26%, rgba(0,0,0,0.58) 52%, rgba(0,0,0,0.22) 70%, transparent 84%)',
            WebkitMaskImage:
              'radial-gradient(circle at center, black 0%, rgba(0,0,0,0.88) 26%, rgba(0,0,0,0.58) 52%, rgba(0,0,0,0.22) 70%, transparent 84%)',
          }}
        />
      )}

      {/* Lobe A — top-left silk plasma field */}
      <div
        className={`plasma-layer-a absolute -left-[20%] -top-[26%] will-change-transform ${
          isAurora ? 'h-[86vh] w-[112vw]' : 'h-[90vh] w-[86vw]'
        }`}
        style={{
          background: isAurora
            ? 'radial-gradient(ellipse 80% 62% at 45% 48%, var(--plasma-c1) 0%, color-mix(in oklab, var(--plasma-c1) 88%, var(--plasma-c2)) 24%, color-mix(in oklab, var(--plasma-c2) 72%, transparent) 48%, color-mix(in oklab, var(--plasma-c2) 32%, transparent) 70%, transparent 88%)'
            : 'radial-gradient(circle at 46% 48%, var(--plasma-c1) 0%, color-mix(in oklab, var(--plasma-c1) 84%, transparent) 26%, color-mix(in oklab, var(--plasma-c1) 52%, transparent) 50%, color-mix(in oklab, var(--plasma-c1) 20%, transparent) 72%, transparent 88%)',
        }}
      />

      {/* Lobe B — top-right counter ribbon */}
      <div
        className={`plasma-layer-b absolute -right-[20%] -top-[6%] will-change-transform ${
          isAurora ? 'h-[84vh] w-[106vw]' : 'h-[88vh] w-[82vw]'
        }`}
        style={{
          background: isAurora
            ? 'radial-gradient(ellipse 78% 58% at 54% 46%, var(--plasma-c2) 0%, color-mix(in oklab, var(--plasma-c2) 86%, var(--plasma-c3)) 26%, color-mix(in oklab, var(--plasma-c3) 68%, transparent) 50%, color-mix(in oklab, var(--plasma-c3) 28%, transparent) 72%, transparent 88%)'
            : 'radial-gradient(circle at 52% 46%, var(--plasma-c2) 0%, color-mix(in oklab, var(--plasma-c2) 82%, transparent) 26%, color-mix(in oklab, var(--plasma-c2) 50%, transparent) 50%, color-mix(in oklab, var(--plasma-c2) 18%, transparent) 72%, transparent 88%)',
        }}
      />

      {/* Lobe C — lower atmospheric crest */}
      <div
        className={`plasma-layer-c absolute -bottom-[24%] left-[2%] will-change-transform ${
          isAurora ? 'h-[86vh] w-[110vw]' : 'h-[86vh] w-[88vw]'
        }`}
        style={{
          background: isAurora
            ? 'radial-gradient(ellipse 80% 60% at 52% 54%, var(--plasma-c3) 0%, color-mix(in oklab, var(--plasma-c3) 86%, var(--plasma-c1)) 26%, color-mix(in oklab, var(--plasma-c1) 66%, transparent) 50%, color-mix(in oklab, var(--plasma-c1) 26%, transparent) 72%, transparent 88%)'
            : 'radial-gradient(circle at 50% 54%, var(--plasma-c3) 0%, color-mix(in oklab, var(--plasma-c3) 80%, transparent) 28%, color-mix(in oklab, var(--plasma-c3) 48%, transparent) 52%, color-mix(in oklab, var(--plasma-c3) 18%, transparent) 72%, transparent 88%)',
        }}
      />

      {/* Lobe D — rich mid-right accent focal glow */}
      <div
        className="plasma-layer-d absolute -bottom-[8%] right-[0%] h-[74vh] w-[72vw] opacity-68 will-change-transform"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, var(--theme-accent) 0%, color-mix(in oklab, var(--theme-accent) 78%, transparent) 24%, color-mix(in oklab, var(--theme-accent) 42%, transparent) 48%, color-mix(in oklab, var(--theme-accent) 14%, transparent) 70%, transparent 84%)',
        }}
      />

      {/* Lobe E — deep central chromatic core for lush density */}
      <div
        className="absolute left-[18%] top-[22%] h-[62vh] w-[64vw] opacity-55"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 50%, color-mix(in oklab, var(--plasma-c2) 82%, var(--plasma-c4)) 0%, color-mix(in oklab, var(--plasma-c3) 50%, transparent) 38%, color-mix(in oklab, var(--plasma-c1) 20%, transparent) 66%, transparent 84%)',
        }}
      />

      {/* Subtle anti-banding film grain */}
      <div
        className="absolute inset-0 opacity-[0.032] dark:opacity-[0.048]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
};
