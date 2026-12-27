import React from 'react';
import type { PlasmaSettings } from '../utils/themes';

interface PlasmaBackgroundProps {
  settings: PlasmaSettings;
}

/**
 * Full-viewport GPU-composited plasma gradient backdrop driven by CSS variables
 * (--plasma-c1..c4, --plasma-opacity, --plasma-duration).
 * Uses feathered multi-stop radial gradients instead of massive Gaussian blur filters
 * for smooth 60fps rendering across both hardware and software compositors.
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
      {/* Base harmonic wash */}
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{
          background:
            'radial-gradient(ellipse 95% 75% at 14% 8%, var(--plasma-c4) 0%, transparent 66%), radial-gradient(ellipse 85% 70% at 88% 92%, var(--plasma-c1) 0%, transparent 70%)',
        }}
      />

      {isPrism && (
        <div
          className="plasma-prism absolute left-1/2 top-1/2 h-[150vmax] w-[150vmax] rounded-full opacity-45 will-change-transform"
          style={{
            background:
              'conic-gradient(from 0deg, var(--plasma-c1), var(--plasma-c2), var(--plasma-c3), var(--plasma-c4), var(--plasma-c1))',
            maskImage: 'radial-gradient(circle at center, black 0%, rgba(0,0,0,0.45) 45%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(circle at center, black 0%, rgba(0,0,0,0.45) 45%, transparent 72%)',
          }}
        />
      )}

      {/* Lobe A — top-left silk plasma field */}
      <div
        className={`plasma-layer-a absolute -left-[22%] -top-[28%] will-change-transform ${
          isAurora ? 'h-[78vh] w-[105vw]' : 'h-[82vh] w-[76vw]'
        }`}
        style={{
          background: isAurora
            ? 'radial-gradient(ellipse 68% 48% at 45% 48%, var(--plasma-c1) 0%, color-mix(in srgb, var(--plasma-c2) 55%, transparent) 40%, transparent 74%)'
            : 'radial-gradient(circle at 46% 48%, var(--plasma-c1) 0%, color-mix(in srgb, var(--plasma-c1) 38%, transparent) 38%, transparent 70%)',
        }}
      />

      {/* Lobe B — top-right counter ribbon */}
      <div
        className={`plasma-layer-b absolute -right-[22%] -top-[8%] will-change-transform ${
          isAurora ? 'h-[74vh] w-[96vw]' : 'h-[78vh] w-[72vw]'
        }`}
        style={{
          background: isAurora
            ? 'radial-gradient(ellipse 65% 44% at 54% 46%, var(--plasma-c2) 0%, color-mix(in srgb, var(--plasma-c3) 50%, transparent) 42%, transparent 74%)'
            : 'radial-gradient(circle at 52% 46%, var(--plasma-c2) 0%, color-mix(in srgb, var(--plasma-c2) 36%, transparent) 38%, transparent 70%)',
        }}
      />

      {/* Lobe C — lower atmospheric crest */}
      <div
        className={`plasma-layer-c absolute -bottom-[28%] left-[4%] will-change-transform ${
          isAurora ? 'h-[76vh] w-[102vw]' : 'h-[76vh] w-[78vw]'
        }`}
        style={{
          background: isAurora
            ? 'radial-gradient(ellipse 68% 46% at 52% 54%, var(--plasma-c3) 0%, color-mix(in srgb, var(--plasma-c1) 46%, transparent) 42%, transparent 74%)'
            : 'radial-gradient(circle at 50% 54%, var(--plasma-c3) 0%, color-mix(in srgb, var(--plasma-c3) 34%, transparent) 40%, transparent 72%)',
        }}
      />

      {/* Lobe D — accent focal glow */}
      <div
        className="plasma-layer-d absolute -bottom-[10%] right-[2%] h-[64vh] w-[62vw] opacity-42 will-change-transform"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, var(--theme-accent) 0%, color-mix(in srgb, var(--theme-accent) 26%, transparent) 38%, transparent 70%)',
        }}
      />

      {/* Subtle anti-banding film grain */}
      <div
        className="absolute inset-0 opacity-[0.028] dark:opacity-[0.04]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
};
