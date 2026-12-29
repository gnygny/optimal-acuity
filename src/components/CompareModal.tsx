import React, { useState } from 'react';
import { Columns2, Star, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { AssetItem, LocaleCode } from '../types';
import { formatBytes } from '../utils/searchParser';
import { AssetThumbnail } from './AssetThumbnail';

interface CompareModalProps {
  assets: AssetItem[];
  locale: LocaleCode;
  onRate: (id: string, rating: number) => void;
  onClose: () => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  assets,
  locale,
  onRate,
  onClose,
}) => {
  const isFr = locale === 'fr';
  const [zoom, setZoom] = useState(1);
  const items = assets.slice(0, 4);

  if (items.length < 2) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="compare-modal"
      aria-label={isFr ? 'Comparaison côte à côte' : 'Side-by-side comparison'}
      className="fixed inset-0 z-50 flex flex-col bg-zinc-950/92 text-zinc-100 backdrop-blur-xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Columns2 className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold">
            {isFr ? `Comparaison côte à côte (${items.length})` : `Side-by-side comparison (${items.length})`}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 font-mono text-[11px] tabular-nums">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out"
              className="p-0.5 hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[2.75rem] text-center">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in"
              className="p-0.5 hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFr ? 'Fermer' : 'Close'}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className={`grid flex-1 gap-4 overflow-auto p-5 ${
          items.length === 2
            ? 'grid-cols-1 md:grid-cols-2'
            : items.length === 3
            ? 'grid-cols-1 md:grid-cols-3'
            : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
        }`}
      >
        {items.map((asset) => (
          <div
            key={asset.id}
            className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-zinc-900/80"
          >
            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-zinc-950/60 p-4">
              <div
                className="flex h-full w-full origin-center items-center justify-center transition-transform duration-150"
                style={{ transform: `scale(${zoom})` }}
              >
                {asset.kind === 'image' && asset.previewUrl ? (
                  <img
                    src={asset.previewUrl}
                    alt={asset.name}
                    className="max-h-full max-w-full rounded-lg object-contain shadow-lg"
                  />
                ) : (
                  <div className="w-full max-w-md">
                    <AssetThumbnail asset={asset} isPlaying={false} />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-white/10 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-white">{asset.name}</p>
                <span className="font-mono text-[10px] uppercase text-zinc-400">{asset.ext}</span>
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-zinc-400">
                <span>{formatBytes(asset.sizeBytes)}</span>
                {asset.width && asset.height && <span>{asset.width}×{asset.height}</span>}
                {asset.exif?.camera && <span>{asset.exif.camera}</span>}
                {asset.exif?.iso && <span>ISO {asset.exif.iso}</span>}
              </div>

              <div className="flex items-center gap-1 pt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} stars`}
                    onClick={() => onRate(asset.id, asset.rating === star ? 0 : star)}
                    className="p-0.5"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        star <= asset.rating
                          ? 'fill-accent text-accent'
                          : 'text-zinc-600 hover:text-zinc-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
