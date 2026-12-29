import assert from 'node:assert/strict';
import test from 'node:test';
import { computeLibraryStats, formatTotalDuration } from './libraryStats.ts';
import type { AssetItem, FolderItem } from '../types.ts';

const NOW = 1_735_500_000_000;
const DAY = 86_400_000;

const folders: FolderItem[] = [
  { id: 'f-photo', name: 'Photo' },
  { id: 'f-audio', name: 'Audio' },
];

const assets: AssetItem[] = [
  {
    id: 'a1',
    name: 'sunset.jpg',
    ext: 'jpg',
    kind: 'image',
    sizeBytes: 3_000_000,
    width: 4000,
    height: 3000,
    rating: 5,
    tags: ['mer', 'été'],
    folderId: 'f-photo',
    trashed: false,
    createdAt: NOW - 2 * DAY,
    lastUsedAt: NOW - 1 * DAY,
    notes: 'Belle lumière',
    ocrText: 'Plage',
    sha256: 'hash-dup',
    colors: [{ hex: '#2B5F56', coverage: 60 }],
    annotations: [{ id: 'an1', x: 50, y: 50, label: 'Horizon' }],
    facesCount: 2,
    customFields: {},
  },
  {
    id: 'a2',
    name: 'sunset-copy.jpg',
    ext: 'jpg',
    kind: 'image',
    sizeBytes: 3_000_000,
    rating: 3,
    tags: ['mer'],
    folderId: null,
    trashed: false,
    createdAt: NOW - 10 * DAY,
    lastUsedAt: NOW - 2 * DAY,
    notes: '',
    sha256: 'hash-dup',
    colors: [{ hex: '#2B5F56', coverage: 40 }],
    annotations: [],
    customFields: {},
  },
  {
    id: 'a3',
    name: 'rain.wav',
    ext: 'wav',
    kind: 'audio',
    sizeBytes: 8_000_000,
    durationSec: 65,
    rating: 4,
    tags: ['ambiant'],
    folderId: 'f-audio',
    trashed: false,
    createdAt: NOW - 3 * DAY,
    lastUsedAt: NOW - 1 * DAY,
    notes: '',
    sha256: 'hash-audio',
    colors: [{ hex: '#FF00AA', coverage: 90 }], // MUST be excluded from visual palette
    annotations: [],
    customFields: {},
  },
  {
    id: 'a4',
    name: 'clip.mp4',
    ext: 'mp4',
    kind: 'video',
    sizeBytes: 30_000_000,
    durationSec: 42,
    width: 3840,
    height: 2160,
    rating: 0,
    tags: [],
    folderId: null,
    trashed: false,
    createdAt: NOW - 12 * DAY,
    lastUsedAt: NOW - 9 * DAY,
    notes: '',
    sha256: 'hash-video',
    colors: [{ hex: '#00FF00', coverage: 100 }], // MUST be excluded from visual palette
    annotations: [],
    customFields: {},
  },
  {
    id: 'a5',
    name: 'deleted.png',
    ext: 'png',
    kind: 'image',
    sizeBytes: 1_000_000,
    rating: 1,
    tags: ['old'],
    folderId: 'f-photo',
    trashed: true,
    createdAt: NOW - 20 * DAY,
    lastUsedAt: NOW - 20 * DAY,
    notes: '',
    sha256: 'hash-trash',
    colors: [],
    annotations: [],
    customFields: {},
  },
];

test('formatTotalDuration formats seconds, minutes, and hours cleanly', () => {
  assert.equal(formatTotalDuration(45), '45s');
  assert.equal(formatTotalDuration(107), '1m 47s');
  assert.equal(formatTotalDuration(3725), '1h 02m');
});

test('computeLibraryStats aggregates totals, duplicates, media duration, and excludes trashed', () => {
  const s = computeLibraryStats(assets, folders, { now: NOW, unsortedLabel: 'Unsorted' });
  assert.equal(s.totalActive, 4);
  assert.equal(s.totalTrashed, 1);
  assert.equal(s.totalSizeBytes, 44_000_000);
  assert.equal(s.averageSizeBytes, 11_000_000);
  assert.equal(s.unsortedCount, 2);
  assert.equal(s.duplicateItemsCount, 2);
  assert.equal(s.duplicateGroupsCount, 1);
  assert.equal(s.duplicateWastedBytes, 3_000_000);
  assert.equal(s.ratedCount, 3);
  assert.equal(s.averageRating, 4);
  assert.equal(s.notesCount, 1);
  assert.equal(s.ocrIndexedCount, 1);
  assert.equal(s.annotatedCount, 1);
  assert.equal(s.totalAudioDurationSec, 65);
  assert.equal(s.totalVideoDurationSec, 42);
  assert.equal(s.totalMediaDurationSec, 107);
  assert.equal(s.totalImageMegapixels, 12);
  assert.equal(s.totalFacesDetected, 2);
  assert.equal(s.lastWeekAddedCount, 2);
  assert.equal(s.uniqueTagsCount, 3);
  assert.equal(s.distinctExtensionCount, 3);
  assert.equal(s.topTags[0].tag, 'mer');
  assert.equal(s.topTags[0].count, 2);
});

test('computeLibraryStats strictly excludes audio and video from dominantVisualColors', () => {
  const s = computeLibraryStats(assets, folders, { now: NOW });
  assert.equal(s.dominantVisualColors.length, 1);
  assert.equal(s.dominantVisualColors[0].hex, '#2B5F56');
  assert.equal(s.dominantVisualColors[0].assetCount, 2);
});

test('computeLibraryStats handles empty library gracefully', () => {
  const s = computeLibraryStats([], [], { now: NOW });
  assert.equal(s.totalActive, 0);
  assert.equal(s.averageRating, 0);
  assert.equal(s.averageSizeBytes, 0);
  assert.equal(s.oldestCreatedAt, null);
  assert.equal(s.byKind.length, 0);
  assert.equal(s.distinctExtensionCount, 0);
});
