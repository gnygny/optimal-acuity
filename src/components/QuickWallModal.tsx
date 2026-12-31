import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Search, Sparkles, X } from 'lucide-react';
import type { AssetItem, LocaleCode } from '../types';
import { formatBytes, matchesAssetQuery, searchByDescription } from '../utils/searchParser';
import { AssetThumbnail } from './AssetThumbnail';

interface QuickWallModalProps {
  assets: AssetItem[];
  folderNames: Record<string, string>;
  locale: LocaleCode;
  onPickAsset: (assetId: string) => void;
  onClose: () => void;
}

const MIN_WIDTH = 420;
const MIN_HEIGHT = 300;

export const QuickWallModal: React.FC<QuickWallModalProps> = ({
  assets,
  folderNames,
  locale,
  onPickAsset,
  onClose,
}) => {
  const isFr = locale === 'fr';
  const [query, setQuery] = useState('');
  const [aiMode, setAiMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number }>(() => ({
    w: Math.min(Math.max(window.innerWidth * 0.78, MIN_WIDTH), 920),
    h: Math.min(Math.max(window.innerHeight * 0.76, MIN_HEIGHT), 620),
  }));
  const [scrollPct, setScrollPct] = useState(0);
  const [canScroll, setCanScroll] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; startW: number; startH: number } | null>(
    null
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const results = useMemo(() => {
    const active = assets.filter((a) => !a.trashed);
    if (!query.trim()) return active;
    if (aiMode) return searchByDescription(active, query);
    return active.filter((a) => matchesAssetQuery(a, query, folderNames));
  }, [assets, folderNames, query, aiMode]);

  const syncScrollMetrics = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setCanScroll(max > 1);
    setScrollPct(max > 1 ? Math.round((el.scrollTop / max) * 100) : 0);
  }, []);

  useEffect(() => {
    syncScrollMetrics();
  }, [results, size, isFullscreen, syncScrollMetrics]);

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

  const handleSliderChange = (pct: number) => {
    setScrollPct(pct);
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0) {
      el.scrollTop = (pct / 100) * max;
    }
  };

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
      data-testid="quick-wall-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md"
    >
      <div
        style={windowStyle}
        className={`relative flex flex-col overflow-hidden bg-white shadow-2xl dark:bg-zinc-950 ${
          isFullscreen
            ? 'rounded-none border-0'
            : 'rounded-2xl border border-[#E4E0D7] dark:border-[#262930]'
        }`}
      >
        <div
          onDoubleClick={() => setIsFullscreen((v) => !v)}
          className="flex shrink-0 items-center gap-2 border-b border-[#E4E0D7] px-4 py-3 dark:border-[#262930]"
        >
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              aiMode
                ? isFr
                  ? 'Décrire l’image recherchée…'
                  : 'Describe the image you want…'
                : isFr
                ? 'Mur rapide — tapez un nom, tag, ou filtre (rating:>=4)…'
                : 'Quick wall — type a name, tag, or filter (rating:>=4)…'
            }
            className="min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
          />
          <button
            type="button"
            onClick={() => setAiMode((v) => !v)}
            title={isFr ? 'Recherche par description' : 'AI Describe mode'}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              aiMode
                ? 'bg-accent text-accent-fg'
                : 'border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            AI
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            title={
              isFullscreen
                ? isFr
                  ? 'Quitter le plein écran'
                  : 'Exit fullscreen'
                : isFr
                ? 'Plein écran'
                : 'Fullscreen'
            }
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          <kbd className="hidden rounded border border-zinc-300 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline dark:border-zinc-700">
            Esc
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFr ? 'Fermer' : 'Close'}
            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          ref={scrollRef}
          onScroll={syncScrollMetrics}
          className="min-h-0 flex-1 overflow-y-auto p-4"
        >
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              {isFr ? 'Aucun fichier correspondant.' : 'No matching items found.'}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3">
              {results.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onPickAsset(asset.id);
                    onClose();
                  }}
                  className="group overflow-hidden rounded-xl border border-[#E4E0D7] bg-zinc-50 text-left transition-colors hover:border-accent dark:border-[#262930] dark:bg-zinc-900"
                >
                  <div className="h-28 w-full overflow-hidden">
                    <AssetThumbnail asset={asset} isPlaying={false} />
                  </div>
                  <div className="p-2">
                    <div className="truncate text-[11px] font-medium text-zinc-800 group-hover:text-accent dark:text-zinc-200">
                      {asset.name}
                    </div>
                    <div className="font-mono text-[10px] text-zinc-400">
                      {asset.ext.toUpperCase()} · {formatBytes(asset.sizeBytes)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer Scroll Slider Bar */}
        <div className="flex shrink-0 items-center gap-3 border-t border-[#E4E0D7] px-4 py-2 text-[11px] text-zinc-500 dark:border-[#262930] dark:text-zinc-400">
          <span className="shrink-0 font-mono tabular-nums">
            {results.length} {isFr ? 'élément(s)' : 'item(s)'}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={scrollPct}
            disabled={!canScroll}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            aria-label={isFr ? 'Curseur de défilement' : 'Scroll slider'}
            className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-zinc-200 accent-[var(--color-accent)] disabled:cursor-default disabled:opacity-40 dark:bg-zinc-800"
          />
          <span className="w-9 shrink-0 text-right font-mono tabular-nums">{scrollPct}%</span>
        </div>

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
            className="absolute bottom-0 right-0 z-20 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
          >
            <span className="h-2.5 w-2.5 border-b-2 border-r-2 border-current" />
          </div>
        )}
      </div>
    </div>
  );
};
