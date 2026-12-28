import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  Eye,
  Grid,
  LayoutGrid,
  LayoutList,
  LayoutPanelLeft,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CardAspectMode,
  LibraryDisplayPrefs,
  LocaleCode,
  TileSize,
  ViewLayout,
} from '../types';

interface LibraryDisplayBarProps {
  layout: ViewLayout;
  displayPrefs: LibraryDisplayPrefs;
  locale: LocaleCode;
  onChangeLayout: (layout: ViewLayout) => void;
  onUpdateDisplayPrefs: (patch: Partial<LibraryDisplayPrefs>) => void;
}

const LAYOUT_OPTIONS: {
  id: ViewLayout;
  fr: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'masonry', fr: 'Mosaïque', en: 'Masonry', icon: LayoutPanelLeft },
  { id: 'grid', fr: 'Grille', en: 'Grid', icon: Grid },
  { id: 'contact', fr: 'Planche', en: 'Contact sheet', icon: LayoutGrid },
  { id: 'timeline', fr: 'Chronologie', en: 'Timeline', icon: CalendarClock },
  { id: 'table', fr: 'Liste', en: 'Table', icon: LayoutList },
];

const TILE_SIZES: { id: TileSize; fr: string; en: string }[] = [
  { id: 'compact', fr: 'S', en: 'S' },
  { id: 'normal', fr: 'M', en: 'M' },
  { id: 'large', fr: 'L', en: 'L' },
];

const ASPECTS: { id: CardAspectMode; fr: string; en: string }[] = [
  { id: 'auto', fr: 'Auto', en: 'Auto' },
  { id: '4/3', fr: '4:3', en: '4:3' },
  { id: '1/1', fr: '1:1', en: '1:1' },
  { id: '16/10', fr: '16:10', en: '16:10' },
];

export const LibraryDisplayBar: React.FC<LibraryDisplayBarProps> = ({
  layout,
  displayPrefs,
  locale,
  onChangeLayout,
  onUpdateDisplayPrefs,
}) => {
  const isFr = locale === 'fr';
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isShowcaseMode = !displayPrefs.showCaptions && !displayPrefs.showMeta && !displayPrefs.showTags;

  return (
    <div className="relative flex flex-wrap items-center gap-2" ref={popoverRef}>
      {/* 5-mode layout switcher */}
      <div
        role="group"
        aria-label={isFr ? 'Mode de visualisation' : 'Library layout'}
        className="app-surface-bg inline-flex rounded-md border border-[#E4E0D7]/90 p-0.5 dark:border-[#262930]/90"
      >
        {LAYOUT_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = layout === opt.id;
          const label = isFr ? opt.fr : opt.en;
          return (
            <button
              key={opt.id}
              type="button"
              title={label}
              aria-label={`View as ${opt.en}`}
              aria-pressed={active}
              onClick={() => onChangeLayout(opt.id)}
              className={`rounded p-1.5 transition-colors ${
                active
                  ? 'bg-accent text-accent-fg shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      {/* Display customization popover trigger */}
      <button
        type="button"
        aria-expanded={open}
        aria-label={isFr ? 'Options d’affichage' : 'Display options'}
        onClick={() => setOpen((v) => !v)}
        className={`app-surface-bg inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
          open
            ? 'border-accent bg-accent/12 text-accent'
            : 'border-[#E4E0D7]/90 text-[#3F3C36] hover:border-zinc-400 dark:border-[#262930]/90 dark:text-zinc-300 dark:hover:border-zinc-600'
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{isFr ? 'Affichage' : 'Display'}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={isFr ? 'Réglages d’affichage de la bibliothèque' : 'Library display settings'}
          className="animate-sooty-modal app-drawer-bg absolute right-0 top-full z-40 mt-2 w-72 space-y-4 rounded-xl border border-[#E4E0D7]/90 p-4 shadow-xl dark:border-[#262930]/90"
        >
          {/* Tile density */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {isFr ? 'Densité' : 'Density'}
            </span>
            <div className="inline-flex rounded-md border border-[#E4E0D7] bg-zinc-100/80 p-0.5 dark:border-[#262930] dark:bg-zinc-900/80">
              {TILE_SIZES.map((s) => {
                const active = displayPrefs.tileSize === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateDisplayPrefs({ tileSize: s.id })}
                    className={`min-w-[2.25rem] rounded px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-accent text-accent-fg shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {isFr ? s.fr : s.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Framing ratio */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {isFr ? 'Cadre' : 'Ratio'}
            </span>
            <div className="inline-flex rounded-md border border-[#E4E0D7] bg-zinc-100/80 p-0.5 dark:border-[#262930] dark:bg-zinc-900/80">
              {ASPECTS.map((a) => {
                const active = displayPrefs.aspect === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateDisplayPrefs({ aspect: a.id })}
                    className={`rounded px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-accent text-accent-fg shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {isFr ? a.fr : a.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visible fields */}
          <div className="space-y-2 border-t border-[#E4E0D7]/80 pt-3 dark:border-[#262930]/80">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {isFr ? 'Éléments affichés' : 'Visible details'}
            </div>
            {(
              [
                { key: 'showCaptions', fr: 'Nom du fichier', en: 'File name' },
                { key: 'showMeta', fr: 'Format, taille et note', en: 'Format, size & rating' },
                { key: 'showTags', fr: 'Tags', en: 'Tags' },
                { key: 'showPalette', fr: 'Palette (images uniquement)', en: 'Color dots (images only)' },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between gap-2 text-xs text-zinc-700 dark:text-zinc-300"
              >
                <span>{isFr ? item.fr : item.en}</span>
                <input
                  type="checkbox"
                  checked={displayPrefs[item.key]}
                  onChange={(e) => onUpdateDisplayPrefs({ [item.key]: e.target.checked })}
                  className="h-3.5 w-3.5 rounded accent-accent"
                />
              </label>
            ))}
          </div>

          {/* Quick Showcase Mode */}
          <button
            type="button"
            onClick={() =>
              onUpdateDisplayPrefs(
                isShowcaseMode
                  ? { showCaptions: true, showMeta: true, showTags: false }
                  : { showCaptions: false, showMeta: false, showTags: false }
              )
            }
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              isShowcaseMode
                ? 'border-accent bg-accent/12 text-accent'
                : 'border-[#E4E0D7] text-zinc-700 hover:bg-zinc-100/70 dark:border-[#262930] dark:text-zinc-300 dark:hover:bg-zinc-800/70'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {isShowcaseMode
              ? isFr
                ? 'Réafficher les légendes'
                : 'Show captions again'
              : isFr
                ? 'Mode vitrine (pur visuel)'
                : 'Showcase mode (visuals only)'}
          </button>
        </div>
      )}
    </div>
  );
};
