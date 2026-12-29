import assert from 'node:assert/strict';
import test from 'node:test';
import type { AssetItem, TagGroup } from '../types.ts';
import { matchesAssetQuery, parseDurationSec } from './searchParser.ts';
import {
  applyBatchRename,
  buildWebsiteAsset,
  createAssetStack,
  createHistorySnapshot,
  diffHistorySnapshot,
  dissolveStack,
  mergeDuplicateGroup,
  restoreHistorySnapshot,
  unstackAsset,
} from './sootyFeatures.ts';

const NOW = 1_735_500_000_000;
const DAY = 86_400_000;

const sampleAssets: AssetItem[] = [
  {
    id: 'a1',
    name: 'IMG_4044.jpg',
    ext: 'jpg',
    kind: 'image',
    sizeBytes: 2_000_000,
    width: 4000,
    height: 3000,
    rating: 5,
    tags: ['poster', 'seaside'],
    folderId: 'f1',
    trashed: false,
    createdAt: NOW - 2 * DAY,
    lastUsedAt: NOW - DAY,
    notes: 'Warm dusk cover',
    ocrText: 'Paris Atelier',
    sha256: 'dup-1',
    colors: [{ hex: '#2B5F56', coverage: 40 }],
    annotations: [{ id: 'r1', x: 10, y: 20, label: 'cat' }],
    exif: { camera: 'Canon R5', iso: 800 },
    customFields: {},
  },
  {
    id: 'a2',
    name: 'IMG_4044_copy.jpg',
    ext: 'jpg',
    kind: 'image',
    sizeBytes: 2_000_000,
    width: 1080,
    height: 1920,
    rating: 3,
    tags: ['draft', 'paris'],
    folderId: null,
    trashed: false,
    createdAt: NOW - 20 * DAY,
    lastUsedAt: NOW - 2 * DAY,
    notes: 'Extra note',
    sha256: 'dup-1',
    colors: [],
    annotations: [],
    customFields: {},
  },
  {
    id: 'a3',
    name: 'tide.mp4',
    ext: 'mp4',
    kind: 'video',
    sizeBytes: 15_000_000,
    durationSec: 42,
    rating: 4,
    tags: ['coast'],
    folderId: 'f1',
    trashed: false,
    createdAt: NOW - 4 * DAY,
    lastUsedAt: NOW - DAY,
    notes: '',
    sha256: 'uniq-3',
    colors: [],
    annotations: [],
    customFields: {},
  },
];

const tagGroups: TagGroup[] = [
  { id: 'tg1', name: 'Places', color: '#2B5F56', tags: ['seaside', 'paris'] },
];

test('parseDurationSec handles seconds, minutes, and mm:ss', () => {
  assert.equal(parseDurationSec('42s'), 42);
  assert.equal(parseDurationSec('1m'), 60);
  assert.equal(parseDurationSec('1:30'), 90);
});

test('extended search syntax handles shape, width, duration, has, region, camera, iso, wildcard, regex, range, and taggroup', () => {
  const fn = { f1: 'Editorial' };
  const opts = { tagGroups, now: NOW };

  assert.equal(matchesAssetQuery(sampleAssets[0], 'shape:landscape', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[1], 'shape:portrait', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'width:>3000', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'size:1mb..3mb', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[2], 'duration:30s..1m', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'has:region has:note has:ocr', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[2], '-has:note', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'region:cat', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'camera:R5 iso:>=400', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'tag:post*', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'name:/^IMG_\\d+/', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'added:7d', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[1], 'added:7d', fn, null, opts), false);
  assert.equal(matchesAssetQuery(sampleAssets[0], 'taggroup:Places', fn, null, opts), true);
  assert.equal(matchesAssetQuery(sampleAssets[2], 'taggroup:Places', fn, null, opts), false);
  assert.equal(matchesAssetQuery(sampleAssets[2], 'poster | coast', fn, null, opts), true);
});

test('applyBatchRename supports number, replace, add, and fields modes while saving originalName', () => {
  const num = applyBatchRename(sampleAssets, ['a1', 'a3'], { mode: 'number', baseName: 'hero', start: 1 });
  assert.equal(num[0].name, 'hero-01.jpg');
  assert.equal(num[0].originalName, 'IMG_4044.jpg');
  assert.equal(num[2].name, 'hero-02.mp4');

  const rep = applyBatchRename(sampleAssets, ['a1'], { mode: 'replace', find: 'IMG_', withText: 'SCAN_' });
  assert.equal(rep[0].name, 'SCAN_4044.jpg');

  const add = applyBatchRename(sampleAssets, ['a3'], { mode: 'add', prefix: '2026-', suffix: '-final' });
  assert.equal(add[2].name, '2026-tide-final.mp4');

  const fld = applyBatchRename(sampleAssets, ['a1'], { mode: 'fields', template: '{camera}-{number}' });
  assert.equal(fld[0].name, 'Canon-R5-01.jpg');
});

test('createAssetStack, unstackAsset, and dissolveStack manage covers cleanly', () => {
  const stacked = createAssetStack(sampleAssets, ['a1', 'a2'], 'stk-1');
  assert.equal(stacked[0].stackId, 'stk-1');
  assert.equal(stacked[0].isStackCover, true);
  assert.equal(stacked[1].isStackCover, false);

  const afterUnstack = unstackAsset(stacked, 'a1');
  assert.equal(afterUnstack[0].stackId, null);
  assert.equal(afterUnstack[1].stackId, null); // single leftover auto-unstacks

  const dissolved = dissolveStack(stacked, 'stk-1');
  assert.equal(dissolved.every((a) => !a.stackId), true);
});

test('mergeDuplicateGroup merges tags/notes/rating and trashes redundant copies', () => {
  const merged = mergeDuplicateGroup(sampleAssets, 'a1', ['a1', 'a2']);
  assert.equal(merged[0].trashed, false);
  assert.equal(merged[1].trashed, true);
  assert.ok(merged[0].tags.includes('draft'));
  assert.ok(merged[0].notes.includes('Extra note'));
  assert.equal(merged[0].rating, 5);
});

test('history snapshot captures, diffs, and restores metadata without deleting newer assets', () => {
  const snap = createHistorySnapshot(sampleAssets.slice(0, 2), 'Morning', NOW);
  const mutated = sampleAssets.map((a) => (a.id === 'a1' ? { ...a, rating: 1, tags: [] } : a));
  assert.equal(diffHistorySnapshot(mutated, snap), 1);

  const restored = restoreHistorySnapshot(mutated, snap);
  assert.equal(restored[0].rating, 5);
  assert.deepEqual(restored[0].tags, ['poster', 'seaside']);
  assert.equal(restored[2].id, 'a3'); // newer item kept untouched
});

test('buildWebsiteAsset rejects dangerous protocols and builds valid web bookmark', () => {
  assert.equal(buildWebsiteAsset('javascript:alert(1)'), null);
  const item = buildWebsiteAsset('https://halden.atelier/work', { title: 'Halden', now: NOW });
  assert.ok(item);
  assert.equal(item.kind, 'web');
  assert.equal(item.webMeta?.domain, 'halden.atelier');
  assert.equal(item.sourceUrl, 'https://halden.atelier/work');
});
