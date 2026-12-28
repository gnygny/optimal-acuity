import React, { useMemo, useState } from 'react';
import type { AssetItem } from '../types';
import { buildCardSpectrumData } from '../utils/audioSpectrum';
import { formatBitrate, parseAudioChannels, parseSampleRate } from '../utils/mediaMetadata';
import { formatMediaTime } from '../utils/mediaTime';

interface AssetThumbnailProps {
  asset: AssetItem;
  aspectClass?: string;
  isPlaying?: boolean;
}

const AudioCardThumbnail: React.FC<{
  asset: AssetItem;
  aspectClass: string;
  isPlaying: boolean;
}> = ({ asset, aspectClass, isPlaying }) => {
  const spectrum = useMemo(
    () => buildCardSpectrumData(`${asset.id}:${asset.name}`, 52, 312, 108),
    [asset.id, asset.name]
  );

  const gradId = `spec-bar-${asset.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const areaGradId = `spec-area-${asset.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const durationLabel = formatMediaTime(asset.durationSec ?? 29);
  const sampleRate = parseSampleRate(asset);
  const bitrate = formatBitrate(asset.sizeBytes, asset.durationSec);
  const channels = parseAudioChannels(asset, true);
  const shortChannels = channels
    ? /st[eé]r[eé]o/i.test(channels)
      ? 'Stéréo'
      : /5\.1/i.test(channels)
        ? '5.1'
        : /mono/i.test(channels)
          ? 'Mono'
          : channels
    : null;

  const stepX = spectrum.viewWidth / spectrum.bars.length;
  const barW = Math.max(2.2, stepX * 0.56);
  const maxBarH = spectrum.baselineY - 12;

  return (
    <div
      data-testid="audio-card-deck"
      className={`relative flex w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0E1318] via-[#11171C] to-[#0A0E12] px-3.5 pt-3 pb-2.5 text-zinc-100 ${aspectClass}`}
    >
      {/* Subtle theme-accent ambient glow behind the analyzer */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          isPlaying ? 'opacity-100' : 'opacity-65 group-hover:opacity-90'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 85% 60% at 38% 58%, rgba(var(--theme-accent-rgb), 0.28), transparent 72%)',
        }}
      />

      {/* Top technical header */}
      <div className="relative z-10 flex items-center justify-between gap-2 pr-16 font-mono text-[10px] tabular-nums">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 font-semibold tracking-wider text-zinc-100 uppercase">
            {isPlaying && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full animate-pulse"
                style={{ backgroundColor: 'var(--theme-accent-hover)' }}
              />
            )}
            {asset.ext}
          </span>
          <span className="text-zinc-300">{durationLabel}</span>
          {sampleRate && (
            <>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="truncate text-zinc-400">{sampleRate}</span>
            </>
          )}
        </div>
      </div>

      {/* High-resolution SVG Dual-Layer Spectrum Analyzer */}
      <div className="relative z-10 my-0.5 flex min-h-0 flex-1 items-center">
        <svg
          viewBox={`0 0 ${spectrum.viewWidth} ${spectrum.viewHeight}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="h-full max-h-[5.75rem] w-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="var(--theme-accent)" stopOpacity="0.65" />
              <stop offset="58%" stopColor="var(--theme-accent-hover)" stopOpacity="0.95" />
              <stop offset="100%" stopColor="var(--plasma-c2)" stopOpacity="1" />
            </linearGradient>
            <linearGradient id={areaGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--theme-accent-hover)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--theme-accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Subtle studio dB reference hairlines */}
          {[0.25, 0.55, 0.85].map((ratio) => {
            const y = spectrum.baselineY - ratio * maxBarH;
            return (
              <line
                key={ratio}
                x1={0}
                y1={y}
                x2={spectrum.viewWidth}
                y2={y}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="0.8"
                strokeDasharray="2 3"
              />
            );
          })}

          {/* Smooth harmonic area contour */}
          <path d={spectrum.areaPath} fill={`url(#${areaGradId})`} />

          {/* Baseline */}
          <line
            x1={0}
            y1={spectrum.baselineY}
            x2={spectrum.viewWidth}
            y2={spectrum.baselineY}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="0.9"
          />

          {/* 52 frequency bars + mirrored reflection shimmer + floating peak-hold ticks */}
          {spectrum.bars.map((amp, i) => {
            const x = i * stepX + (stepX - barW) / 2;
            const h = Math.max(3, amp * maxBarH);
            const y = spectrum.baselineY - h;
            const mirrorH = Math.max(2, h * 0.28);
            const peakY = spectrum.baselineY - spectrum.peakHolds[i] * maxBarH;
            const emphasized = isPlaying || i < 20;

            return (
              <g
                key={i}
                className={isPlaying ? 'animate-sooty-wave' : undefined}
                style={
                  isPlaying
                    ? {
                        transformOrigin: `${x + barW / 2}px ${spectrum.baselineY}px`,
                        animationDelay: `${(i % 9) * 120}ms`,
                      }
                    : undefined
                }
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={barW / 2}
                  fill={`url(#${gradId})`}
                  opacity={emphasized ? 0.96 : 0.42}
                />
                <rect
                  x={x}
                  y={spectrum.baselineY + 1.5}
                  width={barW}
                  height={mirrorH}
                  rx={barW / 2}
                  fill="var(--theme-accent-hover)"
                  opacity={emphasized ? 0.26 : 0.11}
                />
                <rect
                  x={x}
                  y={peakY}
                  width={barW}
                  height={1.4}
                  rx={0.7}
                  fill={emphasized ? '#F4F4F5' : 'rgba(228,228,231,0.45)'}
                />
              </g>
            );
          })}

          {/* Crisp harmonic crest line */}
          <path
            d={spectrum.curvePath}
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Bottom technical telemetry strip — NO dominant palette */}
      <div className="relative z-10 shrink-0 space-y-1">
        <div
          aria-hidden="true"
          className="flex justify-between font-mono text-[8.5px] leading-none tracking-wide text-zinc-500"
        >
          <span>60Hz</span>
          <span>250Hz</span>
          <span>1kHz</span>
          <span>4kHz</span>
          <span>16kHz</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 border-t border-white/10 pt-1.5 font-mono text-[10px] leading-tight tabular-nums text-zinc-300">
          <span>{asset.bpm ? `${asset.bpm} BPM` : 'Audio'}</span>
          {asset.musicalKey && (
            <>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="truncate">{asset.musicalKey}</span>
            </>
          )}
          {shortChannels && (
            <>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>{shortChannels}</span>
            </>
          )}
          {bitrate && (
            <>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="text-zinc-400">{bitrate}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const AssetThumbnail: React.FC<AssetThumbnailProps> = ({
  asset,
  aspectClass = 'aspect-[4/3]',
  isPlaying = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (
    (asset.kind === 'image' || asset.kind === 'raw' || asset.kind === 'design' || asset.kind === 'video') &&
    asset.previewUrl &&
    !imgFailed
  ) {
    return (
      <div className={`relative w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 ${aspectClass}`}>
        <img
          src={asset.previewUrl}
          alt={asset.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.035]"
        />
        {asset.kind === 'video' && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pb-2.5 pt-6 text-white">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span>0:00 / 0:{String(asset.durationSec ?? 42).padStart(2, '0')}</span>
              <span>4K</span>
            </div>
            <div className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-sm bg-white/25">
              <div className="w-2/5 bg-white" />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (asset.kind === 'audio') {
    return <AudioCardThumbnail asset={asset} aspectClass={aspectClass} isPlaying={isPlaying} />;
  }

  if (asset.kind === 'model3d') {
    return (
      <div
        className={`relative flex w-full flex-col justify-between bg-zinc-900 p-4 text-zinc-200 dark:bg-zinc-950 ${aspectClass}`}
      >
        <div className="text-[11px] font-mono tabular-nums text-zinc-400">
          {(asset.facesCount ?? 2081664).toLocaleString('fr-FR')} faces
        </div>
        <svg
          viewBox="0 0 120 84"
          className="mx-auto h-24 w-32 text-zinc-300"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="60,8 92,26 92,58 60,76 28,58 28,26"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <polyline points="28,26 60,44 92,26" stroke="currentColor" strokeWidth="1" opacity="0.7" />
          <line x1="60" y1="44" x2="60" y2="76" stroke="currentColor" strokeWidth="1" opacity="0.7" />
          <polygon
            points="60,16 80,29 80,53 60,66 40,53 40,29"
            stroke="var(--theme-accent)"
            strokeWidth="0.9"
            strokeDasharray="3 2"
          />
        </svg>
        <div className="text-[11px] font-mono text-zinc-400">GLB · PBR / Clay / Normals</div>
      </div>
    );
  }

  if (asset.kind === 'font') {
    return (
      <div
        className={`relative flex w-full flex-col justify-between bg-white/75 p-4 text-zinc-900 dark:bg-zinc-900/65 dark:text-zinc-100 ${aspectClass}`}
      >
        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          <span>WOFF2</span>
          <span>200–800</span>
        </div>
        <div className="text-center font-semibold tracking-tight text-5xl" style={{ fontFamily: 'var(--font-display)' }}>
          Aa
        </div>
        <div className="flex justify-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span>A</span>
          <span>g</span>
          <span>Q</span>
          <span>8</span>
          <span>&amp;</span>
          <span>?</span>
          <span>r</span>
        </div>
      </div>
    );
  }

  if (asset.kind === 'spreadsheet') {
    const rows = asset.csvRows ?? [];
    return (
      <div
        className={`relative flex w-full flex-col justify-between overflow-hidden bg-white/75 p-3 text-[10px] font-mono tabular-nums text-zinc-700 dark:bg-zinc-900/65 dark:text-zinc-300 ${aspectClass}`}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 pb-1.5 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          <span>D406</span>
          <span>=SUM(D2:D405)</span>
        </div>
        <div className="mt-1.5 space-y-1 overflow-hidden">
          {rows.slice(1, 6).map((row, idx) => (
            <div
              key={idx}
              className="grid grid-cols-3 gap-2 border-b border-zinc-100 pb-1 dark:border-zinc-800/70"
            >
              <span className="truncate">{row[0]}</span>
              <span className="truncate text-zinc-500 dark:text-zinc-400">{row[1]}</span>
              <span className="text-right">{row[2]}</span>
            </div>
          ))}
        </div>
        <div className="pt-1 text-[10px] text-zinc-400">CSV · 128k rows</div>
      </div>
    );
  }

  if (asset.kind === 'pdf') {
    return (
      <div
        className={`relative flex w-full flex-col justify-between bg-[#F7F6F2]/80 p-4 text-zinc-800 dark:bg-zinc-900/65 dark:text-zinc-200 ${aspectClass}`}
      >
        <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">PDF · 3 / 7</div>
        <div className="space-y-1.5 text-[11px] leading-relaxed">
          <div className="font-semibold text-xs">Line Study</div>
          <p className="line-clamp-3 text-zinc-600 dark:text-zinc-400">
            Notes on{' '}
            <mark className="rounded-sm bg-accent/15 px-0.5 text-zinc-900 dark:bg-accent/25 dark:text-zinc-100">
              contour
            </mark>{' '}
            drawing: follow the edge slowly, let the line describe the form.
          </p>
        </div>
        <div className="text-[10px] font-mono text-zinc-400">Full-text indexed</div>
      </div>
    );
  }

  if (asset.kind === 'markdown') {
    return (
      <div
        className={`relative flex w-full flex-col justify-between bg-white/75 p-4 text-zinc-800 dark:bg-zinc-900/65 dark:text-zinc-200 ${aspectClass}`}
      >
        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          <span>MD</span>
          <span>{asset.markdownVersions?.length ?? 1} versions</span>
        </div>
        <div className="space-y-1 text-xs leading-snug">
          <div className="font-semibold"># idées</div>
          <div className="text-zinc-600 dark:text-zinc-400">- La sieste de Charbon</div>
          <div className="text-zinc-600 dark:text-zinc-400">- L’enseigne du bouquiniste</div>
          <div className="text-zinc-600 dark:text-zinc-400">- La mer en hiver</div>
        </div>
        <div className="text-[10px] font-mono text-zinc-400">Press E to edit</div>
      </div>
    );
  }

  if (asset.kind === 'ebook') {
    return (
      <div
        className={`relative flex w-full flex-col justify-between bg-[#F4F1EA]/82 p-4 text-zinc-900 dark:bg-[#181A1F]/72 dark:text-zinc-100 ${aspectClass}`}
      >
        <div className="flex justify-between text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
          <span>{asset.ebookChapter?.bookTitle ?? 'EPUB'}</span>
          <span>26%</span>
        </div>
        <div className="space-y-1 font-serif">
          <div className="text-sm font-semibold">{asset.ebookChapter?.chapter ?? 'Chapter 1'}</div>
          <p className="line-clamp-3 text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
            {asset.ebookChapter?.paragraphs[0]}
          </p>
        </div>
        <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">EPUB · Serif / Sans</div>
      </div>
    );
  }

  if (asset.kind === 'web') {
    return (
      <div
        className={`relative flex w-full flex-col justify-between bg-zinc-50/75 p-4 text-zinc-900 dark:bg-zinc-900/65 dark:text-zinc-100 ${aspectClass}`}
      >
        <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          {asset.webMeta?.domain ?? 'web'}
        </div>
        <div className="space-y-1">
          <div className="font-semibold text-sm leading-tight">
            {asset.webMeta?.title ?? asset.name}
          </div>
          <p className="line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">
            {asset.webMeta?.excerpt}
          </p>
        </div>
        <div className="text-[10px] font-mono text-zinc-400">Source URL preserved</div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center bg-zinc-100/75 p-4 text-zinc-500 dark:bg-zinc-900/65 dark:text-zinc-400 ${aspectClass}`}
    >
      <span className="font-mono text-sm uppercase">{asset.ext}</span>
      <span className="mt-1 max-w-full truncate text-xs">{asset.name}</span>
    </div>
  );
};
