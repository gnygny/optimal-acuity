import React, { useEffect, useRef } from 'react';
import { HelpCircle, Sparkles, X } from 'lucide-react';
import type { LocaleCode } from '../types';
import { SEARCH_SYNTAX_EXAMPLES } from '../utils/searchParser';

interface SearchHelpPopoverProps {
  open: boolean;
  locale: LocaleCode;
  onSelectExample: (query: string) => void;
  onClose: () => void;
}

export const SearchHelpPopover: React.FC<SearchHelpPopoverProps> = ({
  open,
  locale,
  onSelectExample,
  onClose,
}) => {
  const isFr = locale === 'fr';
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      data-testid="search-help-popover"
      className="absolute left-0 right-0 top-full z-40 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-[#E4E0D7] bg-white p-4 shadow-2xl dark:border-[#262930] dark:bg-zinc-900"
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#E4E0D7]/80 pb-2.5 dark:border-[#262930]">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <HelpCircle className="h-3.5 w-3.5 text-accent" />
          <span>
            {isFr ? 'Syntaxe de recherche avancée' : 'Advanced search syntax'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isFr ? 'Fermer' : 'Close'}
          className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-3">
        {SEARCH_SYNTAX_EXAMPLES.map((group) => (
          <div key={group.groupEn} className="space-y-1.5">
            <h3 className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              {isFr ? group.groupFr : group.groupEn}
            </h3>
            <div className="space-y-1">
              {group.items.map((item) => (
                <button
                  key={item.query}
                  type="button"
                  onClick={() => {
                    onSelectExample(item.query);
                    onClose();
                  }}
                  className="flex w-full flex-col items-start rounded-lg border border-transparent bg-zinc-50 px-2.5 py-1.5 text-left transition-colors hover:border-accent/40 hover:bg-accent/5 dark:bg-zinc-800/70"
                >
                  <code className="font-mono text-[10px] font-medium text-accent">
                    {item.query}
                  </code>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    {isFr ? item.labelFr : item.labelEn}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#E4E0D7]/70 pt-2.5 text-[10px] text-zinc-500 dark:border-[#262930] dark:text-zinc-400">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-accent" />
          {isFr
            ? 'Activez ✦ pour décrire une image en langage naturel (local).'
            : 'Click ✦ to describe an image in natural language (on-device).'}
        </span>
        <span>
          {isFr
            ? 'Champs EN/ZH : tag/标签 · rating/评分 · format/格式 · focal · taken · modified · words · font · gps · storage'
            : 'EN/ZH fields: tag/标签 · rating/评分 · format/格式 · focal · taken · modified · words · font · gps · storage'}
        </span>
      </div>
    </div>
  );
};
