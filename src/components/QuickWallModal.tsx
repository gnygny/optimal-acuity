import React, { useEffect, useMemo, useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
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
    if (!query.trim()) return active.slice(0, 12);
    if (aiMode) return searchByDescription(active, query).slice(0, 12);
    return active
      .filter((a) => matchesAssetQuery(a, query, folderNames))
      .slice(0, 12);
  }, [assets, folderNames, query, aiMode]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="quick-wall-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-16 backdrop-blur-md"
    >
      <div className="flex max-h-[78vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E4E0D7] bg-white shadow-2xl dark:border-[#262930] dark:bg-zinc-950">
        <div className="flex items-center gap-2 border-b border-[#E4E0D7] px-4 py-3 dark:border-[#262930]">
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

        <div className="overflow-y-auto p-4">
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              {isFr ? 'Aucun fichier correspondant.' : 'No matching items found.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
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
      </div>
    </div>
  );
};
