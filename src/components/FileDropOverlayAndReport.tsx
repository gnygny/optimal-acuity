import React from 'react';
import { AlertTriangle, CheckCircle2, FileSearch, UploadCloud, X } from 'lucide-react';
import type { FileAnalysisEntry } from '../utils/fileAnalyzer';
import type { LocaleCode } from '../types';
import { formatBytes } from '../utils/searchParser';

interface FileDropOverlayProps {
  visible: boolean;
  locale: LocaleCode;
}

export const FileDropOverlay: React.FC<FileDropOverlayProps> = ({ visible, locale }) => {
  if (!visible) return null;
  const isFr = locale === 'fr';
  return (
    <div
      data-testid="file-drop-overlay"
      className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-6 backdrop-blur-sm"
    >
      <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-accent bg-white/90 px-10 py-9 text-center shadow-2xl dark:bg-[#14171D]/90">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-accent">
          <UploadCloud className="h-7 w-7" />
        </div>
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          {isFr ? 'Déposez un ou plusieurs fichiers' : 'Drop one or multiple files'}
        </h2>
        <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
          {isFr
            ? 'Analyse locale immédiate : empreinte SHA-256, doublons, dimensions, palettes dominantes, durées et métadonnées.'
            : 'Instant local analysis: SHA-256 hash, duplicates, dimensions, dominant palettes, durations, and metadata.'}
        </p>
      </div>
    </div>
  );
};

interface FileAnalysisReportProps {
  entries: FileAnalysisEntry[];
  locale: LocaleCode;
  analyzing: boolean;
  onSelectAsset: (assetId: string) => void;
  onDismiss: () => void;
}

export const FileAnalysisReport: React.FC<FileAnalysisReportProps> = ({
  entries,
  locale,
  analyzing,
  onSelectAsset,
  onDismiss,
}) => {
  if (!analyzing && entries.length === 0) return null;
  const isFr = locale === 'fr';
  const duplicateCount = entries.filter((e) => e.isDuplicate).length;

  return (
    <div
      data-testid="file-analysis-report"
      className="mb-4 rounded-xl border border-accent/40 bg-white/75 p-4 shadow-sm backdrop-blur-md dark:bg-[#15181F]/80"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {analyzing
              ? isFr
                ? 'Analyse des fichiers en cours…'
                : 'Analyzing dropped files…'
              : isFr
                ? `Analyse terminée · ${entries.length} fichier${entries.length > 1 ? 's' : ''}`
                : `Analysis complete · ${entries.length} file${entries.length > 1 ? 's' : ''}`}
          </span>
          {duplicateCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3 w-3" />
              {duplicateCount} {isFr ? 'doublon(s)' : 'duplicate(s)'}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={isFr ? 'Fermer le rapport' : 'Dismiss report'}
          className="rounded p-1 text-zinc-500 hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-zinc-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {entries.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => (
            <button
              key={entry.assetId}
              type="button"
              onClick={() => onSelectAsset(entry.assetId)}
              className="flex flex-col gap-1.5 rounded-lg border border-[#E4E0D7]/90 bg-white/70 p-2.5 text-left transition-colors hover:border-accent dark:border-[#262930] dark:bg-zinc-900/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11.5px] font-medium text-zinc-900 dark:text-zinc-100">
                  {entry.name}
                </span>
                {entry.isDuplicate ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                <span>{entry.summary}</span>
                <span>·</span>
                <span>{formatBytes(entry.sizeBytes)}</span>
                <span>·</span>
                <span>#{entry.sha256.slice(0, 8)}</span>
              </div>
              {entry.colors.length > 0 && (
                <div className="flex items-center gap-1 pt-0.5">
                  {entry.colors.slice(0, 5).map((sw, idx) => (
                    <span
                      key={`${entry.assetId}-c-${idx}`}
                      title={`${sw.hex} (${sw.coverage}%)`}
                      style={{ backgroundColor: sw.hex }}
                      className="h-2.5 w-5 rounded-[2px] border border-black/10"
                    />
                  ))}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
