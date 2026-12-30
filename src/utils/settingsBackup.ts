import type { LibraryDisplayPrefs, LocaleCode, ViewLayout } from '../types';
import { resolveLayout, sanitizeDisplayPrefs } from './libraryDisplay';
import {
  getThemeById,
  sanitizePlasmaSettings,
  sanitizeTransparencySettings,
  type PlasmaSettings,
  type TransparencySettings,
} from './themes';
import {
  DEFAULT_MASONRY_STYLE,
  sanitizeMasonryStyle,
  type MasonryStyleId,
} from './masonryStyles';
import { sanitizeUpdaterPrefs, type UpdaterPrefs } from './updater';

export const SETTINGS_BACKUP_FORMAT = 'optimal-acuity-settings-v1';

const VALID_LOCALES: ReadonlySet<string> = new Set<LocaleCode>([
  'fr',
  'en',
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'de',
  'es',
  'pt-BR',
  'ru',
]);

export interface AppSettingsSnapshot {
  darkMode: boolean;
  locale: LocaleCode;
  layout: ViewLayout;
  masonryStyle?: MasonryStyleId;
  themeId: string;
  plasma: PlasmaSettings;
  transparency: TransparencySettings;
  displayPrefs: LibraryDisplayPrefs;
  updaterPrefs: Pick<UpdaterPrefs, 'autoCheck' | 'installedVersionKey' | 'dismissedVersionKey'>;
}

export interface SettingsBackupEnvelope {
  format: typeof SETTINGS_BACKUP_FORMAT;
  savedAt: number;
  settings: AppSettingsSnapshot;
}

export function normalizeSettingsSnapshot(raw: Partial<AppSettingsSnapshot>): AppSettingsSnapshot {
  const locale = typeof raw.locale === 'string' && VALID_LOCALES.has(raw.locale)
    ? (raw.locale as LocaleCode)
    : 'fr';
  const updater = sanitizeUpdaterPrefs(raw.updaterPrefs);
  return {
    darkMode: Boolean(raw.darkMode),
    locale,
    layout: resolveLayout(raw.layout),
    masonryStyle: raw.masonryStyle ? sanitizeMasonryStyle(raw.masonryStyle) : DEFAULT_MASONRY_STYLE,
    themeId: typeof raw.themeId === 'string' ? getThemeById(raw.themeId).id : getThemeById('').id,
    plasma: sanitizePlasmaSettings(raw.plasma),
    transparency: sanitizeTransparencySettings(raw.transparency),
    displayPrefs: sanitizeDisplayPrefs(raw.displayPrefs),
    updaterPrefs: {
      autoCheck: updater.autoCheck,
      installedVersionKey: updater.installedVersionKey,
      dismissedVersionKey: updater.dismissedVersionKey,
    },
  };
}

export function areSettingsEqual(a: AppSettingsSnapshot, b: AppSettingsSnapshot): boolean {
  return JSON.stringify(normalizeSettingsSnapshot(a)) === JSON.stringify(normalizeSettingsSnapshot(b));
}

export function buildSettingsBackupEnvelope(
  snapshot: AppSettingsSnapshot,
  savedAt = Date.now()
): SettingsBackupEnvelope {
  return {
    format: SETTINGS_BACKUP_FORMAT,
    savedAt,
    settings: normalizeSettingsSnapshot(snapshot),
  };
}

export function parseSettingsBackupJson(
  rawJson: string
): { ok: true; envelope: SettingsBackupEnvelope } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Fichier JSON invalide.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Structure de sauvegarde invalide.' };
  }

  const candidate = parsed as Partial<SettingsBackupEnvelope>;
  if (candidate.format !== SETTINGS_BACKUP_FORMAT || !candidate.settings || typeof candidate.settings !== 'object') {
    return { ok: false, error: 'Format de réglages non reconnu (attendu : optimal-acuity-settings-v1).' };
  }

  const savedAt =
    typeof candidate.savedAt === 'number' && Number.isFinite(candidate.savedAt) && candidate.savedAt > 0
      ? candidate.savedAt
      : Date.now();

  return {
    ok: true,
    envelope: {
      format: SETTINGS_BACKUP_FORMAT,
      savedAt,
      settings: normalizeSettingsSnapshot(candidate.settings),
    },
  };
}
