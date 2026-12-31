import React, { useCallback, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Play,
  Square,
  Star,
  X,
} from 'lucide-react';
import type { AssetItem, LocaleCode } from '../types';
import { formatBytes } from '../utils/searchParser';
import { AssetThumbnail } from './AssetThumbnail';

interface LightboxModalProps {
  assets: AssetItem[];
  activeAssetId: string;
  playingAssetId: string | null;
  locale: LocaleCode;
  onSelect: (id: string) => void;
  onClose: () => void;
  onOpenInspector: (id: string) => void;
  onTogglePlay: (id: string) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  assets,
  activeAssetId,
  playingAssetId,
  locale,
  onSelect,
  onClose,
  onOpenInspector,
  onTogglePlay,
}) => {
  const isFr = locale === 'fr';
  const index = assets.findIndex((a) => a.id === activeAssetId);
  const asset = index >= 0 ? assets[index] : assets[0];
  const wheelAccRef = useRef(0);
  const lastStepAtRef = useRef(0);
  const thumbRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const hasPrevNext = assets.length > 1;
  const goPrev = useCallback(() => {
    if (assets.length < 2) return;
    const base = index >= 0 ? index : 0;
    onSelect(assets[(base - 1 + assets.length) % assets.length].id);
  }, [assets, index, onSelect]);
  const goNext = useCallback(() => {
    if (assets.length < 2) return;
    const base = index >= 0 ? index : 0;
    onSelect(assets[(base + 1) % assets.length].id);
  }, [assets, index, onSelect]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, onClose]);

  useEffect(() => {
    if (!asset) return;
    const el = thumbRefs.current.get(asset.id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [asset]);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node || !hasPrevNext) return;
    const onWheel = (e: WheelEvent) => {
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (raw === 0) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastStepAtRef.current < 110) return;
      wheelAccRef.current += raw;
      if (Math.abs(wheelAccRef.current) >= 30) {
        if (wheelAccRef.current > 0) goNext();
        else goPrev();
        wheelAccRef.current = 0;
        lastStepAtRef.current = now;
      }
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [goNext, goPrev, hasPrevNext]);

  if (!asset) return null;

  const isPlayable = asset.kind === 'audio' || asset.kind === 'video';
  const isPlaying = playingAssetId === asset.id;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={isFr ? `Aperçu de ${asset.name}` : `Quick preview of ${asset.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-zinc-950/88 text-zinc-100 backdrop-blur-xl"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="truncate text-sm font-semibold">{asset.name}</h2>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
              {index + 1} / {assets.length}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400 tabular-nums">
            <span className="uppercase">{asset.ext}</span>
            <span aria-hidden="true">·</span>
            <span>{formatBytes(asset.sizeBytes)}</span>
            {asset.width && asset.height && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {asset.width}×{asset.height}
                </span>
              </>
            )}
            {asset.rating > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-zinc-200">
                  <Star className="h-3 w-3 fill-accent text-accent" />
                  {asset.rating}/5
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isPlayable && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onTogglePlay(asset.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
            >
              {isPlaying ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3" />}
              {isPlaying ? (isFr ? 'Arrêter' : 'Stop') : (isFr ? 'Lire' : 'Play')}
            </button>
          )}
          {(asset.sourceUrl || asset.mediaUrl || asset.previewUrl) && (
            <a
              href={asset.sourceUrl || asset.mediaUrl || asset.previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/15"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {isFr ? 'Ouvrir' : 'Open'}
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInspector(asset.id);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/15"
          >
            <Info className="h-3.5 w-3.5" />
            {isFr ? 'Inspecter' : 'Inspect'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFr ? 'Fermer l’aperçu' : 'Close quick preview'}
            className="rounded-md p-1.5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-6 sm:p-10">
        {hasPrevNext && (
          <button
            type="button"
            onClick={goPrev}
            aria-label={isFr ? 'Précédent' : 'Previous'}
            className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-white/15 bg-black/50 p-2.5 text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:left-6"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <div className="animate-sooty-modal flex max-h-full items-center justify-center overflow-hidden rounded-xl border border-white/10 shadow-2xl">
          {(asset.kind === 'image' || asset.kind === 'raw' || asset.kind === 'design') && asset.previewUrl ? (
            <img
              src={asset.previewUrl}
              alt={asset.name}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] w-auto max-w-[85vw] object-contain"
            />
          ) : (
            <div className="w-[min(86vw,42rem)] bg-[#F7F6F2] text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
              <AssetThumbnail asset={asset} aspectClass="aspect-[16/10]" />
            </div>
          )}
        </div>

        {hasPrevNext && (
          <button
            type="button"
            onClick={goNext}
            aria-label={isFr ? 'Suivant' : 'Next'}
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-white/15 bg-black/50 p-2.5 text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:right-6"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Bottom Gallery Filmstrip */}
      {hasPrevNext && (
        <div className="flex items-center justify-center gap-2 overflow-x-auto border-t border-white/10 px-4 py-3">
          {assets.map((item) => {
            const active = item.id === asset.id;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  if (node) thumbRefs.current.set(item.id, node);
                  else thumbRefs.current.delete(item.id);
                }}
                type="button"
                onClick={() => onSelect(item.id)}
                title={item.name}
                className={`h-12 w-16 shrink-0 overflow-hidden rounded-md border transition-all ${
                  active
                    ? 'scale-105 border-accent ring-2 ring-accent/50 opacity-100'
                    : 'border-white/10 opacity-55 hover:opacity-90'
                }`}
              >
                {item.previewUrl ? (
                  <img
                    src={item.previewUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-zinc-800 font-mono text-[9px] uppercase text-zinc-300">
                    {item.ext}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
