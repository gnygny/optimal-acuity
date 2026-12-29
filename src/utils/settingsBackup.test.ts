import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SETTINGS_BACKUP_FORMAT,
  areSettingsEqual,
  buildSettingsBackupEnvelope,
  normalizeSettingsSnapshot,
  parseSettingsBackupJson,
} from './settingsBackup.ts';

const baseSnapshot = normalizeSettingsSnapshot({
  darkMode: true,
  locale: 'en',
  layout: 'grid',
  themeId: 'pine',
  plasma: { enabled: true, style: 'aurora', intensity: 60, speed: 1, paused: false },
  transparency: {
    enabled: true,
    preset: 'frosted',
    canvasOpacity: 82,
    surfaceOpacity: 78,
    blurPx: 14,
    showCheckerPreview: false,
  },
  displayPrefs: {
    tileSize: 'large',
    aspect: '16/10',
    showCaptions: true,
    showMeta: true,
    showTags: false,
    showPalette: true,
  },
  updaterPrefs: {
    autoCheck: false,
    installedVersionKey: 'run-5',
    dismissedVersionKey: null,
  },
});

test('buildSettingsBackupEnvelope round-trips cleanly through parseSettingsBackupJson', () => {
  const env = buildSettingsBackupEnvelope(baseSnapshot, 1735400000000);
  assert.equal(env.format, SETTINGS_BACKUP_FORMAT);
  const parsed = parseSettingsBackupJson(JSON.stringify(env));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.envelope.savedAt, 1735400000000);
    assert.equal(areSettingsEqual(parsed.envelope.settings, baseSnapshot), true);
  }
});

test('areSettingsEqual detects meaningful preference changes', () => {
  const tweaked = { ...baseSnapshot, darkMode: false };
  assert.equal(areSettingsEqual(baseSnapshot, tweaked), false);
  const same = { ...baseSnapshot };
  assert.equal(areSettingsEqual(baseSnapshot, same), true);
});

test('parseSettingsBackupJson rejects invalid JSON and unrecognized formats', () => {
  assert.equal(parseSettingsBackupJson('{broken').ok, false);
  assert.equal(parseSettingsBackupJson(JSON.stringify({ format: 'wrong', settings: {} })).ok, false);
  assert.equal(parseSettingsBackupJson('null').ok, false);
});

test('normalizeSettingsSnapshot sanitizes unknown locale, theme, and out-of-range values', () => {
  const safe = normalizeSettingsSnapshot({
    locale: 'xx-INVALID' as never,
    themeId: 'nonexistent-theme',
    layout: 'carousel' as never,
    plasma: { enabled: true, style: 'unknown' as never, intensity: 999, speed: 99, paused: false },
  });
  assert.equal(safe.locale, 'fr');
  assert.equal(safe.themeId, 'pine');
  assert.equal(safe.layout, 'masonry');
  assert.ok(safe.plasma.intensity <= 100);
});
