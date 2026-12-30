import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MASONRY_STYLE,
  MASONRY_STYLES,
  getMasonryCardBasis,
  sanitizeMasonryStyle,
} from './masonryStyles';

test('contains exactly 10 unique Masonry layout styles', () => {
  assert.equal(MASONRY_STYLES.length, 10);
  const ids = new Set(MASONRY_STYLES.map((s) => s.id));
  assert.equal(ids.size, 10);
  assert.equal(DEFAULT_MASONRY_STYLE, 'editorial');
});

test('sanitizeMasonryStyle falls back safely', () => {
  assert.equal(sanitizeMasonryStyle('mosaic'), 'mosaic');
  assert.equal(sanitizeMasonryStyle('polaroid'), 'polaroid');
  assert.equal(sanitizeMasonryStyle('unknown-style'), DEFAULT_MASONRY_STYLE);
  assert.equal(sanitizeMasonryStyle(null), DEFAULT_MASONRY_STYLE);
});

test('getMasonryCardBasis produces responsive flex styles for all 10 presets', () => {
  for (const style of MASONRY_STYLES) {
    const first = getMasonryCardBasis(style.id, 0, 'normal');
    assert.ok(first.flexBasis.endsWith('px'), `${style.id} basis`);
    assert.ok(first.flexGrow >= 0, `${style.id} grow`);
  }
  const hero = getMasonryCardBasis('spotlight', 0, 'normal');
  const next = getMasonryCardBasis('spotlight', 1, 'normal');
  assert.ok(hero.flexGrow > next.flexGrow);
});
