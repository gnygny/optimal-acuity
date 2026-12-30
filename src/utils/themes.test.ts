import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_THEMES,
  DEFAULT_PLASMA_SETTINGS,
  DEFAULT_THEME_ID,
  DEFAULT_TRANSPARENCY_SETTINGS,
  TRANSPARENCY_PRESETS,
  buildPlasmaPreviewGradient,
  buildThemeCssVars,
  contrastForeground,
  filterThemes,
  getThemeById,
  hexToRgbTuple,
  sanitizePlasmaSettings,
  sanitizeTransparencySettings,
} from './themes';

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

test('catalog contains exactly 60 unique themes with valid hex colors', () => {
  assert.equal(COLOR_THEMES.length, 60);
  const ids = new Set(COLOR_THEMES.map((t) => t.id));
  assert.equal(ids.size, 60);

  for (const theme of COLOR_THEMES) {
    assert.match(theme.lightAccent, HEX_RE, `${theme.id} lightAccent`);
    assert.match(theme.lightAccentHover, HEX_RE, `${theme.id} lightAccentHover`);
    assert.match(theme.darkAccent, HEX_RE, `${theme.id} darkAccent`);
    assert.match(theme.darkAccentHover, HEX_RE, `${theme.id} darkAccentHover`);
    assert.equal(theme.plasmaLight.length, 4);
    assert.equal(theme.plasmaDark.length, 4);
    for (const c of [...theme.plasmaLight, ...theme.plasmaDark]) {
      assert.match(c, HEX_RE, `${theme.id} plasma stop ${c}`);
    }
  }
});

test('all 6 families contain 8 themes each plus 20 abstract themes', () => {
  const counts = new Map<string, number>();
  for (const t of COLOR_THEMES) {
    counts.set(t.family, (counts.get(t.family) ?? 0) + 1);
  }
  assert.equal(counts.size, 6);
  for (const [family, count] of counts.entries()) {
    assert.equal(count, family === 'abstract' ? 20 : 8, `${family} count`);
  }
});

test('getThemeById returns matching theme and falls back to pine', () => {
  assert.equal(getThemeById('indigo').name, 'Indigo');
  assert.equal(getThemeById('chroma_veil').name, 'Chroma Veil');
  assert.equal(getThemeById('missing-id').id, DEFAULT_THEME_ID);
  assert.equal(getThemeById(undefined).id, DEFAULT_THEME_ID);
});

test('filterThemes narrows by family and localized query', () => {
  assert.equal(filterThemes(COLOR_THEMES, 'all', '').length, 60);
  assert.equal(filterThemes(COLOR_THEMES, 'twilight', '').length, 8);
  assert.equal(filterThemes(COLOR_THEMES, 'abstract', '').length, 20);
  const matches = filterThemes(COLOR_THEMES, 'all', 'indigo');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, 'indigo');
  assert.equal(filterThemes(COLOR_THEMES, 'ocean', 'crépuscule').length, 0);
  assert.equal(filterThemes(COLOR_THEMES, 'all', 'braise').length, 8);
  assert.equal(filterThemes(COLOR_THEMES, 'all', 'abstrait').length, 20);
});

test('hexToRgbTuple and contrastForeground maintain legibility', () => {
  assert.deepEqual(hexToRgbTuple('#2B5F56'), [43, 95, 86]);
  assert.equal(contrastForeground('#2B5F56'), '#FFFFFF');
  assert.equal(contrastForeground('#DCE2EC'), '#0F1012');
  assert.equal(contrastForeground('#F5B867'), '#0F1012');
});

test('sanitizePlasmaSettings clamps ranges and handles invalid payloads', () => {
  assert.deepEqual(sanitizePlasmaSettings(null), DEFAULT_PLASMA_SETTINGS);
  const clamped = sanitizePlasmaSettings({
    enabled: false,
    style: 'unknown',
    intensity: 240,
    speed: 0.01,
    paused: true,
  });
  assert.equal(clamped.enabled, false);
  assert.equal(clamped.style, DEFAULT_PLASMA_SETTINGS.style);
  assert.equal(clamped.intensity, 100);
  assert.equal(clamped.speed, 0.3);
  assert.equal(clamped.paused, true);
});

test('buildThemeCssVars emits dark/light accents and zero opacity when plasma disabled', () => {
  const theme = getThemeById('crimson');
  const lightVars = buildThemeCssVars(theme, false, {
    ...DEFAULT_PLASMA_SETTINGS,
    enabled: true,
    intensity: 50,
    speed: 2,
  });
  assert.equal(lightVars['--theme-accent'], theme.lightAccent);
  assert.equal(lightVars['--plasma-c1'], theme.plasmaLight[0]);
  assert.equal(lightVars['--plasma-duration'], '13s');
  assert.ok(Number(lightVars['--plasma-opacity']) > 0);

  const darkOffVars = buildThemeCssVars(theme, true, {
    ...DEFAULT_PLASMA_SETTINGS,
    enabled: false,
  });
  assert.equal(darkOffVars['--theme-accent'], theme.darkAccent);
  assert.equal(darkOffVars['--plasma-c1'], theme.plasmaDark[0]);
  assert.equal(darkOffVars['--plasma-opacity'], '0');

  const preview = buildPlasmaPreviewGradient(theme, true);
  assert.ok(preview.includes('radial-gradient'));
  assert.ok(preview.includes(theme.darkAccent));
});

test('sanitizeTransparencySettings clamps bounds and defaults safely', () => {
  assert.deepEqual(sanitizeTransparencySettings(null), DEFAULT_TRANSPARENCY_SETTINGS);
  const res = sanitizeTransparencySettings({
    enabled: true,
    preset: 'bogus',
    canvasOpacity: -20,
    surfaceOpacity: 150,
    blurPx: 99,
    showCheckerPreview: false,
  });
  assert.equal(res.enabled, true);
  assert.equal(res.preset, DEFAULT_TRANSPARENCY_SETTINGS.preset);
  assert.equal(res.canvasOpacity, 0);
  assert.equal(res.surfaceOpacity, 100);
  assert.equal(res.blurPx, 28);
  assert.equal(res.showCheckerPreview, false);
});

test('buildThemeCssVars outputs customizable transparency and glass blur vars', () => {
  const theme = getThemeById('pine');
  const clearVars = buildThemeCssVars(theme, true, DEFAULT_PLASMA_SETTINGS, {
    enabled: true,
    preset: 'clear',
    ...TRANSPARENCY_PRESETS.clear,
    showCheckerPreview: false,
  });
  assert.equal(clearVars['--app-canvas-bg'], 'rgba(15, 16, 18, 0)');
  assert.equal(clearVars['--app-sidebar-bg'], 'rgba(20, 22, 25, 0.24)');
  assert.equal(clearVars['--app-surface-blur'], '6px');

  const opaqueVars = buildThemeCssVars(theme, false, { ...DEFAULT_PLASMA_SETTINGS, enabled: false }, {
    ...DEFAULT_TRANSPARENCY_SETTINGS,
    enabled: false,
  });
  assert.equal(opaqueVars['--app-canvas-bg'], 'rgba(246, 245, 241, 1)');
  assert.equal(opaqueVars['--app-surface-bg'], 'rgba(255, 255, 255, 1)');
  assert.equal(opaqueVars['--app-surface-blur'], '0px');
});
