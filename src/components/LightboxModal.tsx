import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Maximize2,
  Minimize2,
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

const MIN_WIDTH = 480;
const MIN_HEIGHT = 360;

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
  const dragRef = useRef<{ startX: number; startY: number; startW: number; startH: number } | null>(
    null
  );

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number }>(() => ({
    w: Math.min(Math.max(window.innerWidth * 0.86, MIN_WIDTH), 1120),
    h: Math.min(Math.max(window.innerHeight * 0.84, MIN_HEIGHT), 780),
  }));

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
      if (e.key.toLowerCase() === 'f') setIsFullscreen((v) => !v);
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

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const nextW = Math.min(
        Math.max(d.startW + (e.clientX - d.startX) * 2, MIN_WIDTH),
        window.innerWidth
      );
      const nextH = Math.min(
        Math.max(d.startH + (e.clientY - d.startY) * 2, MIN_HEIGHT),
        window.innerHeight
      );
      setIsFullscreen(nextW >= window.innerWidth - 4 && nextH >= window.innerHeight - 4);
      setSize({ w: nextW, h: nextH });
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!asset) return null;

  const isPlayable = asset.kind === 'audio' || asset.kind === 'video';
  const isPlaying = playingAssetId === asset.id;

  const windowStyle: React.CSSProperties = isFullscreen
    ? { width: '100vw', height: '100vh' }
    : {
        width: `${Math.min(size.w, window.innerWidth - 16)}px`,
        height: `${Math.min(size.h, window.innerHeight - 16)}px`,
      };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isFr ? `Aperçu de ${asset.name}` : `Quick preview of ${asset.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        style={windowStyle}
        className={`relative flex flex-col overflow-hidden bg-zinc-950/92 text-zinc-100 shadow-2xl backdrop-blur-xl ${
          isFullscreen ? 'rounded-none border-0' : 'rounded-2xl border border-white/15'
        }`}
      >
        {/* Top Bar */}
        <div
          onDoubleClick={() => setIsFullscreen((v) => !v)}
          className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5"
        >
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
                {isPlaying ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                {isPlaying ? (isFr ? 'Arrêter' : 'Stop') : isFr ? 'Lire' : 'Play'}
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
              onClick={() => setIsFullscreen((v) => !v)}
              title={
                isFullscreen
                  ? isFr
                    ? 'Quitter le plein écran (F)'
                    : 'Exit fullscreen (F)'
                  : isFr
                  ? 'Plein écran (F)'
                  : 'Fullscreen (F)'
              }
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="rounded-md p-1.5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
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
        <div className="relative flex min-h-0 flex-1 items-center justify-center p-5 sm:p-8">
          {hasPrevNext && (
            <button
              type="button"
              onClick={goPrev}
              aria-label={isFr ? 'Précédent' : 'Previous'}
              className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-white/15 bg-black/50 p-2.5 text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:left-5"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <div className="animate-sooty-modal flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 shadow-2xl">
            {(asset.kind === 'image' || asset.kind === 'raw' || asset.kind === 'design') &&
            asset.previewUrl ? (
              <img
                src={asset.previewUrl}
                alt={asset.name}
                referrerPolicy="no-referrer"
                className={`w-auto object-contain ${
                  isFullscreen ? 'max-h-[78vh] max-w-[92vw]' : 'max-h-[60vh] max-w-[78vw]'
                }`}
              />
            ) : (
              <div className="w-[min(78vw,42rem)] bg-[#F7F6F2] text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                <AssetThumbnail asset={asset} aspectClass="aspect-[16/10]" />
              </div>
            )}
          </div>

          {hasPrevNext && (
            <button
              type="button"
              onClick={goNext}
              aria-label={isFr ? 'Suivant' : 'Next'}
              className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-white/15 bg-black/50 p-2.5 text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:right-5"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Bottom Gallery Filmstrip */}
        {hasPrevNext && (
          <div className="flex shrink-0 items-center justify-center gap-2 overflow-x-auto border-t border-white/10 px-4 py-3">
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
                      ? 'scale-105 border-accent opacity-100 ring-2 ring-accent/50'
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

        {/* Bottom-right resize grip */}
        {!isFullscreen && (
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                startW: size.w,
                startH: size.h,
              };
            }}
            title={isFr ? 'Redimensionner' : 'Resize window'}
            className="absolute bottom-0 right-0 z-20 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 text-zinc-400 hover:text-white"
          >
            <span className="h-2.5 w-2.5 border-b-2 border-r-2 border-current" />
          </div>
        )}
      </div>
    </div>
  );
};
