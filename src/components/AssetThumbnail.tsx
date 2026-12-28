import React, { useState } from 'react';
import type { AssetItem } from '../types';

interface AssetThumbnailProps {
  asset: AssetItem;
  aspectClass?: string;
}

const WAVEFORM_BARS = [
  18, 34, 52, 74, 42, 61, 88, 65, 39, 54, 79, 92, 68, 46, 32, 58, 84, 71, 49, 29, 63, 76, 44, 24,
  38, 69, 82, 53, 31, 47,
];

export const AssetThumbnail: React.FC<AssetThumbnailProps> = ({ asset, aspectClass = 'aspect-[4/3]' }) => {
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
    return (
      <div
        className={`relative flex w-full flex-col justify-between bg-zinc-100/75 p-4 dark:bg-zinc-900/65 ${aspectClass}`}
      >
        <div className="flex items-center gap-2 pr-10 text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
          <span>{asset.ext.toUpperCase()}</span>
          <span aria-hidden="true">·</span>
          <span>0:{String(asset.durationSec ?? 29).padStart(2, '0')}</span>
        </div>
        <div className="flex h-16 items-center justify-between gap-[3px]" aria-hidden="true">
          {WAVEFORM_BARS.map((h, i) => (
            <span
              key={i}
              style={{
                height: `${h}%`,
                animationDelay: `${(i % 8) * 180}ms`,
              }}
              className={`w-1 rounded-full animate-sooty-wave ${
                i < 13 ? 'bg-accent' : 'bg-stone-300 dark:bg-zinc-700'
              }`}
            />
          ))}
        </div>
        <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
          {asset.bpm ? `${asset.bpm} BPM` : 'Audio'} {asset.musicalKey ? `· ${asset.musicalKey}` : ''}
        </div>
      </div>
    );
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
