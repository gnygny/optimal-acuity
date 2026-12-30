import React, { useMemo, useState } from 'react';
import { Check, Moon, Pause, Play, RotateCcw, Search, Shuffle, Sun, X } from 'lucide-react';
import {
  COLOR_THEMES,
  DEFAULT_PLASMA_SETTINGS,
  DEFAULT_THEME_ID,
  DEFAULT_TRANSPARENCY_SETTINGS,
  THEME_FAMILY_LABELS,
  TRANSPARENCY_PRESETS,
  buildPlasmaPreviewGradient,
  filterThemes,
  getThemeById,
  type PlasmaSettings,
  type PlasmaStyle,
  type ThemeFamily,
  type TransparencyPreset,
  type TransparencySettings,
} from '../utils/themes';
import type { LocaleCode } from '../types';

interface ThemePanelProps {
  themeId: string;
  darkMode: boolean;
  plasma: PlasmaSettings;
  transparency: TransparencySettings;
  locale: LocaleCode;
  compact?: boolean;
  onSelectTheme: (id: string) => void;
  onToggleDarkMode: () => void;
  onUpdatePlasma: (patch: Partial<PlasmaSettings>) => void;
  onUpdateTransparency: (patch: Partial<TransparencySettings>) => void;
  onResetAppearance: () => void;
  onClose?: () => void;
}

const FAMILIES: (ThemeFamily | 'all')[] = [
  'all',
  'atelier',
  'ocean',
  'botanical',
  'twilight',
  'ember',
  'abstract',
];
const PLASMA_STYLES: { id: PlasmaStyle; fr: string; en: string }[] = [
  { id: 'aurora', fr: 'Aurore', en: 'Aurora' },
  { id: 'drift', fr: 'Dérive', en: 'Drift' },
  { id: 'prism', fr: 'Prisme', en: 'Prism' },
];
const TRANSPARENCY_MODES: { id: TransparencyPreset; fr: string; en: string }[] = [
  { id: 'solid', fr: 'Solide', en: 'Solid' },
  { id: 'frosted', fr: 'Verre', en: 'Frosted' },
  { id: 'crystal', fr: 'Cristal', en: 'Crystal' },
  { id: 'clear', fr: 'Clair', en: 'Clear' },
];

export const ThemePanel: React.FC<ThemePanelProps> = ({
  themeId,
  darkMode,
  plasma,
  transparency,
  locale,
  compact = false,
  onSelectTheme,
  onToggleDarkMode,
  onUpdatePlasma,
  onUpdateTransparency,
  onResetAppearance,
  onClose,
}) => {
  const isFr = locale === 'fr';
  const [family, setFamily] = useState<ThemeFamily | 'all'>('all');
  const [query, setQuery] = useState('');

  const activeTheme = useMemo(() => getThemeById(themeId), [themeId]);
  const visibleThemes = useMemo(
    () => filterThemes(COLOR_THEMES, family, query),
    [family, query]
  );

  const handleRandomTheme = () => {
    const others = COLOR_THEMES.filter((t) => t.id !== themeId);
    const pick = others[Math.floor(Math.random() * others.length)] ?? COLOR_THEMES[0];
    onSelectTheme(pick.id);
  };

  const applyTransparencyPreset = (preset: TransparencyPreset) => {
    const vals = TRANSPARENCY_PRESETS[preset];
    onUpdateTransparency({
      enabled: preset !== 'solid',
      preset,
      ...vals,
    });
  };

  const isDefault =
    themeId === DEFAULT_THEME_ID &&
    plasma.enabled === DEFAULT_PLASMA_SETTINGS.enabled &&
    plasma.style === DEFAULT_PLASMA_SETTINGS.style &&
    plasma.intensity === DEFAULT_PLASMA_SETTINGS.intensity &&
    plasma.speed === DEFAULT_PLASMA_SETTINGS.speed &&
    plasma.paused === DEFAULT_PLASMA_SETTINGS.paused &&
    transparency.enabled === DEFAULT_TRANSPARENCY_SETTINGS.enabled &&
    transparency.canvasOpacity === DEFAULT_TRANSPARENCY_SETTINGS.canvasOpacity &&
    transparency.surfaceOpacity === DEFAULT_TRANSPARENCY_SETTINGS.surfaceOpacity &&
    transparency.blurPx === DEFAULT_TRANSPARENCY_SETTINGS.blurPx;

  return (
    <div className={compact ? 'flex h-full flex-col' : 'space-y-5'}>
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-3 ${
          compact ? 'border-b border-[#E4E0D7] px-5 py-4 dark:border-[#262930]' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Thèmes & fond plasma' : 'Themes & plasma backdrop'}
            </h2>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
            {isFr
              ? `${COLOR_THEMES.length} thèmes · 6 familles`
              : `${COLOR_THEMES.length} themes · 6 families`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? (isFr ? 'Passer en mode clair' : 'Switch to light mode') : (isFr ? 'Passer en mode sombre' : 'Switch to dark mode')}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E4E0D7] bg-white/80 px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-[#262930] dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{darkMode ? (isFr ? 'Clair' : 'Light') : (isFr ? 'Sombre' : 'Dark')}</span>
          </button>
          <button
            type="button"
            onClick={handleRandomTheme}
            title={isFr ? 'Thème aléatoire' : 'Random theme'}
            aria-label={isFr ? 'Choisir un thème aléatoire' : 'Pick random theme'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E0D7] bg-white/80 text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-[#262930] dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Shuffle className="h-3.5 w-3.5" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={isFr ? 'Fermer le sélecteur de thèmes' : 'Close theme picker'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable body in drawer mode */}
      <div className={compact ? 'flex-1 space-y-5 overflow-y-auto px-5 py-4' : 'space-y-5'}>
        {/* Plasma Gradient Controls */}
        <section
          aria-label={isFr ? 'Réglages du fond plasma' : 'Plasma background controls'}
          className="space-y-3.5 border-b border-[#E4E0D7] pb-5 dark:border-[#262930]"
        >
          {/* Live mini plasma banner */}
          <div
            className="relative h-16 w-full overflow-hidden rounded-lg border border-black/10 dark:border-white/10"
            style={{ background: buildPlasmaPreviewGradient(activeTheme, darkMode) }}
          >
            <div className="absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/45 via-black/10 to-transparent px-3 py-2 text-white">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold leading-tight">{activeTheme.name}</div>
                <div className="font-mono text-[10px] opacity-85 tabular-nums">
                  {darkMode ? activeTheme.darkAccent : activeTheme.lightAccent}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {(darkMode ? activeTheme.plasmaDark : activeTheme.plasmaLight).map((hex, i) => (
                  <span
                    key={`${hex}-${i}`}
                    title={hex}
                    className="h-3.5 w-3.5 rounded-full ring-1 ring-white/50"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
              <input
                type="checkbox"
                checked={plasma.enabled}
                onChange={(e) => onUpdatePlasma({ enabled: e.target.checked })}
                className="h-4 w-4 rounded accent-accent"
              />
              <span>{isFr ? 'Fond dégradé plasma' : 'Plasma gradient background'}</span>
            </label>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!plasma.enabled}
                onClick={() => onUpdatePlasma({ paused: !plasma.paused })}
                aria-label={plasma.paused ? (isFr ? 'Reprendre l’animation plasma' : 'Resume plasma animation') : (isFr ? 'Mettre en pause l’animation plasma' : 'Pause plasma animation')}
                className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D7] px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-[#262930] dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {plasma.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                <span>{plasma.paused ? (isFr ? 'Lire' : 'Play') : 'Pause'}</span>
              </button>
              {!isDefault && (
                <button
                  type="button"
                  onClick={onResetAppearance}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{isFr ? 'Défaut' : 'Reset'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Style segmented buttons */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {isFr ? 'Style' : 'Style'}
            </span>
            <div className="inline-flex rounded-md border border-[#E4E0D7] bg-zinc-100/80 p-0.5 dark:border-[#262930] dark:bg-zinc-900/80">
              {PLASMA_STYLES.map((s) => {
                const active = plasma.style === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!plasma.enabled}
                    aria-pressed={active}
                    onClick={() => onUpdatePlasma({ style: s.id })}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap disabled:opacity-45 ${
                      active
                        ? 'bg-accent text-accent-fg shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {isFr ? s.fr : s.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Plasma Sliders */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                <span>{isFr ? 'Intensité' : 'Intensity'}</span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {plasma.intensity}%
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                disabled={!plasma.enabled}
                aria-label={isFr ? 'Intensité du plasma' : 'Plasma intensity'}
                value={plasma.intensity}
                onChange={(e) => onUpdatePlasma({ intensity: Number(e.target.value) })}
                className="w-full accent-accent disabled:opacity-45"
              />
            </label>

            <label className="space-y-1">
              <span className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                <span>{isFr ? 'Vitesse' : 'Speed'}</span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {plasma.speed.toFixed(1)}×
                </span>
              </span>
              <input
                type="range"
                min={0.3}
                max={2}
                step={0.1}
                disabled={!plasma.enabled || plasma.paused}
                aria-label={isFr ? 'Vitesse du plasma' : 'Plasma speed'}
                value={plasma.speed}
                onChange={(e) => onUpdatePlasma({ speed: Number(e.target.value) })}
                className="w-full accent-accent disabled:opacity-45"
              />
            </label>
          </div>
        </section>

        {/* Customizable Transparent Background Controls */}
        <section
          aria-label={isFr ? 'Réglages de transparence' : 'Background transparency controls'}
          className="space-y-3.5 border-b border-[#E4E0D7] pb-5 dark:border-[#262930]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
              <input
                type="checkbox"
                checked={transparency.enabled}
                onChange={(e) =>
                  onUpdateTransparency({
                    enabled: e.target.checked,
                    preset: e.target.checked
                      ? transparency.preset === 'solid'
                        ? 'frosted'
                        : transparency.preset
                      : 'solid',
                  })
                }
                className="h-4 w-4 rounded accent-accent"
              />
              <span>{isFr ? 'Fond transparent personnalisable' : 'Transparent background'}</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <input
                type="checkbox"
                disabled={!transparency.enabled}
                checked={transparency.showCheckerPreview}
                onChange={(e) => onUpdateTransparency({ showCheckerPreview: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-accent disabled:opacity-45"
              />
              <span>{isFr ? 'Aperçu damier' : 'Grid preview'}</span>
            </label>
          </div>

          {/* Preset selector */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {isFr ? 'Préréglage' : 'Preset'}
            </span>
            <div className="inline-flex rounded-md border border-[#E4E0D7] bg-zinc-100/80 p-0.5 dark:border-[#262930] dark:bg-zinc-900/80">
              {TRANSPARENCY_MODES.map((m) => {
                const active =
                  (m.id === 'solid' && !transparency.enabled) ||
                  (transparency.enabled && transparency.preset === m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyTransparencyPreset(m.id)}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-accent text-accent-fg shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {isFr ? m.fr : m.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                <span>{isFr ? 'Opacité du fond' : 'Canvas opacity'}</span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {transparency.enabled ? `${transparency.canvasOpacity}%` : '100%'}
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                disabled={!transparency.enabled}
                aria-label={isFr ? 'Opacité du fond' : 'Canvas opacity'}
                value={transparency.canvasOpacity}
                onChange={(e) =>
                  onUpdateTransparency({ canvasOpacity: Number(e.target.value) })
                }
                className="w-full accent-accent disabled:opacity-45"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                  <span>{isFr ? 'Opacité panneaux' : 'Surface opacity'}</span>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-900 dark:text-zinc-100">
                    {transparency.enabled ? `${transparency.surfaceOpacity}%` : '100%'}
                  </span>
                </span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={2}
                  disabled={!transparency.enabled}
                  aria-label={isFr ? 'Opacité des panneaux' : 'Surface opacity'}
                  value={transparency.surfaceOpacity}
                  onChange={(e) =>
                    onUpdateTransparency({ surfaceOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-accent disabled:opacity-45"
                />
              </label>

              <label className="space-y-1">
                <span className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                  <span>{isFr ? 'Flou (verre)' : 'Glass blur'}</span>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-900 dark:text-zinc-100">
                    {transparency.enabled ? `${transparency.blurPx} px` : '0 px'}
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={28}
                  step={1}
                  disabled={!transparency.enabled}
                  aria-label={isFr ? 'Flou d’arrière-plan' : 'Backdrop blur'}
                  value={transparency.blurPx}
                  onChange={(e) =>
                    onUpdateTransparency({ blurPx: Number(e.target.value) })
                  }
                  className="w-full accent-accent disabled:opacity-45"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Search & Family Filter */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isFr ? 'Rechercher un thème (ex. Indigo, Cobalt, Coral)…' : 'Search themes (e.g. Indigo, Cobalt, Coral)…'}
              aria-label={isFr ? 'Rechercher un thème' : 'Search color themes'}
              className="w-full rounded-md border border-[#E4E0D7] bg-white/85 py-1.5 pl-8 pr-3 text-xs outline-none transition-colors focus:border-accent dark:border-[#262930] dark:bg-zinc-950/75"
            />
          </div>

          <div
            role="tablist"
            aria-label={isFr ? 'Filtrer par famille de couleurs' : 'Filter by color family'}
            className="flex flex-wrap items-center gap-1"
          >
            {FAMILIES.map((fam) => {
              const active = family === fam;
              return (
                <button
                  key={fam}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFamily(fam)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-accent text-accent-fg'
                      : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                  }`}
                >
                  {isFr ? THEME_FAMILY_LABELS[fam].fr : THEME_FAMILY_LABELS[fam].en}
                </button>
              );
            })}
          </div>
        </div>

        {/* 40-Theme Grid */}
        {visibleThemes.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {isFr ? 'Aucun thème ne correspond à cette recherche.' : 'No themes match this search.'}
          </p>
        ) : (
          <div
            data-testid="theme-grid"
            className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}
          >
            {visibleThemes.map((theme) => {
              const isActive = theme.id === activeTheme.id;
              const accentHex = darkMode ? theme.darkAccent : theme.lightAccent;
              return (
                <button
                  key={theme.id}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`${isFr ? 'Thème' : 'Theme'} ${theme.name}`}
                  onClick={() => onSelectTheme(theme.id)}
                  className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isActive
                      ? 'border-accent ring-1 ring-accent bg-white/95 dark:bg-zinc-900/95'
                      : 'border-[#E4E0D7] bg-white/75 hover:-translate-y-0.5 hover:border-zinc-400 dark:border-[#262930] dark:bg-zinc-900/60 dark:hover:border-zinc-600'
                  }`}
                >
                  <div
                    className="relative h-10 w-full"
                    style={{ background: buildPlasmaPreviewGradient(theme, darkMode) }}
                  >
                    <span
                      className="absolute bottom-1.5 left-1.5 h-2 w-6 rounded-full ring-1 ring-white/40"
                      style={{ backgroundColor: accentHex }}
                    />
                    {isActive && (
                      <span
                        className="absolute right-1.5 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-accent text-accent-fg shadow-xs"
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1.5 px-2 py-1.5">
                    <span className="truncate text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                      {theme.name}
                    </span>
                    <span className="shrink-0 font-mono text-[9px] text-zinc-400">
                      {isFr ? THEME_FAMILY_LABELS[theme.family].fr : THEME_FAMILY_LABELS[theme.family].en}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
