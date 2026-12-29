import type { AssetItem, AssetKind, FolderItem } from '../types';
import { findDuplicateIds } from './searchParser';

export interface KindStat {
  kind: AssetKind;
  count: number;
  sizeBytes: number;
  shareCountPct: number;
  shareSizePct: number;
}

export interface ExtensionStat {
  ext: string;
  count: number;
  sizeBytes: number;
  shareCountPct: number;
}

export interface FolderStat {
  folderId: string | null;
  name: string;
  count: number;
  sizeBytes: number;
  shareSizePct: number;
}

export interface RatingStat {
  rating: number; // 0..5
  count: number;
  pct: number;
}

export interface SizeBucketStat {
  id: 'tiny' | 'medium' | 'large' | 'huge';
  count: number;
  sizeBytes: number;
  pct: number;
}

export interface TagStat {
  tag: string;
  count: number;
}

export interface ColorClusterStat {
  hex: string;
  assetCount: number;
  avgCoverage: number;
  weight: number;
}

export interface LibraryStats {
  totalActive: number;
  totalTrashed: number;
  totalSizeBytes: number;
  averageSizeBytes: number;
  unsortedCount: number;
  duplicateItemsCount: number;
  duplicateGroupsCount: number;
  duplicateWastedBytes: number;
  ratedCount: number;
  averageRating: number;
  taggedCount: number;
  uniqueTagsCount: number;
  notesCount: number;
  ocrIndexedCount: number;
  annotatedCount: number;
  organizedCount: number;
  totalAudioCount: number;
  totalVideoCount: number;
  totalAudioDurationSec: number;
  totalVideoDurationSec: number;
  totalMediaDurationSec: number;
  totalImageMegapixels: number;
  totalFacesDetected: number;
  lastWeekAddedCount: number;
  lastWeekUsedCount: number;
  oldestCreatedAt: number | null;
  newestCreatedAt: number | null;
  byKind: KindStat[];
  byExtension: ExtensionStat[];
  distinctExtensionCount: number;
  byFolder: FolderStat[];
  ratingDistribution: RatingStat[];
  sizeBuckets: SizeBucketStat[];
  topTags: TagStat[];
  dominantVisualColors: ColorClusterStat[];
  largestFiles: AssetItem[];
  recentFiles: AssetItem[];
}

export function formatTotalDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, '0')}m`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

export function computeLibraryStats(
  assets: AssetItem[],
  folders: FolderItem[],
  options?: { now?: number; unsortedLabel?: string }
): LibraryStats {
  const now = options?.now ?? Date.now();
  const unsortedLabel = options?.unsortedLabel ?? 'Non triés';
  const active = assets.filter((a) => !a.trashed);
  const trashed = assets.filter((a) => a.trashed);

  const totalActive = active.length;
  const totalTrashed = trashed.length;
  const totalSizeBytes = active.reduce((sum, a) => sum + Math.max(0, a.sizeBytes), 0);
  const averageSizeBytes = totalActive > 0 ? Math.round(totalSizeBytes / totalActive) : 0;

  const duplicateIds = findDuplicateIds(assets);
  const duplicateByHash = new Map<string, AssetItem[]>();
  for (const a of active) {
    if (!duplicateIds.has(a.id) || !a.sha256) continue;
    const list = duplicateByHash.get(a.sha256) ?? [];
    list.push(a);
    duplicateByHash.set(a.sha256, list);
  }
  let duplicateWastedBytes = 0;
  for (const list of duplicateByHash.values()) {
    if (list.length > 1) {
      const sorted = [...list].sort((x, y) => x.sizeBytes - y.sizeBytes);
      duplicateWastedBytes += sorted.slice(1).reduce((s, item) => s + item.sizeBytes, 0);
    }
  }
  const duplicateItemsCount = active.filter((a) => duplicateIds.has(a.id)).length;
  const duplicateGroupsCount = duplicateByHash.size;

  const unsortedCount = active.filter((a) => !a.folderId).length;
  const organizedCount = totalActive - unsortedCount;

  const ratedAssets = active.filter((a) => a.rating > 0);
  const ratedCount = ratedAssets.length;
  const averageRating =
    ratedCount > 0
      ? Number((ratedAssets.reduce((sum, a) => sum + a.rating, 0) / ratedCount).toFixed(2))
      : 0;

  const taggedAssets = active.filter((a) => a.tags.length > 0);
  const taggedCount = taggedAssets.length;
  const tagCounts = new Map<string, number>();
  for (const a of active) {
    for (const rawTag of a.tags) {
      const tag = rawTag.trim();
      if (!tag) continue;
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const uniqueTagsCount = tagCounts.size;
  const topTags: TagStat[] = [...tagCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, 14);

  const notesCount = active.filter((a) => a.notes.trim().length > 0).length;
  const ocrIndexedCount = active.filter((a) => Boolean(a.ocrText && a.ocrText.trim().length > 0)).length;
  const annotatedCount = active.filter((a) => a.annotations.length > 0).length;

  const audioAssets = active.filter((a) => a.kind === 'audio');
  const videoAssets = active.filter((a) => a.kind === 'video');
  const totalAudioCount = audioAssets.length;
  const totalVideoCount = videoAssets.length;
  const totalAudioDurationSec = audioAssets.reduce((s, a) => s + (a.durationSec ?? 0), 0);
  const totalVideoDurationSec = videoAssets.reduce((s, a) => s + (a.durationSec ?? 0), 0);
  const totalMediaDurationSec = totalAudioDurationSec + totalVideoDurationSec;

  const totalImageMegapixels = Number(
    active
      .filter((a) => a.kind !== 'video' && a.width && a.height)
      .reduce((s, a) => s + ((a.width ?? 0) * (a.height ?? 0)) / 1_000_000, 0)
      .toFixed(1)
  );
  const totalFacesDetected = active.reduce((s, a) => s + (a.facesCount ?? 0), 0);

  const weekMs = 7 * 86_400_000;
  const lastWeekAddedCount = active.filter((a) => now - a.createdAt <= weekMs).length;
  const lastWeekUsedCount = active.filter((a) => now - a.lastUsedAt <= weekMs).length;
  const oldestCreatedAt = active.length > 0 ? Math.min(...active.map((a) => a.createdAt)) : null;
  const newestCreatedAt = active.length > 0 ? Math.max(...active.map((a) => a.createdAt)) : null;

  // Breakdown by kind
  const kindMap = new Map<AssetKind, { count: number; sizeBytes: number }>();
  for (const a of active) {
    const entry = kindMap.get(a.kind) ?? { count: 0, sizeBytes: 0 };
    entry.count += 1;
    entry.sizeBytes += a.sizeBytes;
    kindMap.set(a.kind, entry);
  }
  const byKind: KindStat[] = [...kindMap.entries()]
    .map(([kind, entry]) => ({
      kind,
      count: entry.count,
      sizeBytes: entry.sizeBytes,
      shareCountPct: totalActive > 0 ? Math.round((entry.count / totalActive) * 100) : 0,
      shareSizePct: totalSizeBytes > 0 ? Math.round((entry.sizeBytes / totalSizeBytes) * 100) : 0,
    }))
    .sort((a, b) => b.sizeBytes - a.sizeBytes || b.count - a.count);

  // Breakdown by extension
  const extMap = new Map<string, { count: number; sizeBytes: number }>();
  for (const a of active) {
    const ext = a.ext.toUpperCase();
    const entry = extMap.get(ext) ?? { count: 0, sizeBytes: 0 };
    entry.count += 1;
    entry.sizeBytes += a.sizeBytes;
    extMap.set(ext, entry);
  }
  const byExtension: ExtensionStat[] = [...extMap.entries()]
    .map(([ext, entry]) => ({
      ext,
      count: entry.count,
      sizeBytes: entry.sizeBytes,
      shareCountPct: totalActive > 0 ? Math.round((entry.count / totalActive) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || b.sizeBytes - a.sizeBytes)
    .slice(0, 10);

  // Breakdown by folder (+ unsorted)
  const folderMap = new Map<string, { folderId: string | null; name: string; count: number; sizeBytes: number }>();
  for (const f of folders) {
    folderMap.set(f.id, { folderId: f.id, name: f.name, count: 0, sizeBytes: 0 });
  }
  for (const a of active) {
    if (a.folderId && folderMap.has(a.folderId)) {
      const entry = folderMap.get(a.folderId)!;
      entry.count += 1;
      entry.sizeBytes += a.sizeBytes;
    } else {
      const key = '__unsorted__';
      const entry = folderMap.get(key) ?? {
        folderId: null,
        name: unsortedLabel,
        count: 0,
        sizeBytes: 0,
      };
      entry.count += 1;
      entry.sizeBytes += a.sizeBytes;
      folderMap.set(key, entry);
    }
  }
  const byFolder: FolderStat[] = [...folderMap.values()]
    .map((entry) => ({
      ...entry,
      shareSizePct: totalSizeBytes > 0 ? Math.round((entry.sizeBytes / totalSizeBytes) * 100) : 0,
    }))
    .sort((a, b) => b.sizeBytes - a.sizeBytes || b.count - a.count);

  // Rating distribution (5 down to 0)
  const ratingCounts = new Map<number, number>([
    [5, 0],
    [4, 0],
    [3, 0],
    [2, 0],
    [1, 0],
    [0, 0],
  ]);
  for (const a of active) {
    const key = Math.min(5, Math.max(0, Math.round(a.rating)));
    ratingCounts.set(key, (ratingCounts.get(key) ?? 0) + 1);
  }
  const ratingDistribution: RatingStat[] = [5, 4, 3, 2, 1, 0].map((rating) => {
    const count = ratingCounts.get(rating) ?? 0;
    return {
      rating,
      count,
      pct: totalActive > 0 ? Math.round((count / totalActive) * 100) : 0,
    };
  });

  // Size tiers
  const KB = 1024;
  const MB = 1024 * 1024;
  const bucketDefs: { id: SizeBucketStat['id']; match: (b: number) => boolean }[] = [
    { id: 'tiny', match: (b) => b < 500 * KB },
    { id: 'medium', match: (b) => b >= 500 * KB && b < 5 * MB },
    { id: 'large', match: (b) => b >= 5 * MB && b < 25 * MB },
    { id: 'huge', match: (b) => b >= 25 * MB },
  ];
  const sizeBuckets: SizeBucketStat[] = bucketDefs.map(({ id, match }) => {
    const items = active.filter((a) => match(a.sizeBytes));
    return {
      id,
      count: items.length,
      sizeBytes: items.reduce((s, a) => s + a.sizeBytes, 0),
      pct: totalActive > 0 ? Math.round((items.length / totalActive) * 100) : 0,
    };
  });

  // Dominant visual colors (strictly excluding audio & video assets)
  const colorMap = new Map<string, { assetIds: Set<string>; totalCov: number; weight: number }>();
  for (const a of active) {
    if (a.kind === 'audio' || a.kind === 'video') continue;
    for (const sw of a.colors) {
      const hex = sw.hex.trim().toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(hex)) continue;
      const entry = colorMap.get(hex) ?? { assetIds: new Set<string>(), totalCov: 0, weight: 0 };
      entry.assetIds.add(a.id);
      entry.totalCov += sw.coverage;
      entry.weight += sw.coverage;
      colorMap.set(hex, entry);
    }
  }
  const dominantVisualColors: ColorClusterStat[] = [...colorMap.entries()]
    .map(([hex, entry]) => ({
      hex,
      assetCount: entry.assetIds.size,
      avgCoverage: Math.round(entry.totalCov / Math.max(1, entry.assetIds.size)),
      weight: entry.weight,
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8);

  const largestFiles = [...active]
    .sort((a, b) => b.sizeBytes - a.sizeBytes)
    .slice(0, 6);

  const recentFiles = [...active]
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, 6);

  return {
    totalActive,
    totalTrashed,
    totalSizeBytes,
    averageSizeBytes,
    unsortedCount,
    duplicateItemsCount,
    duplicateGroupsCount,
    duplicateWastedBytes,
    ratedCount,
    averageRating,
    taggedCount,
    uniqueTagsCount,
    notesCount,
    ocrIndexedCount,
    annotatedCount,
    organizedCount,
    totalAudioCount,
    totalVideoCount,
    totalAudioDurationSec,
    totalVideoDurationSec,
    totalMediaDurationSec,
    totalImageMegapixels,
    totalFacesDetected,
    lastWeekAddedCount,
    lastWeekUsedCount,
    oldestCreatedAt,
    newestCreatedAt,
    byKind,
    byExtension,
    distinctExtensionCount: extMap.size,
    byFolder,
    ratingDistribution,
    sizeBuckets,
    topTags,
    dominantVisualColors,
    largestFiles,
    recentFiles,
  };
}
