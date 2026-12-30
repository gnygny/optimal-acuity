import React from 'react';
import { Check, LayoutGrid } from 'lucide-react';
import { MASONRY_STYLES, type MasonryStyleId } from '../utils/masonryStyles';
import type { LocaleCode } from '../types';

interface MasonryStylePickerProps {
  value: MasonryStyleId;
  locale: LocaleCode;
  onChange: (style: MasonryStyleId) => void;
  onOpenMasonryView?: () => void;
}

export const MasonryStylePicker: React.FC<MasonryStylePickerProps> = ({
  value,
  locale,
  onChange,
  onOpenMasonryView,
}) => {
  const isFr = locale === 'fr';

  return (
    <div className="app-card-bg rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <LayoutGrid className="h-4 w-4 text-accent" />
            {isFr ? 'Styles de disposition Masonry (10)' : 'Masonry Layout Styles (10)'}
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {isFr
              ? 'Flexbox responsive avec cartes déplaçables individuellement ou par sélection multiple.'
              : 'Responsive Flexbox layout with draggable single or multi-selected cards.'}
          </p>
        </div>
        {onOpenMasonryView && (
          <button
            type="button"
            onClick={onOpenMasonryView}
            className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg transition-opacity hover:opacity-90"
          >
            {isFr ? 'Voir en Masonry' : 'Preview Masonry'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {MASONRY_STYLES.map((style) => {
          const active = value === style.id;
          return (
            <button
              key={style.id}
              type="button"
              data-testid={`masonry-style-${style.id}`}
              aria-pressed={active}
              onClick={() => onChange(style.id)}
              className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-all ${
                active
                  ? 'border-accent bg-accent/10 ring-1 ring-accent'
                  : 'border-[#E4E0D7]/90 bg-white/45 hover:border-accent/60 dark:border-[#2A2E37] dark:bg-zinc-900/45'
              }`}
            >
              {/* Crisp mini wireframe Flexbox diagram */}
              <div className="flex h-14 w-full flex-wrap content-start items-start gap-1 overflow-hidden border-b border-[#E4E0D7]/70 bg-black/[0.03] p-2 dark:border-[#262930] dark:bg-white/[0.03]">
                {style.previewTiles.map((tile, tIdx) => (
                  <span
                    key={`${style.id}-t-${tIdx}`}
                    style={{
                      width: `${tile.w}%`,
                      height: `${tile.h}px`,
                      transform:
                        style.id === 'polaroid'
                          ? tIdx % 2 === 0
                            ? 'rotate(-3deg)'
                            : 'rotate(2.5deg)'
                          : style.id === 'staggered' && tIdx % 2 === 1
                            ? 'translateY(3px)'
                            : undefined,
                    }}
                    className={`rounded-[2px] transition-colors ${
                      active
                        ? 'bg-accent/75'
                        : 'bg-zinc-400/45 group-hover:bg-accent/55 dark:bg-zinc-500/45'
                    } ${style.id === 'gallery' ? 'border border-white/70 dark:border-zinc-700' : ''}`}
                  />
                ))}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-1 p-2.5">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                    {isFr ? style.nameFr : style.nameEn}
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-accent" />}
                </div>
                <span className="line-clamp-2 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                  {isFr ? style.descFr : style.descEn}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
