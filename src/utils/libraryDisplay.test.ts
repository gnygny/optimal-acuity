import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DISPLAY_PREFS,
  getAssetAspectClass,
  getGridColumnsClass,
  getMasonryColumnsClass,
  groupAssetsByTimeline,
  resolveLayout,
  sanitizeDisplayPrefs,
  shouldShowCardPalette,
} from './libraryDisplay.ts';
import type { AssetItem } from '../types.ts';

function makeAsset(overrides: Partial<AssetItem>): AssetItem {
  return {
    id: 'a-1',
    name: 'sample.jpg',
    ext: 'jpg',
    kind: 'image',
    sizeBytes: 1024,
    rating: 4,
    tags: ['design'],
    folderId: null,
    trashed: false,
    createdAt: 0,
    lastUsedAt: 0,
    notes: '',
    sha256: 'abc',
    colors: [{ hex: '#2B5F56', coverage: 60 }],
    annotations: [],
    customFields: {},
    ...overrides,
  };
}

test('sanitizeDisplayPrefs and resolveLayout fallback cleanly on invalid values', () => {
  const clean = sanitizeDisplayPrefs({ tileSize: 'huge', aspect: '99/1', showTags: true });
  assert.equal(clean.tileSize, DEFAULT_DISPLAY_PREFS.tileSize);
  assert.equal(clean.aspect, DEFAULT_DISPLAY_PREFS.aspect);
  assert.equal(clean.showTags, true);
  assert.equal(resolveLayout('timeline'), 'timeline');
  assert.equal(resolveLayout('contact'), 'contact');
  assert.equal(resolveLayout('unknown'), 'masonry');
});

test('getAssetAspectClass adapts proportions for masonry vs grid vs contact', () => {
  const portrait = makeAsset({ width: 800, height: 1200 });
  const landscape = makeAsset({ width: 1920, height: 1080 });
  assert.equal(getAssetAspectClass(portrait, 'masonry', 'auto'), 'aspect-[3/4]');
  assert.equal(getAssetAspectClass(landscape, 'masonry', 'auto'), 'aspect-[16/10]');
  assert.equal(getAssetAspectClass(portrait, 'contact', 'auto'), 'aspect-square');
  assert.equal(getAssetAspectClass(portrait, 'grid', '16/10'), 'aspect-[16/10]');
  assert.equal(getAssetAspectClass(landscape, 'masonry', '1/1'), 'aspect-square');
});

test('column class builders honor compact/normal/large density', () => {
  assert.match(getGridColumnsClass('contact', 'compact'), /xl:grid-cols-8/);
  assert.match(getGridColumnsClass('grid', 'large'), /lg:grid-cols-3/);
  assert.match(getMasonryColumnsClass('compact'), /xl:columns-6/);
  assert.match(getMasonryColumnsClass('normal'), /lg:columns-4/);
});

test('groupAssetsByTimeline buckets assets chronologically and omits empty groups', () => {
  const now = 1_700_000_000_000;
  const day = 86_400_000;
  const groups = groupAssetsByTimeline(
    [
      makeAsset({ id: 't', lastUsedAt: now - 1000 }),
      makeAsset({ id: 'w', lastUsedAt: now - day * 3 }),
      makeAsset({ id: 'o', lastUsedAt: now - day * 90 }),
    ],
    'fr',
    now
  );
  assert.deepEqual(
    groups.map((g) => g.key),
    ['today', 'week', 'older']
  );
  assert.equal(groups[0].label, 'Aujourd’hui');
  assert.equal(groups[2].label, 'Archives');
});

test('shouldShowCardPalette strictly hides color palettes for audio and video assets', () => {
  assert.equal(shouldShowCardPalette(makeAsset({ kind: 'image' }), true), true);
  assert.equal(shouldShowCardPalette(makeAsset({ kind: 'image' }), false), false);
  assert.equal(shouldShowCardPalette(makeAsset({ kind: 'audio' }), true), false);
  assert.equal(shouldShowCardPalette(makeAsset({ kind: 'video' }), true), false);
});
