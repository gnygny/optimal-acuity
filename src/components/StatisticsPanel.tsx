import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Clock,
  Copy,
  FileText,
  Film,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  Layers,
  Music2,
  Palette,
  Star,
  Tag,
  Trash2,
} from 'lucide-react';
import type { AssetItem, AssetKind, FolderItem, LibraryFilterScope, LocaleCode } from '../types';
import { computeLibraryStats, formatTotalDuration } from '../utils/libraryStats';
import { formatBytes } from '../utils/searchParser';

interface StatisticsPanelProps {
  assets: AssetItem[];
  folders: FolderItem[];
  locale: LocaleCode;
  onJumpToScope: (scope: LibraryFilterScope) => void;
  onJumpToFormat: (kind: AssetKind) => void;
  onJumpToSearch: (query: string) => void;
  onJumpToColor: (hex: string) => void;
  onSelectAsset: (assetId: string) => void;
}

const KIND_LABELS: Record<AssetKind, { fr: string; en: string }> = {
  image: { fr: 'Images', en: 'Images' },
  raw: { fr: 'Photos RAW', en: 'RAW Photos' },
  design: { fr: 'Design & PSD', en: 'Design & PSD' },
  video: { fr: 'Vidéos', en: 'Videos' },
  audio: { fr: 'Audio', en: 'Audio' },
  model3d: { fr: 'Modèles 3D', en: '3D Models' },
  font: { fr: 'Polices', en: 'Fonts' },
  spreadsheet: { fr: 'Tableurs', en: 'Spreadsheets' },
  pdf: { fr: 'PDF', en: 'PDF' },
  markdown: { fr: 'Markdown', en: 'Markdown' },
  ebook: { fr: 'E-books', en: 'E-books' },
  web: { fr: 'Captures web', en: 'Web clips' },
};

const KIND_COLORS: Record<AssetKind, string> = {
  image: '#2B5F56',
  raw: '#4B7B70',
  video: '#2B4257',
  audio: '#7C5C8A',
  model3d: '#8E6D4B',
  pdf: '#B35D4B',
  design: '#4A6FA5',
  font: '#5B6B68',
  spreadsheet: '#3D7A5E',
  markdown: '#7A7263',
  ebook: '#9E7858',
  web: '#4C7A8A',
};

const SIZE_LABELS = {
  tiny: { fr: '< 500 Ko', en: '< 500 KB' },
  medium: { fr: '500 Ko – 5 Mo', en: '500 KB – 5 MB' },
  large: { fr: '5 – 25 Mo', en: '5 – 25 MB' },
  huge: { fr: '> 25 Mo', en: '> 25 MB' },
};

export const StatisticsPanel: React.FC<StatisticsPanelProps> = ({
  assets,
  folders,
  locale,
  onJumpToScope,
  onJumpToFormat,
  onJumpToSearch,
  onJumpToColor,
  onSelectAsset,
}) => {
  const isFr = locale === 'fr';
  const stats = useMemo(
    () => computeLibraryStats(assets, folders, { unsortedLabel: isFr ? 'Non triés' : 'Unsorted' }),
    [assets, folders, isFr]
  );

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(isFr ? 'fr-FR' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      }),
    [isFr]
  );

  const coverageRows = [
    {
      label: isFr ? 'Classés dans un dossier' : 'Organized in folders',
      count: stats.organizedCount,
      total: stats.totalActive,
    },
    {
      label: isFr ? 'Avec tags' : 'Tagged files',
      count: stats.taggedCount,
      total: stats.totalActive,
    },
    {
      label: isFr ? 'Notés (1–5★)' : 'Rated (1–5★)',
      count: stats.ratedCount,
      total: stats.totalActive,
    },
    {
      label: isFr ? 'Avec notes personnelles' : 'With personal notes',
      count: stats.notesCount,
      total: stats.totalActive,
    },
    {
      label: isFr ? 'Indexés OCR' : 'OCR indexed',
      count: stats.ocrIndexedCount,
      total: stats.totalActive,
    },
    {
      label: isFr ? 'Avec annotations' : 'With annotations',
      count: stats.annotatedCount,
      total: stats.totalActive,
    },
  ];

  const maxTagCount = Math.max(1, ...stats.topTags.map((t) => t.count));

  return (
    <div
      data-testid="statistics-panel"
      className="animate-sooty-view mx-auto max-w-6xl space-y-6 p-6 lg:p-10"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E0D7] pb-4 dark:border-[#262930]">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Statistiques de la bibliothèque' : 'Library Statistics'}
          </h1>
          <p className="text-xs font-mono tabular-nums text-[#6B675E] dark:text-zinc-400">
            {stats.totalActive} {isFr ? 'fichiers actifs' : 'active files'} ·{' '}
            {formatBytes(stats.totalSizeBytes)} · {stats.distinctExtensionCount}{' '}
            {isFr ? 'formats distincts' : 'distinct formats'}
            {stats.oldestCreatedAt && stats.newestCreatedAt && (
              <>
                {' '}
                · {dateFmt.format(new Date(stats.oldestCreatedAt))} →{' '}
                {dateFmt.format(new Date(stats.newestCreatedAt))}
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onJumpToScope({ type: 'all' })}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white/80 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-white dark:border-[#262930] dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {isFr ? 'Voir tous les fichiers' : 'View all files'}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
        <div className="app-card-bg space-y-1 rounded-xl border border-[#E4E0D7]/90 p-4 dark:border-[#262930]/90">
          <div className="flex items-center justify-between text-xs text-[#6B675E] dark:text-zinc-400">
            <span>{isFr ? 'Fichiers' : 'Files'}</span>
            <Layers className="h-3.5 w-3.5 text-accent" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {stats.totalActive}
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-500">
            +{stats.lastWeekAddedCount} {isFr ? 'sur 7j' : 'last 7d'}
          </div>
        </div>

        <div className="app-card-bg space-y-1 rounded-xl border border-[#E4E0D7]/90 p-4 dark:border-[#262930]/90">
          <div className="flex items-center justify-between text-xs text-[#6B675E] dark:text-zinc-400">
            <span>{isFr ? 'Stockage' : 'Storage'}</span>
            <HardDrive className="h-3.5 w-3.5 text-accent" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {formatBytes(stats.totalSizeBytes)}
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-500">
            {isFr ? 'Moy.' : 'Avg.'} {formatBytes(stats.averageSizeBytes)}
          </div>
        </div>

        <div className="app-card-bg space-y-1 rounded-xl border border-[#E4E0D7]/90 p-4 dark:border-[#262930]/90">
          <div className="flex items-center justify-between text-xs text-[#6B675E] dark:text-zinc-400">
            <span>{isFr ? 'Note moyenne' : 'Avg. rating'}</span>
            <Star className="h-3.5 w-3.5 fill-accent text-accent" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {stats.ratedCount > 0 ? `${stats.averageRating.toFixed(1)}/5` : '—'}
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-500">
            {stats.ratedCount} {isFr ? 'notés' : 'rated'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onJumpToScope({ type: 'duplicates' })}
          className="app-card-bg space-y-1 rounded-xl border border-[#E4E0D7]/90 p-4 text-left transition-colors hover:border-accent dark:border-[#262930]/90"
        >
          <div className="flex items-center justify-between text-xs text-[#6B675E] dark:text-zinc-400">
            <span>{isFr ? 'Doublons' : 'Duplicates'}</span>
            <Copy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {stats.duplicateItemsCount}
          </div>
          <div className="font-mono text-[11px] tabular-nums text-amber-700 dark:text-amber-400">
            {formatBytes(stats.duplicateWastedBytes)} {isFr ? 'récup.' : 'reclaimable'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onJumpToScope({ type: 'unsorted' })}
          className="app-card-bg space-y-1 rounded-xl border border-[#E4E0D7]/90 p-4 text-left transition-colors hover:border-accent dark:border-[#262930]/90"
        >
          <div className="flex items-center justify-between text-xs text-[#6B675E] dark:text-zinc-400">
            <span>{isFr ? 'Non triés' : 'Unsorted'}</span>
            <Inbox className="h-3.5 w-3.5 text-accent" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {stats.unsortedCount}
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-500">
            {stats.totalActive > 0
              ? `${Math.round((stats.organizedCount / stats.totalActive) * 100)}% ${isFr ? 'classés' : 'sorted'}`
              : '0%'}
          </div>
        </button>

        <div className="app-card-bg space-y-1 rounded-xl border border-[#E4E0D7]/90 p-4 dark:border-[#262930]/90">
          <div className="flex items-center justify-between text-xs text-[#6B675E] dark:text-zinc-400">
            <span>{isFr ? 'Durée médias' : 'Media runtime'}</span>
            <Clock className="h-3.5 w-3.5 text-accent" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {formatTotalDuration(stats.totalMediaDurationSec)}
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-500">
            {stats.totalAudioCount} audio · {stats.totalVideoCount} vidéo
          </div>
        </div>
      </div>

      {/* Distribution by Content Type & File Extension */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 lg:col-span-2 dark:border-[#262930]/90">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Répartition par type de contenu' : 'Storage & count by content type'}
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
              {formatBytes(stats.totalSizeBytes)}
            </span>
          </div>

          {/* Stacked proportional storage bar */}
          <div
            className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800/80"
            role="img"
            aria-label={isFr ? 'Répartition du stockage par type' : 'Storage breakdown by type'}
          >
            {stats.byKind.map((item) => (
              <button
                key={item.kind}
                type="button"
                title={`${KIND_LABELS[item.kind][isFr ? 'fr' : 'en']} · ${formatBytes(item.sizeBytes)} (${item.shareSizePct}%)`}
                onClick={() => onJumpToFormat(item.kind)}
                style={{
                  width: `${Math.max(1.5, item.shareSizePct)}%`,
                  backgroundColor: KIND_COLORS[item.kind],
                }}
                className="h-full transition-opacity hover:opacity-80"
              />
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {stats.byKind.map((item) => (
              <button
                key={item.kind}
                type="button"
                onClick={() => onJumpToFormat(item.kind)}
                className="flex items-center justify-between gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left text-xs transition-colors hover:border-[#E4E0D7] hover:bg-zinc-50/70 dark:hover:border-[#262930] dark:hover:bg-zinc-900/50"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: KIND_COLORS[item.kind] }}
                  />
                  <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                    {KIND_LABELS[item.kind][isFr ? 'fr' : 'en']}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
                  <span>{item.count}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(item.sizeBytes)}</span>
                  <span className="w-8 text-right text-zinc-400">{item.shareSizePct}%</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Formats & extensions' : 'Top file extensions'}
            </h2>
            <div className="flex items-center gap-2">
              {stats.distinctExtensionCount > stats.byExtension.length && (
                <span className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
                  {stats.byExtension.length} / {stats.distinctExtensionCount}
                </span>
              )}
              <FileText className="h-4 w-4 text-[#6B675E] dark:text-zinc-400" />
            </div>
          </div>
          <div className="space-y-2.5">
            {stats.byExtension.map((ext) => (
              <div key={ext.ext} className="space-y-1">
                <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">{ext.ext}</span>
                  <span className="text-[#6B675E] dark:text-zinc-400">
                    {ext.count} · {formatBytes(ext.sizeBytes)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800/80">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${Math.max(4, ext.shareCountPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Folders, Ratings & Size Tiers */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Par dossier' : 'By folder'}
            </h2>
            <Folder className="h-4 w-4 text-[#6B675E] dark:text-zinc-400" />
          </div>
          <div className="space-y-2">
            {stats.byFolder.map((f) => (
              <button
                key={f.folderId ?? 'unsorted'}
                type="button"
                onClick={() =>
                  onJumpToScope(f.folderId ? { type: 'folder', id: f.folderId } : { type: 'unsorted' })
                }
                className="block w-full space-y-1 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                    {f.name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
                    {f.count} · {formatBytes(f.sizeBytes)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800/80">
                  <div
                    className="h-full rounded-full bg-accent/85"
                    style={{ width: `${Math.max(f.count > 0 ? 3 : 0, f.shareSizePct)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Distribution des notes' : 'Rating distribution'}
            </h2>
            <Star className="h-4 w-4 text-accent" />
          </div>
          <div className="space-y-2.5">
            {stats.ratingDistribution.map((row) => (
              <div key={row.rating} className="flex items-center gap-3 text-xs">
                <span className="w-16 shrink-0 font-mono text-[11px] tabular-nums text-zinc-700 dark:text-zinc-300">
                  {row.rating > 0 ? `${'★'.repeat(row.rating)}` : isFr ? 'Non noté' : 'Unrated'}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800/80">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-16 shrink-0 whitespace-nowrap text-right font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
                  {row.count} ({row.pct}%)
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Tranches de poids' : 'File size tiers'}
            </h2>
            <HardDrive className="h-4 w-4 text-[#6B675E] dark:text-zinc-400" />
          </div>
          <div className="space-y-2.5">
            {stats.sizeBuckets.map((b) => (
              <div key={b.id} className="space-y-1">
                <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-zinc-700 dark:text-zinc-300">
                    {SIZE_LABELS[b.id][isFr ? 'fr' : 'en']}
                  </span>
                  <span className="text-[#6B675E] dark:text-zinc-400">
                    {b.count} · {formatBytes(b.sizeBytes)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800/80">
                  <div
                    className="h-full rounded-full bg-accent/80 transition-all"
                    style={{ width: `${b.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {stats.totalTrashed > 0 && (
            <button
              type="button"
              onClick={() => onJumpToScope({ type: 'trash' })}
              className="mt-2 inline-flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
            >
              <span className="inline-flex items-center gap-1.5">
                <Trash2 className="h-3.5 w-3.5" />
                {isFr ? 'Corbeille' : 'Trash'}
              </span>
              <span className="font-mono tabular-nums">{stats.totalTrashed}</span>
            </button>
          )}
        </section>
      </div>

      {/* Metadata Coverage & Media Intelligence */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Qualité & enrichissement des métadonnées' : 'Metadata coverage & enrichment'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {coverageRows.map((row) => {
              const pct = row.total > 0 ? Math.round((row.count / row.total) * 100) : 0;
              return (
                <div
                  key={row.label}
                  className="space-y-1.5 rounded-lg border border-[#E4E0D7]/70 p-3 dark:border-[#262930]/80"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-700 dark:text-zinc-300">{row.label}</span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-accent">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800/80">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="font-mono text-[10px] tabular-nums text-[#6B675E] dark:text-zinc-500">
                    {row.count} / {row.total}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Synthèse médias & visuels' : 'Media & visual summary'}
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex items-center gap-2.5 rounded-lg border border-[#E4E0D7]/70 p-3 dark:border-[#262930]/80">
              <Music2 className="h-4 w-4 shrink-0 text-accent" />
              <div>
                <div className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {formatTotalDuration(stats.totalAudioDurationSec)}
                </div>
                <div className="text-[11px] text-[#6B675E] dark:text-zinc-400">
                  {stats.totalAudioCount} {isFr ? 'piste(s) audio' : 'audio track(s)'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-[#E4E0D7]/70 p-3 dark:border-[#262930]/80">
              <Film className="h-4 w-4 shrink-0 text-accent" />
              <div>
                <div className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {formatTotalDuration(stats.totalVideoDurationSec)}
                </div>
                <div className="text-[11px] text-[#6B675E] dark:text-zinc-400">
                  {stats.totalVideoCount} {isFr ? 'vidéo(s)' : 'video(s)'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-[#E4E0D7]/70 p-3 dark:border-[#262930]/80">
              <ImageIcon className="h-4 w-4 shrink-0 text-accent" />
              <div>
                <div className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {stats.totalImageMegapixels.toLocaleString(isFr ? 'fr-FR' : 'en-US')} MP
                </div>
                <div className="text-[11px] text-[#6B675E] dark:text-zinc-400">
                  {isFr ? 'Résolution cumulée' : 'Combined image pixels'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-[#E4E0D7]/70 p-3 dark:border-[#262930]/80">
              <Tag className="h-4 w-4 shrink-0 text-accent" />
              <div>
                <div className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {stats.uniqueTagsCount}
                </div>
                <div className="text-[11px] text-[#6B675E] dark:text-zinc-400">
                  {isFr ? 'Tags uniques' : 'Unique tags'}
                </div>
              </div>
            </div>
          </div>

          {/* Aggregated Visual Palette (strictly excludes audio & video) */}
          {stats.dominantVisualColors.length > 0 && (
            <div className="space-y-2 border-t border-[#E4E0D7]/80 pt-3 dark:border-[#262930]/80">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                  <Palette className="h-3.5 w-3.5 text-accent" />
                  {isFr ? 'Couleurs visuelles dominantes' : 'Dominant visual colors'}
                </span>
                <span className="text-[10px] text-[#6B675E] dark:text-zinc-500">
                  {isFr ? 'Audio & vidéo exclus' : 'Excludes audio & video'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {stats.dominantVisualColors.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => onJumpToColor(c.hex)}
                    title={`${c.hex} · ${c.assetCount} ${isFr ? 'fichier(s)' : 'file(s)'}`}
                    className="group space-y-1 text-left"
                  >
                    <div
                      className="h-8 w-full rounded-md border border-black/10 transition-transform group-hover:scale-105 dark:border-white/10"
                      style={{ backgroundColor: c.hex }}
                    />
                    <div className="truncate font-mono text-[9px] text-[#6B675E] dark:text-zinc-400">
                      {c.hex}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Top Tags */}
      {stats.topTags.length > 0 && (
        <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Tags les plus utilisés' : 'Most used tags'}
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
              {stats.uniqueTagsCount} {isFr ? 'au total' : 'total'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {stats.topTags.map((tg) => {
              const weight = tg.count / maxTagCount;
              return (
                <button
                  key={tg.tag}
                  type="button"
                  onClick={() => onJumpToSearch(`tag:${tg.tag}`)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors hover:border-accent ${
                    weight >= 0.75
                      ? 'border-accent/50 bg-accent/12 font-medium text-accent'
                      : 'border-[#E4E0D7]/90 bg-zinc-50/70 text-zinc-700 dark:border-[#262930]/90 dark:bg-zinc-900/60 dark:text-zinc-300'
                  }`}
                >
                  <span>#{tg.tag}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-75">{tg.count}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Largest Files & Recently Used */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Fichiers les plus volumineux' : 'Largest files'}
          </h2>
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
            {stats.largestFiles.map((file) => {
              const pct = stats.totalSizeBytes > 0 ? Math.round((file.sizeBytes / stats.totalSizeBytes) * 100) : 0;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onSelectAsset(file.id)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-xs transition-colors hover:text-accent"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                      {file.name}
                    </div>
                    <div className="font-mono text-[10px] uppercase text-[#6B675E] dark:text-zinc-400">
                      {file.ext} · {pct}% {isFr ? 'du total' : 'of total'}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
                    {formatBytes(file.sizeBytes)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Activité récente' : 'Recently accessed'}
          </h2>
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
            {stats.recentFiles.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => onSelectAsset(file.id)}
                className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-xs transition-colors hover:text-accent"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                    {file.name}
                  </div>
                  <div className="font-mono text-[10px] uppercase text-[#6B675E] dark:text-zinc-400">
                    {file.ext} · {formatBytes(file.sizeBytes)}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
                  {dateFmt.format(new Date(file.lastUsedAt))}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
