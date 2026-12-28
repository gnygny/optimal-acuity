import assert from 'node:assert/strict';
import test from 'node:test';
import {
  binToFrequencyHz,
  buildCardSpectrumData,
  buildEnvelopeBars,
  computePeakMetrics,
  pointerXToRatio,
  sampleLogFrequencyBins,
} from './audioSpectrum.ts';

test('pointerXToRatio clamps outside bounds and handles zero width', () => {
  assert.equal(pointerXToRatio(150, 100, 200), 0.25);
  assert.equal(pointerXToRatio(50, 100, 200), 0);
  assert.equal(pointerXToRatio(450, 100, 200), 1);
  assert.equal(pointerXToRatio(120, 100, 0), 0);
});

test('buildEnvelopeBars is deterministic and bounded between 0.14 and 0.98', () => {
  const a = buildEnvelopeBars('rain-on-tin.wav', 72);
  const b = buildEnvelopeBars('rain-on-tin.wav', 72);
  assert.equal(a.length, 72);
  assert.deepEqual(a, b);
  for (const val of a) {
    assert.ok(val >= 0.14 && val <= 0.98, `out of bounds: ${val}`);
  }
});

test('binToFrequencyHz scales monotonically across perceptual audio range', () => {
  const low = binToFrequencyHz(0, 64, 48000);
  const mid = binToFrequencyHz(32, 64, 48000);
  const high = binToFrequencyHz(63, 64, 48000);
  assert.ok(low >= 28 && low <= 32);
  assert.ok(mid > low && mid < high);
  assert.ok(high >= 15900 && high <= 16000);
});

test('sampleLogFrequencyBins maps FFT energy into normalized display bins', () => {
  const fft = new Uint8Array(128).fill(0);
  fft[2] = 255; // low-end energy
  fft[40] = 180; // upper-mid energy
  const bins = sampleLogFrequencyBins(fft, 48, 48000);
  assert.equal(bins.length, 48);
  assert.ok(Math.max(...bins) > 0.6);
  assert.ok(bins.every((v) => v >= 0 && v <= 1));
});

test('computePeakMetrics returns -60 dBFS on silence and reports peak Hz', () => {
  const silent = new Uint8Array(128).fill(0);
  assert.deepEqual(computePeakMetrics(silent, 48000), { peakHz: 0, dbFs: -60 });

  const tone = new Uint8Array(128).fill(10);
  tone[10] = 240;
  const metrics = computePeakMetrics(tone, 48000);
  assert.ok(metrics.peakHz > 1500 && metrics.peakHz < 2200);
  assert.ok(metrics.dbFs > -40 && metrics.dbFs <= 0);
});

test('buildCardSpectrumData returns deterministic bounded bars and valid SVG paths', () => {
  const a = buildCardSpectrumData('rain-on-tin.wav', 52);
  const b = buildCardSpectrumData('rain-on-tin.wav', 52);
  const other = buildCardSpectrumData('atelier-drone.flac', 52);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.bars, other.bars);
  assert.equal(a.bars.length, 52);
  assert.equal(a.peakHolds.length, 52);
  assert.ok(a.bars.every((v) => v >= 0.1 && v <= 0.96));
  assert.ok(a.peakHolds.every((v, i) => v >= a.bars[i] && v <= 0.99));
  assert.ok(a.curvePath.startsWith('M ') && a.curvePath.includes(' Q '));
  assert.ok(a.areaPath.endsWith(' Z'));
});
