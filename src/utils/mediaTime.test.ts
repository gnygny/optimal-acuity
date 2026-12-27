import test from 'node:test';
import assert from 'node:assert/strict';
import { clampProgress, formatMediaTime } from './mediaTime';

test('formatMediaTime formats seconds into mm:ss cleanly', () => {
  assert.equal(formatMediaTime(0), '0:00');
  assert.equal(formatMediaTime(9), '0:09');
  assert.equal(formatMediaTime(42), '0:42');
  assert.equal(formatMediaTime(125.9), '2:05');
  assert.equal(formatMediaTime(-5), '0:00');
  assert.equal(formatMediaTime(Number.NaN), '0:00');
});

test('clampProgress keeps seek times within valid duration bounds', () => {
  assert.equal(clampProgress(-3, 42), 0);
  assert.equal(clampProgress(18, 42), 18);
  assert.equal(clampProgress(90, 42), 42);
  assert.equal(clampProgress(10, 0), 0);
});
