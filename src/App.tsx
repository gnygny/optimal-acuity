import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  ChevronRight,
  Clock,
  Copy,
  Folder,
  FolderPlus,
  Globe,
  Grid,
  HelpCircle,
  Inbox,
  Keyboard,
  Layers,
  Lock,
  Maximize2,
  Menu,
  Moon,
  Palette,
  Pencil,
  Play,
  Plug,
  Plus,
  Puzzle,
  Search,
  Settings,
  Shield,
  Sparkles,
  Square,
  Star,
  Sun,
  TerminalSquare,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActiveNavSection,
  AiConnection,
  AiPlan,
  AiSearchSettings,
  AssetItem,
  EncryptedVaultEnvelope,
  FolderItem,
  HistorySnapshot,
  LibraryDisplayPrefs,
  LibraryFilterScope,
  LocalApiConfig,
  LocaleCode,
  PluginItem,
  SettingsTab,
  SmartFolderItem,
  SortMode,
  TagGroup,
  TileSize,
  ViewLayout,
} from './types';
import { SEED_ASSETS, SEED_FOLDERS, SEED_PLUGINS, SEED_SMART_FOLDERS } from './data/seedLibrary';
import {
  findDuplicateIds,
  findSimilarAssets,
  formatBytes,
  matchesAssetQuery,
  searchByDescription,
  sortAssets,
} from './utils/searchParser';
import { decryptVaultPayload, encryptVaultPayload } from './utils/cryptoVault';
import { analyzeDroppedFiles, type FileAnalysisEntry } from './utils/fileAnalyzer';
import { buildLocalAiPlan } from './utils/aiPlanner';
import { I18N, LOCALE_OPTIONS } from './utils/i18n';
import { AssetThumbnail } from './components/AssetThumbnail';
import { AssetInspector } from './components/AssetInspector';
import type { MediaCommand } from './components/MediaPlayer';
import { AiAssistantPanel, PluginsCenterPanel } from './components/AiAndPluginsPanels';
import { SecurityVaultPanel, ArchitectureAndTeamPanel } from './components/SecurityAndArchPanels';
import { EagleImportModal } from './components/EagleImportModal';
import { PlasmaBackground } from './components/PlasmaBackground';
import { ThemePanel } from './components/ThemePanel';
import { UpdateBanner, UpdateModal, UpdatesSettingsCard } from './components/UpdateModal';
import { LibraryDisplayBar } from './components/LibraryDisplayBar';
import { LightboxModal } from './components/LightboxModal';
import { SaveSettingsCard } from './components/SaveSettingsCard';
import { StatisticsPanel } from './components/StatisticsPanel';
import { HelpPanel } from './components/HelpPanel';
import { CompareModal } from './components/CompareModal';
import { BatchActionBar } from './components/BatchActionBar';
import { SaveUrlModal } from './components/SaveUrlModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SearchHelpPopover } from './components/SearchHelpPopover';
import { QuickWallModal } from './components/QuickWallModal';
import { DEFAULT_AI_SEARCH_SETTINGS } from './utils/sootyApiSimulator';
import {
  ConnectionsSettingsPanel,
  LibraryHistoryAndGroupsCard,
} from './components/ConnectionsAndLibraryPanels';
import {
  DEFAULT_AI_CONNECTIONS,
  DEFAULT_LOCAL_API_CONFIG,
  applyBatchRename,
  createAssetStack,
  createHistorySnapshot,
  mergeDuplicateGroup,
  restoreHistorySnapshot,
  type RenameRule,
} from './utils/sootyFeatures';
import {
  areSettingsEqual,
  type AppSettingsSnapshot,
} from './utils/settingsBackup';
import {
  DEFAULT_DISPLAY_PREFS,
  getAssetAspectClass,
  getGridColumnsClass,
  groupAssetsByTimeline,
  resolveLayout,
  sanitizeDisplayPrefs,
  shouldShowCardPalette,
} from './utils/libraryDisplay';
import {
  DEFAULT_MASONRY_STYLE,
  getMasonryCardBasis,
  getMasonryStyle,
  sanitizeMasonryStyle,
  type MasonryStyleId,
} from './utils/masonryStyles';
import { MasonryStylePicker } from './components/MasonryStylePicker';
import { FileAnalysisReport, FileDropOverlay } from './components/FileDropOverlayAndReport';
import {
  DEFAULT_PLASMA_SETTINGS,
  DEFAULT_THEME_ID,
  DEFAULT_TRANSPARENCY_SETTINGS,
  buildThemeCssVars,
  getThemeById,
  sanitizePlasmaSettings,
  sanitizeTransparencySettings,
  type PlasmaSettings,
  type TransparencySettings,
} from './utils/themes';
import {
  AUTO_CHECK_INTERVAL_MS,
  DEFAULT_UPDATER_PREFS,
  UPDATER_STORAGE_KEY,
  checkForGitHubUpdates,
  sanitizeUpdaterPrefs,
  type UpdateCheckResult,
  type UpdaterPrefs,
} from './utils/updater';

import {
  buildCompactAssetsForStorage,
  clearAssetsFromIdb,
  loadAssetsFromIdb,
  saveAssetsToIdb,
} from './utils/assetStorage';

const STORAGE_KEY_STATE = 'sooty_vault_state_v1';
const STORAGE_KEY_ENVELOPE = 'sooty_vault_encrypted_v1';
const STORAGE_KEY_PREFS = 'sooty_vault_prefs_v1';

const COLOR_PRESETS = [
  '#2B5F56',
  '#95A696',
  '#2B4257',
  '#E3B478',
  '#9E9384',
  '#6F6E6A',
  '#383B3D',
  '#2B4C7E',
];

const SETTINGS_GENERAL_LABELS: Record<LocaleCode, string> = {
  fr: 'Général',
  en: 'General',
  'zh-CN': '常规',
  'zh-TW': '一般',
  ja: '一般',
  ko: '일반',
  de: 'Allgemein',
  es: 'General',
  'pt-BR': 'Geral',
  ru: 'Общие',
};

const STATS_NAV_LABELS: Record<LocaleCode, string> = {
  fr: 'Statistiques',
  en: 'Statistics',
  'zh-CN': '统计',
  'zh-TW': '統計',
  ja: '統計',
  ko: '통계',
  de: 'Statistiken',
  es: 'Estadísticas',
  'pt-BR': 'Estatísticas',
  ru: 'Статистика',
};

const HELP_NAV_LABELS: Record<LocaleCode, string> = {
  fr: 'Aide',
  en: 'Help',
  'zh-CN': '帮助',
  'zh-TW': '說明',
  ja: 'ヘルプ',
  ko: '도움말',
  de: 'Hilfe',
  es: 'Ayuda',
  'pt-BR': 'Ajuda',
  ru: 'Справка',
};

const CONNECTIONS_TAB_LABELS: Record<LocaleCode, string> = {
  fr: 'Connexions',
  en: 'Connections',
  'zh-CN': '连接',
  'zh-TW': '連線',
  ja: '接続',
  ko: '연결',
  de: 'Verbindungen',
  es: 'Conexiones',
  'pt-BR': 'Conexões',
  ru: 'Подключения',
};

interface PersistedState {
  assets: AssetItem[];
  folders: FolderItem[];
  smartFolders: SmartFolderItem[];
  plugins: PluginItem[];
  plans: AiPlan[];
}

function loadInitialPrefs(): {
  darkMode: boolean;
  locale: LocaleCode;
  layout: ViewLayout;
  masonryStyle: MasonryStyleId;
  customOrder: string[];
  themeId: string;
  plasma: PlasmaSettings;
  transparency: TransparencySettings;
  displayPrefs: LibraryDisplayPrefs;
  savedAt: number | null;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFS);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        darkMode: Boolean(parsed.darkMode),
        locale: parsed.locale in I18N ? (parsed.locale as LocaleCode) : 'fr',
        layout: resolveLayout(parsed.layout),
        masonryStyle: sanitizeMasonryStyle(parsed.masonryStyle),
        customOrder: Array.isArray(parsed.customOrder)
          ? parsed.customOrder.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        themeId: typeof parsed.themeId === 'string' ? getThemeById(parsed.themeId).id : DEFAULT_THEME_ID,
        plasma: sanitizePlasmaSettings(parsed.plasma),
        transparency: sanitizeTransparencySettings(parsed.transparency),
        displayPrefs: sanitizeDisplayPrefs(parsed.displayPrefs),
        savedAt: typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    darkMode: false,
    locale: 'fr',
    layout: 'masonry',
    masonryStyle: DEFAULT_MASONRY_STYLE,
    customOrder: [],
    themeId: DEFAULT_THEME_ID,
    plasma: { ...DEFAULT_PLASMA_SETTINGS },
    transparency: { ...DEFAULT_TRANSPARENCY_SETTINGS },
    displayPrefs: { ...DEFAULT_DISPLAY_PREFS },
    savedAt: null,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (Array.isArray(parsed.assets) && Array.isArray(parsed.folders)) {
        // Blob URLs created in a previous session are invalid after reload
        const cleaned = parsed.assets.map((a) => {
          const mediaUrl =
            a.mediaUrl && a.mediaUrl.startsWith('blob:') ? undefined : a.mediaUrl;
          const previewUrl =
            a.previewUrl && a.previewUrl.startsWith('blob:') ? undefined : a.previewUrl;
          return mediaUrl !== a.mediaUrl || previewUrl !== a.previewUrl
            ? { ...a, mediaUrl, previewUrl }
            : a;
        });
        return { ...parsed, assets: cleaned };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    assets: SEED_ASSETS,
    folders: SEED_FOLDERS,
    smartFolders: SEED_SMART_FOLDERS,
    plugins: SEED_PLUGINS,
    plans: [],
  };
}

function loadStoredEnvelope(): EncryptedVaultEnvelope | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ENVELOPE);
    return raw ? (JSON.parse(raw) as EncryptedVaultEnvelope) : null;
  } catch {
    return null;
  }
}

function loadInitialUpdaterPrefs(): UpdaterPrefs {
  try {
    const raw = localStorage.getItem(UPDATER_STORAGE_KEY);
    if (raw) return sanitizeUpdaterPrefs(JSON.parse(raw));
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_UPDATER_PREFS };
}

export default function App() {
  const initialPrefs = useMemo(loadInitialPrefs, []);
  const initialState = useMemo(loadInitialState, []);

  const [darkMode, setDarkMode] = useState(initialPrefs.darkMode);
  const [locale, setLocale] = useState<LocaleCode>(initialPrefs.locale);
  const [layout, setLayout] = useState<ViewLayout>(initialPrefs.layout);
  const [masonryStyle, setMasonryStyle] = useState<MasonryStyleId>(initialPrefs.masonryStyle);
  const [customOrder, setCustomOrder] = useState<string[]>(initialPrefs.customOrder);
  const [draggingAssetIds, setDraggingAssetIds] = useState<string[]>([]);
  const [dragHoverAssetId, setDragHoverAssetId] = useState<string | null>(null);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [analyzingFiles, setAnalyzingFiles] = useState(false);
  const [analysisReport, setAnalysisReport] = useState<FileAnalysisEntry[]>([]);
  const fileDragDepthRef = useRef(0);
  const idbHydratedRef = useRef(false);
  const [themeId, setThemeId] = useState<string>(initialPrefs.themeId);
  const [plasma, setPlasma] = useState<PlasmaSettings>(initialPrefs.plasma);
  const [transparency, setTransparency] = useState<TransparencySettings>(initialPrefs.transparency);
  const [showThemeDrawer, setShowThemeDrawer] = useState(false);
  const [updaterPrefs, setUpdaterPrefs] = useState<UpdaterPrefs>(loadInitialUpdaterPrefs);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(initialPrefs.savedAt);
  const [savedSnapshot, setSavedSnapshot] = useState<AppSettingsSnapshot>(() => {
    const initUp = loadInitialUpdaterPrefs();
    return {
      darkMode: initialPrefs.darkMode,
      locale: initialPrefs.locale,
      layout: initialPrefs.layout,
      masonryStyle: initialPrefs.masonryStyle,
      themeId: initialPrefs.themeId,
      plasma: initialPrefs.plasma,
      transparency: initialPrefs.transparency,
      displayPrefs: initialPrefs.displayPrefs,
      updaterPrefs: {
        autoCheck: initUp.autoCheck,
        installedVersionKey: initUp.installedVersionKey,
        dismissedVersionKey: initUp.dismissedVersionKey,
      },
    };
  });
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [bannerSnoozed, setBannerSnoozed] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [displayPrefs, setDisplayPrefs] = useState<LibraryDisplayPrefs>(initialPrefs.displayPrefs);
  const [lightboxAssetId, setLightboxAssetId] = useState<string | null>(null);
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);
  const handleUpdateDisplayPrefs = useCallback((patch: Partial<LibraryDisplayPrefs>) => {
    setDisplayPrefs((prev) => sanitizeDisplayPrefs({ ...prev, ...patch }));
  }, []);

  const activeTheme = useMemo(() => getThemeById(themeId), [themeId]);
  const handleUpdatePlasma = useCallback((patch: Partial<PlasmaSettings>) => {
    setPlasma((prev) => sanitizePlasmaSettings({ ...prev, ...patch }));
  }, []);
  const handleUpdateTransparency = useCallback((patch: Partial<TransparencySettings>) => {
    setTransparency((prev) => sanitizeTransparencySettings({ ...prev, ...patch }));
  }, []);
  const handleResetAppearance = useCallback(() => {
    setThemeId(DEFAULT_THEME_ID);
    setPlasma({ ...DEFAULT_PLASMA_SETTINGS });
    setTransparency({ ...DEFAULT_TRANSPARENCY_SETTINGS });
  }, []);

  const [assets, setAssets] = useState<AssetItem[]>(initialState.assets);
  const [folders, setFolders] = useState<FolderItem[]>(initialState.folders);
  const [smartFolders, setSmartFolders] = useState<SmartFolderItem[]>(initialState.smartFolders);
  const [plugins, setPlugins] = useState<PluginItem[]>(initialState.plugins);
  const [plans, setPlans] = useState<AiPlan[]>(initialState.plans);

  const [activeNav, setActiveNav] = useState<ActiveNavSection>('library');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [scope, setScope] = useState<LibraryFilterScope>({ type: 'all' });
  const [formatTab, setFormatTab] = useState<string>('all');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showColorBar, setShowColorBar] = useState(false);
  const [colorHex, setColorHex] = useState<string | null>(null);
  const [minCoverage, setMinCoverage] = useState(20);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [autoPlayMedia, setAutoPlayMedia] = useState(false);
  const [playingAssetId, setPlayingAssetId] = useState<string | null>(null);
  const [mediaCommand, setMediaCommand] = useState<MediaCommand | null>(null);
  const [similarSource, setSimilarSource] = useState<AssetItem | null>(null);

  const handlePlayingChange = useCallback((assetId: string, playing: boolean) => {
    setPlayingAssetId((prev) => (playing ? assetId : prev === assetId ? null : prev));
  }, []);

  const handleToggleQuickPlay = (assetId: string) => {
    if (playingAssetId === assetId) {
      setAutoPlayMedia(false);
      setMediaCommand((prev) => ({ seq: (prev?.seq ?? 0) + 1, action: 'stop' }));
      setPlayingAssetId(null);
      return;
    }
    setAutoPlayMedia(true);
    setSelectedAssetId(assetId);
    setMediaCommand((prev) => ({ seq: (prev?.seq ?? 0) + 1, action: 'play' }));
    setPlayingAssetId(assetId);
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showEagleModal, setShowEagleModal] = useState(false);
  const [showSaveUrlModal, setShowSaveUrlModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showSearchHelp, setShowSearchHelp] = useState(false);
  const [aiDescribeMode, setAiDescribeMode] = useState(false);
  const [showQuickWall, setShowQuickWall] = useState(false);
  const [visualDropMode, setVisualDropMode] = useState<'content' | 'colors'>('content');
  const [visualDropName, setVisualDropName] = useState<string | null>(null);
  const [aiSearchSettings, setAiSearchSettings] = useState<AiSearchSettings>(() => {
    try {
      const raw = localStorage.getItem('oa_ai_search_v1');
      if (raw) return { ...DEFAULT_AI_SEARCH_SETTINGS, ...(JSON.parse(raw) as Partial<AiSearchSettings>) };
    } catch {
      // ignore
    }
    return DEFAULT_AI_SEARCH_SETTINGS;
  });
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [undoSnapshot, setUndoSnapshot] = useState<AssetItem[] | null>(null);

  const [tagGroups, setTagGroups] = useState<TagGroup[]>(() => {
    try {
      const raw = localStorage.getItem('oa_tag_groups_v1');
      if (raw) return JSON.parse(raw) as TagGroup[];
    } catch {
      // ignore
    }
    return [
      { id: 'tg-coastal', name: 'Littoral', color: '#2B5F56', tags: ['mer', 'côte', 'plage-matières'] },
      { id: 'tg-craft', name: 'Atelier', color: '#8E6D4B', tags: ['céramique', 'studio', 'béton'] },
    ];
  });

  const [historySnapshots, setHistorySnapshots] = useState<HistorySnapshot[]>(() => {
    try {
      const raw = localStorage.getItem('oa_history_snaps_v1');
      if (raw) return JSON.parse(raw) as HistorySnapshot[];
    } catch {
      // ignore
    }
    return [];
  });

  const [aiConnections, setAiConnections] = useState<AiConnection[]>(() => {
    try {
      const raw = localStorage.getItem('oa_ai_conns_v1');
      if (raw) return JSON.parse(raw) as AiConnection[];
    } catch {
      // ignore
    }
    return DEFAULT_AI_CONNECTIONS;
  });

  const [localApiConfig, setLocalApiConfig] = useState<LocalApiConfig>(() => {
    try {
      const raw = localStorage.getItem('oa_local_api_v1');
      if (raw) return JSON.parse(raw) as LocalApiConfig;
    } catch {
      // ignore
    }
    return DEFAULT_LOCAL_API_CONFIG;
  });

  useEffect(() => {
    try {
      localStorage.setItem('oa_tag_groups_v1', JSON.stringify(tagGroups));
    } catch {
      // ignore
    }
  }, [tagGroups]);

  useEffect(() => {
    try {
      localStorage.setItem('oa_history_snaps_v1', JSON.stringify(historySnapshots.slice(0, 15)));
    } catch {
      // ignore
    }
  }, [historySnapshots]);

  useEffect(() => {
    try {
      localStorage.setItem('oa_ai_conns_v1', JSON.stringify(aiConnections));
    } catch {
      // ignore
    }
  }, [aiConnections]);

  useEffect(() => {
    try {
      localStorage.setItem('oa_local_api_v1', JSON.stringify(localApiConfig));
    } catch {
      // ignore
    }
  }, [localApiConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('oa_ai_search_v1', JSON.stringify(aiSearchSettings));
    } catch {
      // ignore
    }
  }, [aiSearchSettings]);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowQuickWall((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === '?' && !inField) {
        e.preventDefault();
        setShowShortcutsModal((v) => !v);
      } else if (e.key === 'Escape') {
        setShowShortcutsModal(false);
        setShowSaveUrlModal(false);
        setShowCompareModal(false);
        setShowSearchHelp(false);
        setShowQuickWall(false);
        setEditingFolderId(null);
        setEditingSmartId(null);
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !inField
      ) {
        if (deleteKeyRef.current(e)) {
          e.preventDefault();
        }
      }
    };
    const onPasteUrl = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const text = e.clipboardData?.getData('text/plain')?.trim() ?? '';
      if (/^https?:\/\/\S+$/i.test(text)) {
        setShowSaveUrlModal(true);
      }
    };
    window.addEventListener('keydown', onShortcut);
    window.addEventListener('paste', onPasteUrl);
    return () => {
      window.removeEventListener('keydown', onShortcut);
      window.removeEventListener('paste', onPasteUrl);
    };
  }, []);
  const deleteKeyRef = useRef<(e: KeyboardEvent) => boolean>(() => false);
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [showNewSmartInput, setShowNewSmartInput] = useState(false);
  const [newSmartName, setNewSmartName] = useState('');
  const [newSmartQuery, setNewSmartQuery] = useState('rating:>=4');
  const [editingSmartId, setEditingSmartId] = useState<string | null>(null);
  const [editingSmartName, setEditingSmartName] = useState('');
  const [editingSmartQuery, setEditingSmartQuery] = useState('');

  const [envelope, setEnvelope] = useState<EncryptedVaultEnvelope | null>(loadStoredEnvelope);
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPass, setUnlockPass] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const t = I18N[locale];

  const rotatingPhrases = useMemo(
    () =>
      locale === 'fr'
        ? ['au bon moment', 'gardée en un clic', 'toujours en ordre', 'rien qu’à vous']
        : ['at the right moment', 'saved in one click', 'always in order', 'entirely yours'],
    [locale]
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhraseIndex((idx) => (idx + 1) % 4);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const currentSettingsSnapshot = useMemo<AppSettingsSnapshot>(
    () => ({
      darkMode,
      locale,
      layout,
      masonryStyle,
      themeId: activeTheme.id,
      plasma,
      transparency,
      displayPrefs,
      updaterPrefs: {
        autoCheck: updaterPrefs.autoCheck,
        installedVersionKey: updaterPrefs.installedVersionKey,
        dismissedVersionKey: updaterPrefs.dismissedVersionKey,
      },
    }),
    [darkMode, locale, layout, masonryStyle, activeTheme.id, plasma, transparency, displayPrefs, updaterPrefs.autoCheck, updaterPrefs.installedVersionKey, updaterPrefs.dismissedVersionKey]
  );

  const isSettingsDirty = useMemo(
    () => !areSettingsEqual(currentSettingsSnapshot, savedSnapshot),
    [currentSettingsSnapshot, savedSnapshot]
  );

  const persistSettingsNow = useCallback(
    (snap: AppSettingsSnapshot, nextUpdater: UpdaterPrefs, ts: number) => {
      try {
        localStorage.setItem(
          STORAGE_KEY_PREFS,
          JSON.stringify({
            darkMode: snap.darkMode,
            locale: snap.locale,
            layout: snap.layout,
            masonryStyle: snap.masonryStyle ?? DEFAULT_MASONRY_STYLE,
            customOrder,
            themeId: snap.themeId,
            plasma: snap.plasma,
            transparency: snap.transparency,
            displayPrefs: snap.displayPrefs,
            savedAt: ts,
          })
        );
        localStorage.setItem(UPDATER_STORAGE_KEY, JSON.stringify(nextUpdater));
      } catch {
        // ignore storage errors
      }
      setSavedSnapshot(snap);
      setLastSavedAt(ts);
    },
    [customOrder]
  );

  const handleSaveSettings = useCallback(() => {
    const ts = Date.now();
    persistSettingsNow(currentSettingsSnapshot, updaterPrefs, ts);
    notify(locale === 'fr' ? 'Réglages enregistrés.' : 'Settings saved.');
  }, [currentSettingsSnapshot, updaterPrefs, persistSettingsNow, locale]);

  const handleImportSettings = useCallback(
    (snap: AppSettingsSnapshot, ts: number) => {
      const mergedUpdater: UpdaterPrefs = {
        ...updaterPrefs,
        ...snap.updaterPrefs,
      };
      setDarkMode(snap.darkMode);
      setLocale(snap.locale);
      setLayout(snap.layout);
      if (snap.masonryStyle) setMasonryStyle(sanitizeMasonryStyle(snap.masonryStyle));
      setThemeId(snap.themeId);
      setPlasma(snap.plasma);
      setTransparency(snap.transparency);
      setDisplayPrefs(snap.displayPrefs);
      setUpdaterPrefs(mergedUpdater);
      persistSettingsNow(snap, mergedUpdater, ts);
      notify(snap.locale === 'fr' ? 'Réglages importés et enregistrés.' : 'Settings imported and saved.');
    },
    [updaterPrefs, persistSettingsNow]
  );

  // Sync Tailwind v4 dark class, theme CSS variables, and preferences in localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    root.setAttribute('data-theme', activeTheme.id);
    const vars = buildThemeCssVars(activeTheme, darkMode, plasma, transparency);
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
    try {
      localStorage.setItem(
        STORAGE_KEY_PREFS,
        JSON.stringify({
          darkMode,
          locale,
          layout,
          masonryStyle,
          customOrder,
          themeId: activeTheme.id,
          plasma,
          transparency,
          displayPrefs,
          savedAt: lastSavedAt,
        })
      );
    } catch {
      // ignore
    }
  }, [darkMode, locale, layout, activeTheme, plasma, transparency, displayPrefs, lastSavedAt]);

  // Persist updater preferences
  useEffect(() => {
    try {
      localStorage.setItem(UPDATER_STORAGE_KEY, JSON.stringify(updaterPrefs));
    } catch {
      // ignore
    }
  }, [updaterPrefs]);

  const runUpdateCheck = useCallback(
    async (manual = false) => {
      setCheckingUpdate(true);
      try {
        const res = await checkForGitHubUpdates({
          currentVersionKey: updaterPrefs.installedVersionKey,
          dismissedVersionKey: manual ? null : updaterPrefs.dismissedVersionKey,
        });
        setUpdateResult(res);
        setUpdaterPrefs((prev) => ({ ...prev, lastCheckedAt: res.checkedAt }));
        if (manual) {
          setBannerSnoozed(false);
          if (res.status === 'update_available' && res.latest) {
            setShowUpdateModal(true);
          } else if (res.status === 'up_to_date' && res.latest) {
            notify(`optimal acuity est à jour (${res.latest.label}).`);
          } else if (res.status === 'no_build') {
            notify(
              res.latestAttempt
                ? `Aucun build vert sur GitHub Actions (dernier run #${res.latestAttempt.runNumber} : ${res.latestAttempt.conclusion ?? res.latestAttempt.status}).`
                : 'Aucun build vert trouvé sur GitHub Actions.'
            );
          } else {
            notify('Impossible de vérifier les mises à jour pour le moment.');
          }
        }
      } finally {
        setCheckingUpdate(false);
      }
    },
    [updaterPrefs.installedVersionKey, updaterPrefs.dismissedVersionKey]
  );

  // Automatic check against GitHub Actions (throttled to respect API rate limits)
  useEffect(() => {
    if (!updaterPrefs.autoCheck) return;
    if (Date.now() - updaterPrefs.lastCheckedAt < AUTO_CHECK_INTERVAL_MS) return;
    const timer = window.setTimeout(() => {
      void runUpdateCheck(false);
    }, 1500);
    return () => window.clearTimeout(timer);
    // Run once on mount when autoCheck is enabled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rehydrate full assets (including large previews/data URLs) from IndexedDB on mount
  useEffect(() => {
    if (isLocked) {
      idbHydratedRef.current = true;
      return;
    }
    let cancelled = false;
    void loadAssetsFromIdb().then((stored) => {
      if (cancelled) return;
      if (stored && stored.assets.length > 0) {
        setAssets((current) => {
          const byId = new Map(stored.assets.map((a) => [a.id, a]));
          const currentIds = new Set(current.map((a) => a.id));
          // Keep current ordering and fill back any preview/media dropped by compact localStorage fallback
          const merged = current.map((asset) => {
            const full = byId.get(asset.id);
            if (!full) return asset;
            if (!asset.previewUrl && full.previewUrl) {
              return {
                ...asset,
                previewUrl: full.previewUrl,
                mediaUrl: asset.mediaUrl ?? full.mediaUrl,
              };
            }
            if (!asset.mediaUrl && full.mediaUrl) {
              return { ...asset, mediaUrl: full.mediaUrl };
            }
            return asset;
          });
          // Also restore any assets saved in IndexedDB that were lost from localStorage
          const missing = stored.assets.filter((a) => !currentIds.has(a.id));
          return missing.length > 0 ? [...missing, ...merged] : merged;
        });
      }
      idbHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
    // Run once on mount when unlocked
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist plaintext only when unlocked and no active sealed lock screen is engaged
  useEffect(() => {
    if (isLocked) return;
    if (idbHydratedRef.current) {
      void saveAssetsToIdb(assets);
    }
    const state: PersistedState = { assets, folders, smartFolders, plugins, plans };
    try {
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
    } catch {
      try {
        // Fallback: keep all added file records in localStorage without oversized inline previews;
        // full-resolution previews remain persisted in IndexedDB.
        const compact: PersistedState = {
          ...state,
          assets: buildCompactAssetsForStorage(assets),
        };
        localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(compact));
      } catch {
        // IndexedDB still stores the complete asset list and previews
      }
    }
  }, [assets, folders, smartFolders, plugins, plans, isLocked]);

  const folderNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of folders) map[f.id] = f.name;
    return map;
  }, [folders]);

  const duplicateIds = useMemo(() => findDuplicateIds(assets), [assets]);

  const counts = useMemo(() => {
    const active = assets.filter((a) => !a.trashed);
    return {
      all: active.length,
      unsorted: active.filter((a) => !a.folderId).length,
      recent: active.filter((a) => Date.now() - a.lastUsedAt < 86_400_000 * 3).length,
      duplicates: duplicateIds.size,
      trash: assets.filter((a) => a.trashed).length,
    };
  }, [assets, duplicateIds]);

  const filteredAssets = useMemo(() => {
    if (similarSource) {
      return findSimilarAssets(similarSource, assets, 8);
    }

    let base = assets;
    switch (scope.type) {
      case 'trash':
        base = base.filter((a) => a.trashed);
        break;
      case 'unsorted':
        base = base.filter((a) => !a.trashed && !a.folderId);
        break;
      case 'recent':
        base = base.filter((a) => !a.trashed && Date.now() - a.lastUsedAt < 86_400_000 * 3);
        break;
      case 'duplicates':
        base = base.filter((a) => !a.trashed && duplicateIds.has(a.id));
        break;
      case 'folder':
        base = base.filter((a) => !a.trashed && a.folderId === scope.id);
        break;
      case 'smart': {
        const sf = smartFolders.find((s) => s.id === scope.id);
        base = base.filter(
          (a) => !a.trashed && (!sf || matchesAssetQuery(a, sf.query, folderNameMap, null, { tagGroups }))
        );
        break;
      }
      case 'all':
      default:
        base = base.filter((a) => !a.trashed);
        break;
    }

    const colorFilter = colorHex ? { hex: colorHex, minCoverage } : null;
    if (aiDescribeMode && searchQuery.trim() && aiSearchSettings.enabled) {
      const descMatched = searchByDescription(base, searchQuery).filter(
        (a) => formatTab === 'all' || a.kind === formatTab
      );
      return colorFilter
        ? descMatched.filter((a) => matchesAssetQuery(a, '', folderNameMap, colorFilter))
        : descMatched;
    }
    const matched = base.filter((a) => {
      if (formatTab !== 'all' && a.kind !== formatTab) return false;
      return matchesAssetQuery(a, searchQuery, folderNameMap, colorFilter, { tagGroups });
    });
    const sorted = sortAssets(matched, sortMode, colorHex);
    if (layout === 'masonry' && customOrder.length > 0) {
      const rank = new Map<string, number>();
      customOrder.forEach((id, i) => rank.set(id, i));
      return [...sorted].sort((a, b) => {
        const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
        const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
        return ra - rb;
      });
    }
    return sorted;
  }, [assets, scope, formatTab, smartFolders, folderNameMap, searchQuery, colorHex, minCoverage, sortMode, duplicateIds, similarSource, tagGroups, aiDescribeMode, aiSearchSettings.enabled, layout, customOrder]);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? null,
    [assets, selectedAssetId]
  );

  // CRUD handlers
  const handleUpdateAsset = (id: string, patch: Partial<AssetItem>) => {
    setAssets((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const handleTrashToggle = (id: string) => {
    setAssets((prev) =>
      prev.map((a) => (a.id === id ? { ...a, trashed: !a.trashed } : a))
    );
    notify('État de la corbeille mis à jour.');
  };

  const handleDeleteForever = (id: string) => {
    const doomed = assets.find((a) => a.id === id);
    if (doomed?.mediaUrl && doomed.mediaUrl.startsWith('blob:')) {
      URL.revokeObjectURL(doomed.mediaUrl);
    }
    setUndoSnapshot(assets);
    setAssets((prev) => prev.filter((a) => a.id !== id));
    setCustomOrder((prev) => prev.filter((x) => x !== id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    setAnalysisReport((prev) => prev.filter((entry) => entry.assetId !== id));
    if (selectedAssetId === id) setSelectedAssetId(null);
    if (lastSelectedId === id) setLastSelectedId(null);
    notify(
      locale === 'fr'
        ? 'Supprimé de la bibliothèque (la suppression disque est réservée à l’app bureau).'
        : 'Deleted from library (disk file deletion runs in the desktop app).'
    );
  };

  const selectRangeTo = (targetId: string) => {
    const anchorId = lastSelectedId ?? selectedAssetId;
    const anchorIdx = anchorId ? filteredAssets.findIndex((a) => a.id === anchorId) : -1;
    const targetIdx = filteredAssets.findIndex((a) => a.id === targetId);
    if (anchorIdx >= 0 && targetIdx >= 0) {
      const [lo, hi] = anchorIdx <= targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx];
      const rangeIds = filteredAssets.slice(lo, hi + 1).map((a) => a.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
      setSelectMode(true);
      setSelectedAssetId(targetId);
    } else {
      setSelectedIds((prev) =>
        prev.includes(targetId) ? prev.filter((x) => x !== targetId) : [...prev, targetId]
      );
      setSelectMode(true);
      setLastSelectedId(targetId);
      setSelectedAssetId(targetId);
    }
  };

  const handleAssetClick = (assetId: string, e: React.MouseEvent) => {
    if (e.shiftKey) {
      setShowThemeDrawer(false);
      selectRangeTo(assetId);
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      setShowThemeDrawer(false);
      setSelectedIds((prev) => {
        const next = prev.includes(assetId)
          ? prev.filter((x) => x !== assetId)
          : [...prev, assetId];
        setSelectMode(next.length > 0);
        return next;
      });
      setLastSelectedId(assetId);
      setSelectedAssetId(assetId);
      return;
    }
    if (selectMode) {
      setSelectedIds((prev) =>
        prev.includes(assetId) ? prev.filter((x) => x !== assetId) : [...prev, assetId]
      );
      setLastSelectedId(assetId);
      return;
    }
    if (selectedAssetId !== assetId) setAutoPlayMedia(false);
    setShowThemeDrawer(false);
    setSelectedIds([]);
    setLastSelectedId(assetId);
    setSelectedAssetId(assetId);
  };

  const handleAssetDoubleClick = (assetId: string) => {
    if (selectedAssetId !== assetId) setAutoPlayMedia(false);
    setShowThemeDrawer(false);
    setLastSelectedId(assetId);
    setSelectedAssetId(assetId);
    setLightboxAssetId(assetId);
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    const created: FolderItem = { id: `f-${Date.now()}`, name };
    setFolders((prev) => [...prev, created]);
    setNewFolderName('');
    setShowNewFolderInput(false);
    setScope({ type: 'folder', id: created.id });
    setActiveNav('library');
    notify(`Dossier « ${name} » créé.`);
  };

  const handleCreateSmartFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSmartName.trim();
    const query = newSmartQuery.trim();
    if (!name || !query) return;
    const created: SmartFolderItem = { id: `sf-${Date.now()}`, name, query };
    setSmartFolders((prev) => [...prev, created]);
    setNewSmartName('');
    setShowNewSmartInput(false);
    setScope({ type: 'smart', id: created.id });
    setActiveNav('library');
    notify(`Dossier intelligent « ${name} » enregistré.`);
  };

  const handleSaveFolderEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFolderId) return;
    const name = editingFolderName.trim();
    if (!name) return;
    setFolders((prev) => prev.map((f) => (f.id === editingFolderId ? { ...f, name } : f)));
    setEditingFolderId(null);
    setEditingFolderName('');
    notify(locale === 'fr' ? `Dossier renommé « ${name} ».` : `Folder renamed “${name}”.`);
  };

  const handleDeleteFolder = (folderId: string) => {
    const doomed = folders.find((f) => f.id === folderId);
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setAssets((prev) =>
      prev.map((a) => (a.folderId === folderId ? { ...a, folderId: null } : a))
    );
    if (scope.type === 'folder' && scope.id === folderId) {
      setScope({ type: 'all' });
    }
    if (editingFolderId === folderId) setEditingFolderId(null);
    if (doomed) {
      notify(
        locale === 'fr'
          ? `Dossier « ${doomed.name} » supprimé.`
          : `Folder “${doomed.name}” deleted.`
      );
    }
  };

  const handleSaveSmartEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSmartId) return;
    const name = editingSmartName.trim();
    const query = editingSmartQuery.trim();
    if (!name || !query) return;
    setSmartFolders((prev) =>
      prev.map((sf) => (sf.id === editingSmartId ? { ...sf, name, query } : sf))
    );
    setEditingSmartId(null);
    setEditingSmartName('');
    setEditingSmartQuery('');
    notify(
      locale === 'fr'
        ? `Dossier intelligent « ${name} » mis à jour.`
        : `Smart folder “${name}” updated.`
    );
  };

  const handleDeleteSmartFolder = (sfId: string) => {
    const doomed = smartFolders.find((sf) => sf.id === sfId);
    setSmartFolders((prev) => prev.filter((sf) => sf.id !== sfId));
    if (scope.type === 'smart' && scope.id === sfId) {
      setScope({ type: 'all' });
    }
    if (editingSmartId === sfId) setEditingSmartId(null);
    if (doomed) {
      notify(
        locale === 'fr'
          ? `Dossier intelligent « ${doomed.name} » supprimé.`
          : `Smart folder “${doomed.name}” deleted.`
      );
    }
  };

  deleteKeyRef.current = () => {
    if (
      lightboxAssetId ||
      showCompareModal ||
      showSaveUrlModal ||
      showQuickWall ||
      showEagleModal ||
      showUpdateModal ||
      showShortcutsModal ||
      isLocked
    ) {
      return false;
    }
    if (selectedIds.length > 0) {
      const removeSet = new Set(selectedIds);
      setUndoSnapshot(assets);
      setAssets((prev) => prev.filter((a) => !removeSet.has(a.id)));
      setCustomOrder((prev) => prev.filter((id) => !removeSet.has(id)));
      setAnalysisReport((prev) => prev.filter((entry) => !removeSet.has(entry.assetId)));
      if (selectedAssetId && removeSet.has(selectedAssetId)) setSelectedAssetId(null);
      setSelectedIds([]);
      setSelectMode(false);
      notify(
        locale === 'fr'
          ? `${removeSet.size} élément(s) supprimé(s) de la bibliothèque.`
          : `${removeSet.size} item(s) deleted from library.`
      );
      return true;
    }
    if (selectedAssetId) {
      handleDeleteForever(selectedAssetId);
      return true;
    }
    if (scope.type === 'folder') {
      handleDeleteFolder(scope.id);
      return true;
    }
    if (scope.type === 'smart') {
      handleDeleteSmartFolder(scope.id);
      return true;
    }
    return false;
  };

  // Real local single/multi-file drop & analysis (SHA-256, dimensions, palette, duration, docs)
  const handleImportFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setAnalyzingFiles(true);
    try {
      const existingHashes = new Set(assets.map((a) => a.sha256));
      const targetFolder = scope.type === 'folder' ? scope.id : null;
      const { assets: analyzedAssets, entries } = await analyzeDroppedFiles(
        files,
        existingHashes,
        targetFolder
      );
      if (analyzedAssets.length > 0) {
        setAssets((prev) => [...analyzedAssets, ...prev]);
        setAnalysisReport(entries);
        setSelectedAssetId(analyzedAssets[0].id);
        setShowThemeDrawer(false);
        setActiveNav('library');
        const dups = entries.filter((e) => e.isDuplicate).length;
        notify(
          locale === 'fr'
            ? `${analyzedAssets.length} fichier(s) analysé(s)${dups > 0 ? ` · ${dups} doublon(s)` : ''}.`
            : `${analyzedAssets.length} file(s) analyzed${dups > 0 ? ` · ${dups} duplicate(s)` : ''}.`
        );
      }
    } finally {
      setAnalyzingFiles(false);
    }
  };

  const reorderMasonryCards = (movingIds: string[], targetId: string) => {
    if (movingIds.length === 0 || movingIds.includes(targetId)) return;
    const currentIds = filteredAssets.map((a) => a.id);
    const movingSet = new Set(movingIds);
    const orderedMoving = currentIds.filter((id) => movingSet.has(id));
    if (orderedMoving.length === 0) return;
    const remaining = currentIds.filter((id) => !movingSet.has(id));
    const targetIdx = remaining.indexOf(targetId);
    if (targetIdx < 0) return;
    const nextOrder = [
      ...remaining.slice(0, targetIdx),
      ...orderedMoving,
      ...remaining.slice(targetIdx),
    ];
    // Preserve any assets currently filtered out at the end
    const seen = new Set(nextOrder);
    for (const a of assets) {
      if (!seen.has(a.id)) nextOrder.push(a.id);
    }
    setCustomOrder(nextOrder);
    notify(
      locale === 'fr'
        ? orderedMoving.length > 1
          ? `${orderedMoving.length} cartes déplacées ensemble.`
          : 'Carte déplacée.'
        : orderedMoving.length > 1
          ? `Moved ${orderedMoving.length} cards together.`
          : 'Card moved.'
    );
  };

  // AI Plan approval + atomic Undo
  const handleCreatePlan = (promptText: string) => {
    const plan = buildLocalAiPlan(promptText, assets);
    setPlans((prev) => [plan, ...prev]);
    notify('Plan préparé — en attente de votre validation.');
  };

  const handleApprovePlan = (planId: string, selectedIdsOverride?: string[], dontAsk10m?: boolean) => {
    const plan = plans.find((p) => p.id === planId);
    if (!plan || plan.status !== 'pending') return;

    const effectiveIds = selectedIdsOverride ?? plan.targetIds;
    const skippedIds = plan.targetIds.filter((id) => !effectiveIds.includes(id));

    const snapshotBefore: Record<string, { tags: string[]; rating: number }> = {};
    for (const a of assets) {
      if (effectiveIds.includes(a.id)) {
        snapshotBefore[a.id] = { tags: [...a.tags], rating: a.rating };
      }
    }

    let createdSmartFolderId: string | undefined;
    if (plan.actionType === 'add_tag' && plan.tagValue) {
      setAssets((prev) =>
        prev.map((a) =>
          effectiveIds.includes(a.id) && !a.tags.includes(plan.tagValue!)
            ? { ...a, tags: [...a.tags, plan.tagValue!] }
            : a
        )
      );
    } else if (plan.actionType === 'remove_tag' && plan.tagValue) {
      setAssets((prev) =>
        prev.map((a) =>
          effectiveIds.includes(a.id)
            ? { ...a, tags: a.tags.filter((tg) => tg !== plan.tagValue) }
            : a
        )
      );
    } else if (plan.actionType === 'create_smart_folder' && plan.smartFolderName && plan.smartFolderQuery) {
      createdSmartFolderId = `sf-ai-${Date.now()}`;
      setSmartFolders((prev) => [
        ...prev,
        { id: createdSmartFolderId!, name: plan.smartFolderName!, query: plan.smartFolderQuery! },
      ]);
    }

    if (dontAsk10m) {
      setAiSearchSettings((prev) => ({ ...prev, dontAskUntil: Date.now() + 10 * 60_000 }));
    }

    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? { ...p, status: 'approved', skippedIds, snapshotBefore, createdSmartFolderId }
          : p
      )
    );
    notify('Plan validé et appliqué. Annulation possible en un clic.');
  };

  const handleRejectPlan = (planId: string) => {
    setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, status: 'rejected' } : p)));
    notify('Plan refusé — aucune modification effectuée.');
  };

  const handleUndoPlan = (planId: string) => {
    const plan = plans.find((p) => p.id === planId);
    if (!plan || plan.status !== 'approved') return;

    if (plan.snapshotBefore) {
      setAssets((prev) =>
        prev.map((a) => {
          const snap = plan.snapshotBefore![a.id];
          return snap ? { ...a, tags: snap.tags, rating: snap.rating } : a;
        })
      );
    }
    if (plan.createdSmartFolderId) {
      setSmartFolders((prev) => prev.filter((sf) => sf.id !== plan.createdSmartFolderId));
    }
    setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, status: 'undone' } : p)));
    notify('Plan annulé — état restauré exactement comme avant.');
  };

  // Plugins
  const handleTogglePlugin = (id: string) => {
    setPlugins((prev) => prev.map((p) => (p.id === id ? { ...p, installed: !p.installed } : p)));
  };

  const handleRunPluginOnAsset = (pluginId: string, assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    if (!target) return;
    if (pluginId === 'pl-size-tag' && target.sizeBytes >= 5 * 1024 * 1024 && !target.tags.includes('gros')) {
      handleUpdateAsset(assetId, { tags: [...target.tags, 'gros'] });
      notify('Plug-in : tag « gros » ajouté.');
    } else if (pluginId === 'pl-compress') {
      const savings = Math.round(target.sizeBytes * 0.42);
      handleUpdateAsset(assetId, {
        customFields: {
          ...target.customFields,
          compressionEst: `-${formatBytes(savings)} (-42% estimé lossless)`,
        },
      });
      notify(`Plug-in : gain estimé ${formatBytes(savings)}.`);
    } else if (pluginId === 'pl-bpm') {
      handleUpdateAsset(assetId, {
        customFields: { ...target.customFields, bpmVerified: `${target.bpm ?? 120} BPM vérifié localement` },
      });
      notify('Plug-in : BPM vérifié en local.');
    } else if (pluginId === 'pl-ocr') {
      handleUpdateAsset(assetId, {
        customFields: { ...target.customFields, ocrStatus: 'Indexé localement' },
      });
      notify('Plug-in : indexation OCR terminée.');
    } else {
      notify('Plug-in exécuté en bac à sable (aucune fuite réseau).');
    }
  };

  const handleRunBatchPlugin = (pluginId: string) => {
    if (pluginId === 'pl-size-tag') {
      let count = 0;
      setAssets((prev) =>
        prev.map((a) => {
          if (!a.trashed && a.sizeBytes >= 5 * 1024 * 1024 && !a.tags.includes('gros')) {
            count++;
            return { ...a, tags: [...a.tags, 'gros'] };
          }
          return a;
        })
      );
      notify(`${count} élément(s) ≥ 5 Mo tagués « gros ».`);
    } else {
      notify('Analyse bac à sable terminée sur les éléments confiés.');
    }
  };

  // Zero-knowledge vault lock / unlock / export / import
  const handleLockWithPassphrase = async (passphrase: string) => {
    const payload: PersistedState = { assets, folders, smartFolders, plugins, plans };
    const env = await encryptVaultPayload(payload, passphrase);
    setEnvelope(env);
    try {
      localStorage.setItem(STORAGE_KEY_ENVELOPE, JSON.stringify(env));
      localStorage.removeItem(STORAGE_KEY_STATE);
    } catch {
      // ignore
    }
    void clearAssetsFromIdb();
    setSelectedAssetId(null);
    setIsLocked(true);
    notify('Coffre chiffré (AES-256-GCM) et verrouillé.');
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envelope) return;
    setUnlockError(null);
    setUnlockBusy(true);
    try {
      const recovered = await decryptVaultPayload<PersistedState>(envelope, unlockPass);
      setAssets(recovered.assets);
      setFolders(recovered.folders);
      setSmartFolders(recovered.smartFolders);
      setPlugins(recovered.plugins);
      setPlans(recovered.plans);
      setUnlockPass('');
      setIsLocked(false);
      notify('Coffre déverrouillé et intégrité SHA-256 confirmée.');
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Phrase secrète invalide.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleExportEncrypted = async (passphrase: string): Promise<EncryptedVaultEnvelope> => {
    const payload: PersistedState = { assets, folders, smartFolders, plugins, plans };
    const env = await encryptVaultPayload(payload, passphrase);
    setEnvelope(env);
    return env;
  };

  const handleImportEncrypted = async (env: EncryptedVaultEnvelope, passphrase: string) => {
    const recovered = await decryptVaultPayload<PersistedState>(env, passphrase);
    setAssets(recovered.assets);
    setFolders(recovered.folders);
    setSmartFolders(recovered.smartFolders);
    setPlugins(recovered.plugins);
    setPlans(recovered.plans);
    setEnvelope(env);
    try {
      localStorage.setItem(STORAGE_KEY_ENVELOPE, JSON.stringify(env));
    } catch {
      // ignore
    }
  };

  const currentScopeTitle = useMemo(() => {
    if (similarSource) return `Similaires à « ${similarSource.name} »`;
    switch (scope.type) {
      case 'unsorted':
        return t.unsorted;
      case 'recent':
        return t.recent;
      case 'duplicates':
        return t.duplicates;
      case 'trash':
        return t.trash;
      case 'folder':
        return folders.find((f) => f.id === scope.id)?.name ?? t.folders;
      case 'smart':
        return smartFolders.find((sf) => sf.id === scope.id)?.name ?? t.smartFolders;
      case 'all':
      default:
        return t.all;
    }
  }, [scope, folders, smartFolders, similarSource, t]);

  const gridColsClass = getGridColumnsClass(layout, displayPrefs.tileSize);
  const activeMasonryPreset = getMasonryStyle(masonryStyle);
  const timelineGroups = useMemo(
    () => (layout === 'timeline' ? groupAssetsByTimeline(filteredAssets, locale) : []),
    [layout, filteredAssets, locale]
  );

  const renderAssetCard = (asset: AssetItem, idx: number, inMasonry = false) => {
    const isSelected = asset.id === selectedAssetId;
    const isBatchSelected = selectedIds.includes(asset.id);
    const isDragging = draggingAssetIds.includes(asset.id);
    const isDragTarget = inMasonry && dragHoverAssetId === asset.id && !isDragging;
    const isDup = duplicateIds.has(asset.id);
    const isPlayable = asset.kind === 'audio' || asset.kind === 'video';
    const isContact = layout === 'contact';
    const masonryBasis = inMasonry
      ? getMasonryCardBasis(masonryStyle, idx, displayPrefs.tileSize)
      : null;
    const aspectClass =
      masonryBasis?.aspectOverride ?? getAssetAspectClass(asset, layout, displayPrefs.aspect);
    const showPalette = shouldShowCardPalette(asset, displayPrefs.showPalette);
    const hasFooter = !isContact && (displayPrefs.showCaptions || displayPrefs.showMeta || (displayPrefs.showTags && asset.tags.length > 0));
    const stackCount = asset.stackId
      ? assets.filter((x) => !x.trashed && x.stackId === asset.stackId).length
      : 0;

    return (
      <div
        key={asset.id}
        draggable={inMasonry}
        onDragStart={(e) => {
          if (!inMasonry) return;
          const moving =
            isBatchSelected && selectedIds.length > 1 ? selectedIds : [asset.id];
          setDraggingAssetIds(moving);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('application/x-sooty-card', JSON.stringify(moving));
        }}
        onDragOver={(e) => {
          if (!inMasonry || draggingAssetIds.length === 0) return;
          if (!e.dataTransfer.types.includes('application/x-sooty-card')) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          if (dragHoverAssetId !== asset.id) setDragHoverAssetId(asset.id);
        }}
        onDrop={(e) => {
          if (!inMasonry || !e.dataTransfer.types.includes('application/x-sooty-card')) return;
          e.preventDefault();
          e.stopPropagation();
          reorderMasonryCards(draggingAssetIds, asset.id);
          setDraggingAssetIds([]);
          setDragHoverAssetId(null);
        }}
        onDragEnd={() => {
          setDraggingAssetIds([]);
          setDragHoverAssetId(null);
        }}
        style={{
          animationDelay: `${Math.min(idx, 10) * 28}ms`,
          ...(masonryBasis
            ? {
                flexBasis: masonryBasis.flexBasis,
                flexGrow: masonryBasis.flexGrow,
                minWidth: masonryStyle === 'compact' ? '130px' : '180px',
                maxWidth: '100%',
              }
            : {}),
        }}
        className={`animate-sooty-card app-card-bg group relative flex flex-col overflow-hidden border text-left transition-all duration-200 hover:-translate-y-0.5 ${
          inMasonry
            ? `${activeMasonryPreset.cardRadiusClass} ${activeMasonryPreset.cardPaddingClass} ${
                activeMasonryPreset.showShadow
                  ? 'hover:shadow-md hover:shadow-black/[0.08] dark:hover:shadow-black/40'
                  : ''
              } cursor-grab active:cursor-grabbing ${masonryBasis?.extraClass ?? ''}`
            : 'rounded-lg hover:shadow-md hover:shadow-black/[0.06] dark:hover:shadow-black/35'
        } ${isDragging ? 'scale-[0.98] opacity-45' : ''} ${
          isDragTarget
            ? 'ring-2 ring-accent ring-offset-2 ring-offset-transparent'
            : isBatchSelected || isSelected
              ? 'border-accent ring-1 ring-accent'
              : 'border-[#E4E0D7]/90 hover:border-[#CFC9BC] dark:border-[#262930]/90 dark:hover:border-zinc-600'
        }`}
      >
        {(selectMode || isBatchSelected) && (
          <button
            type="button"
            aria-label={`Select ${asset.name}`}
            onClick={(e) => {
              e.stopPropagation();
              if (e.shiftKey) {
                selectRangeTo(asset.id);
              } else {
                setSelectedIds((prev) =>
                  prev.includes(asset.id)
                    ? prev.filter((id) => id !== asset.id)
                    : [...prev, asset.id]
                );
                setLastSelectedId(asset.id);
              }
            }}
            className={`absolute left-2 top-2 z-20 flex h-5 w-5 items-center justify-center rounded border text-[11px] font-bold shadow-sm transition-colors ${
              isBatchSelected
                ? 'border-accent bg-accent text-accent-fg'
                : 'border-white/80 bg-black/45 text-transparent hover:border-accent'
            }`}
          >
            ✓
          </button>
        )}
        {stackCount > 1 && (
          <span
            title={`${stackCount} éléments empilés`}
            className="pointer-events-none absolute right-2 top-2 z-20 inline-flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white backdrop-blur-sm"
          >
            <Layers className="h-3 w-3" />
            {stackCount}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => handleAssetClick(asset.id, e)}
          onDoubleClick={(e) => {
            e.preventDefault();
            handleAssetDoubleClick(asset.id);
          }}
          className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <div className="relative w-full">
            <AssetThumbnail asset={asset} aspectClass={aspectClass} isPlaying={playingAssetId === asset.id} />
            {/* Minimal color swatch bar on non-audio/video assets only */}
            {showPalette && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 flex h-[3px] overflow-hidden opacity-85 transition-opacity group-hover:opacity-100"
              >
                {asset.colors.slice(0, 5).map((sw, sIdx) => (
                  <span
                    key={`${sw.hex}-${sIdx}`}
                    style={{ backgroundColor: sw.hex, flexGrow: Math.max(1, sw.coverage) }}
                  />
                ))}
              </div>
            )}
            {/* Hover caption overlay for Contact Sheet and pure Showcase mode */}
            {(isContact || !hasFooter) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2.5 pb-2 pt-8 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <span className="truncate text-[11px] font-medium">{asset.name}</span>
                {asset.rating > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] tabular-nums">
                    <Star className="h-2.5 w-2.5 fill-accent text-accent" />
                    {asset.rating}
                  </span>
                )}
              </div>
            )}
          </div>
          {hasFooter && (
            <div className="w-full space-y-1.5 p-3">
              {displayPrefs.showCaptions && (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                    {asset.name}
                  </span>
                  {displayPrefs.showMeta && asset.rating > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                      <Star className="h-3 w-3 fill-accent text-accent" />
                      {asset.rating}
                    </span>
                  )}
                </div>
              )}
              {displayPrefs.showMeta && (
                <div className="flex items-center gap-1.5 overflow-hidden text-[11px] font-mono tabular-nums text-[#6B675E] dark:text-zinc-400">
                  <span className="shrink-0 uppercase">{asset.ext}</span>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="shrink-0 whitespace-nowrap">{formatBytes(asset.sizeBytes)}</span>
                  {asset.width && asset.height && !isDup && (
                    <>
                      <span aria-hidden="true" className="hidden shrink-0 xl:inline">·</span>
                      <span className="hidden truncate xl:inline">
                        {asset.width}×{asset.height}
                      </span>
                    </>
                  )}
                  {isDup && (
                    <>
                      <span aria-hidden="true" className="shrink-0">·</span>
                      <span className="truncate text-amber-700 dark:text-amber-400">doublon</span>
                    </>
                  )}
                </div>
              )}
              {displayPrefs.showTags && asset.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {asset.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-zinc-200/65 px-1.5 py-0.5 text-[10px] text-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </button>

        {/* Quick actions overlay */}
        <div className="absolute right-2 top-2 flex items-center gap-1.5">
          <button
            type="button"
            aria-label={locale === 'fr' ? `Agrandir ${asset.name}` : `Quick view ${asset.name}`}
            title={locale === 'fr' ? 'Aperçu rapide' : 'Quick preview'}
            onClick={(e) => {
              e.stopPropagation();
              setLightboxAssetId(asset.id);
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white opacity-0 backdrop-blur-sm transition-all duration-150 hover:scale-105 hover:bg-black/75 focus:opacity-100 group-hover:opacity-100"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
          {isPlayable && (
            <button
              type="button"
              aria-label={playingAssetId === asset.id ? `Stop ${asset.name}` : `Play ${asset.name}`}
              aria-pressed={playingAssetId === asset.id}
              onClick={() => {
                setShowThemeDrawer(false);
                handleToggleQuickPlay(asset.id);
              }}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition-all duration-150 hover:scale-105 ${
                playingAssetId === asset.id
                  ? 'bg-accent text-accent-fg'
                  : 'bg-black/55 text-white hover:bg-accent hover:text-accent-fg'
              }`}
              title={playingAssetId === asset.id ? `Arrêter ${asset.name}` : `Lire ${asset.name}`}
            >
              {playingAssetId === asset.id ? (
                <Square className="h-3 w-3 fill-current" />
              ) : (
                <Play className="ml-0.5 h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  // Zero-knowledge Lock Screen
  if (isLocked) {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-6 text-zinc-900 dark:text-zinc-100">
        {transparency.enabled && transparency.showCheckerPreview && (
          <div
            data-testid="transparency-checker"
            aria-hidden="true"
            className="transparency-checker pointer-events-none fixed inset-0 z-0"
          />
        )}
        <div aria-hidden="true" className="app-canvas-bg pointer-events-none fixed inset-0 z-0" />
        <PlasmaBackground settings={plasma} />
        <div className="app-drawer-bg relative z-10 w-full max-w-md space-y-6 rounded-xl border border-zinc-200/80 p-8 dark:border-zinc-800/80">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/12 text-accent">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">{t.vaultLocked}</h1>
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Les données en clair ont été effacées de la mémoire locale. Déchiffrez l’enveloppe AES-256-GCM avec votre phrase secrète.
            </p>
          </div>
          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              value={unlockPass}
              onChange={(e) => setUnlockPass(e.target.value)}
              placeholder="Phrase secrète du coffre"
              aria-label="Unlock vault passphrase"
              autoFocus
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/90 px-3.5 py-2.5 text-sm outline-none focus:border-accent dark:border-zinc-800 dark:bg-zinc-950/90"
            />
            {unlockError && (
              <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                {unlockError}
              </p>
            )}
            <button
              type="submit"
              disabled={unlockBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-60"
            >
              <Unlock className="h-4 w-4" />
              {unlockBusy ? 'Déchiffrement…' : t.unlockVault}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col gap-3.5 overflow-y-auto px-3 py-3.5">
      {/* Brand */}
      <div className="flex items-center justify-between px-2">
        <button
          type="button"
          onClick={() => {
            setActiveNav('library');
            setScope({ type: 'all' });
            setSimilarSource(null);
            setMobileMenuOpen(false);
          }}
          className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-zinc-900 whitespace-nowrap dark:text-zinc-100"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <img
            src="/icon.png"
            alt=""
            className="h-7 w-7 shrink-0 rounded-lg object-cover ring-1 ring-black/10 dark:ring-white/10"
          />
          <span>{t.appName}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fermer le menu"
          className="rounded p-1 text-zinc-500 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Workspace Nav */}
      <nav aria-label="Main navigation" className="space-y-0.5">
        <button
          type="button"
          onClick={() => {
            setActiveNav('library');
            setMobileMenuOpen(false);
          }}
          className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
            activeNav === 'library'
              ? 'bg-zinc-200/75 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
          }`}
        >
          <Grid className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.navLibrary}</span>
        </button>
      </nav>

      {/* Library Filters */}
      <div className="space-y-0.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        {(
          [
            { type: 'all', label: t.all, count: counts.all, icon: Grid },
            { type: 'unsorted', label: t.unsorted, count: counts.unsorted, icon: Inbox },
            { type: 'recent', label: t.recent, count: counts.recent, icon: Clock },
            { type: 'duplicates', label: t.duplicates, count: counts.duplicates, icon: Copy },
            { type: 'trash', label: t.trash, count: counts.trash, icon: Trash2 },
          ] as const
        ).map((row) => {
          const Icon = row.icon;
          const active = activeNav === 'library' && scope.type === row.type && !similarSource;
          return (
            <button
              key={row.type}
              type="button"
              onClick={() => {
                setActiveNav('library');
                setSimilarSource(null);
                setScope({ type: row.type });
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors whitespace-nowrap ${
                active
                  ? 'bg-accent/12 font-medium text-accent dark:bg-accent/18'
                  : 'text-zinc-600 hover:bg-zinc-100/80 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">{row.count}</span>
            </button>
          );
        })}
      </div>

      {/* Folders */}
      <div className="space-y-1 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <div className="flex items-center justify-between px-2.5">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.folders}</span>
          <button
            type="button"
            onClick={() => setShowNewFolderInput((v) => !v)}
            aria-label={t.newFolder}
            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>
        {showNewFolderInput && (
          <form onSubmit={handleCreateFolder} className="px-2">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder={t.newFolder}
              autoFocus
              className="w-full rounded border border-zinc-200 bg-white/90 px-2 py-1 text-xs outline-none focus:border-accent dark:border-zinc-700 dark:bg-zinc-900"
            />
          </form>
        )}
        {folders.map((f) => {
          const active = activeNav === 'library' && scope.type === 'folder' && scope.id === f.id;
          const cnt = assets.filter((a) => !a.trashed && a.folderId === f.id).length;
          if (editingFolderId === f.id) {
            return (
              <form key={f.id} onSubmit={handleSaveFolderEdit} className="space-y-1 px-2 py-1">
                <input
                  type="text"
                  value={editingFolderName}
                  onChange={(e) => setEditingFolderName(e.target.value)}
                  autoFocus
                  className="w-full rounded border border-accent bg-white/95 px-2 py-1 text-xs outline-none dark:bg-zinc-900"
                />
                <div className="flex gap-1">
                  <button
                    type="submit"
                    className="flex-1 rounded bg-accent py-1 text-[11px] font-medium text-accent-fg"
                  >
                    {locale === 'fr' ? 'Enregistrer' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingFolderId(null)}
                    className="rounded border border-zinc-200 px-2 py-1 text-[11px] dark:border-zinc-700"
                  >
                    {locale === 'fr' ? 'Annuler' : 'Cancel'}
                  </button>
                </div>
              </form>
            );
          }
          return (
            <div
              key={f.id}
              className={`group flex w-full items-center justify-between gap-1 rounded-md px-2.5 py-1.5 text-[13px] transition-colors whitespace-nowrap ${
                active
                  ? 'bg-accent/12 font-medium text-accent dark:bg-accent/18'
                  : 'text-zinc-600 hover:bg-zinc-100/80 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveNav('library');
                  setSimilarSource(null);
                  setSelectedAssetId(null);
                  setSelectedIds([]);
                  setScope({ type: 'folder', id: f.id });
                  setMobileMenuOpen(false);
                }}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <Folder className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{f.name}</span>
              </button>
              <span className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  title={locale === 'fr' ? 'Renommer' : 'Rename'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingFolderId(f.id);
                    setEditingFolderName(f.name);
                  }}
                  className="hidden rounded p-0.5 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-900 group-hover:inline-flex dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title={locale === 'fr' ? 'Supprimer' : 'Delete'}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteFolder(f.id);
                  }}
                  className="hidden rounded p-0.5 text-zinc-400 hover:bg-red-100 hover:text-red-600 group-hover:inline-flex dark:hover:bg-red-950/60 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums group-hover:hidden">
                  {cnt}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Smart Folders */}
      <div className="space-y-1 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <div className="flex items-center justify-between px-2.5">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.smartFolders}</span>
          <button
            type="button"
            onClick={() => setShowNewSmartInput((v) => !v)}
            aria-label={t.newSmartFolder}
            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {showNewSmartInput && (
          <form onSubmit={handleCreateSmartFolder} className="space-y-1.5 px-2">
            <input
              type="text"
              value={newSmartName}
              onChange={(e) => setNewSmartName(e.target.value)}
              placeholder="Nom"
              className="w-full rounded border border-zinc-200 bg-white/90 px-2 py-1 text-xs outline-none focus:border-accent dark:border-zinc-700 dark:bg-zinc-900"
            />
            <input
              type="text"
              value={newSmartQuery}
              onChange={(e) => setNewSmartQuery(e.target.value)}
              placeholder="rating:>=4 -tag:brouillon"
              className="w-full rounded border border-zinc-200 bg-white/90 px-2 py-1 font-mono text-[11px] outline-none focus:border-accent dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              type="submit"
              className="w-full rounded bg-accent py-1 text-[11px] font-medium text-accent-fg hover:bg-accent-hover"
            >
              Créer
            </button>
          </form>
        )}
        {smartFolders.map((sf) => {
          const active = activeNav === 'library' && scope.type === 'smart' && scope.id === sf.id;
          const cnt = assets.filter(
            (a) => !a.trashed && matchesAssetQuery(a, sf.query, folderNameMap)
          ).length;
          if (editingSmartId === sf.id) {
            return (
              <form key={sf.id} onSubmit={handleSaveSmartEdit} className="space-y-1.5 px-2 py-1">
                <input
                  type="text"
                  value={editingSmartName}
                  onChange={(e) => setEditingSmartName(e.target.value)}
                  placeholder={locale === 'fr' ? 'Nom' : 'Name'}
                  autoFocus
                  className="w-full rounded border border-accent bg-white/95 px-2 py-1 text-xs outline-none dark:bg-zinc-900"
                />
                <input
                  type="text"
                  value={editingSmartQuery}
                  onChange={(e) => setEditingSmartQuery(e.target.value)}
                  placeholder="rating:>=4 -tag:draft"
                  className="w-full rounded border border-zinc-200 bg-white/95 px-2 py-1 font-mono text-[11px] outline-none focus:border-accent dark:border-zinc-700 dark:bg-zinc-900"
                />
                <div className="flex gap-1">
                  <button
                    type="submit"
                    className="flex-1 rounded bg-accent py-1 text-[11px] font-medium text-accent-fg"
                  >
                    {locale === 'fr' ? 'Enregistrer' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSmartId(null)}
                    className="rounded border border-zinc-200 px-2 py-1 text-[11px] dark:border-zinc-700"
                  >
                    {locale === 'fr' ? 'Annuler' : 'Cancel'}
                  </button>
                </div>
              </form>
            );
          }
          return (
            <div
              key={sf.id}
              title={sf.query}
              className={`group flex w-full items-center justify-between gap-1 rounded-md px-2.5 py-1.5 text-[13px] transition-colors whitespace-nowrap ${
                active
                  ? 'bg-accent/12 font-medium text-accent dark:bg-accent/18'
                  : 'text-zinc-600 hover:bg-zinc-100/80 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveNav('library');
                  setSimilarSource(null);
                  setSelectedAssetId(null);
                  setSelectedIds([]);
                  setScope({ type: 'smart', id: sf.id });
                  setMobileMenuOpen(false);
                }}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{sf.name}</span>
              </button>
              <span className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  title={locale === 'fr' ? 'Modifier' : 'Edit'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingSmartId(sf.id);
                    setEditingSmartName(sf.name);
                    setEditingSmartQuery(sf.query);
                  }}
                  className="hidden rounded p-0.5 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-900 group-hover:inline-flex dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title={locale === 'fr' ? 'Supprimer' : 'Delete'}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteSmartFolder(sf.id);
                  }}
                  className="hidden rounded p-0.5 text-zinc-400 hover:bg-red-100 hover:text-red-600 group-hover:inline-flex dark:hover:bg-red-950/60 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums group-hover:hidden">
                  {cnt}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Bottom Statistics, Settings & quick preferences */}
      <div className="mt-auto space-y-1.5 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <button
          type="button"
          data-testid="nav-stats-button"
          onClick={() => {
            setActiveNav('stats');
            setMobileMenuOpen(false);
          }}
          className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
            activeNav === 'stats'
              ? 'bg-zinc-200/75 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
          }`}
        >
          <BarChart3 className="h-4 w-4 shrink-0" />
          <span className="truncate">{STATS_NAV_LABELS[locale]}</span>
        </button>

        <button
          type="button"
          data-testid="nav-help-button"
          onClick={() => {
            setActiveNav('help');
            setMobileMenuOpen(false);
          }}
          className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
            activeNav === 'help'
              ? 'bg-zinc-200/75 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span className="truncate">{HELP_NAV_LABELS[locale]}</span>
        </button>

        <button
          type="button"
          data-testid="nav-settings-button"
          onClick={() => {
            setActiveNav('settings');
            setMobileMenuOpen(false);
          }}
          className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
            activeNav === 'settings'
              ? 'bg-zinc-200/75 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.navSettings}</span>
        </button>

        <div className="flex items-center justify-between gap-2 px-2">
          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            aria-label={darkMode ? t.lightMode : t.darkMode}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {darkMode ? t.lightMode : t.darkMode}
          </button>
          <select
            aria-label={t.languageLabel}
            value={locale}
            onChange={(e) => setLocale(e.target.value as LocaleCode)}
            className="rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs text-zinc-700 outline-none dark:border-zinc-700 dark:text-zinc-300"
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="relative flex min-h-screen text-[#1C1B18] dark:text-[#F4F4F5]"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        fileDragDepthRef.current += 1;
        setFileDragOver(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        fileDragDepthRef.current = Math.max(0, fileDragDepthRef.current - 1);
        if (fileDragDepthRef.current === 0) setFileDragOver(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        fileDragDepthRef.current = 0;
        setFileDragOver(false);
        void handleImportFiles(e.dataTransfer.files);
      }}
    >
      <FileDropOverlay visible={fileDragOver} locale={locale} />
      {/* Optional Checkerboard Preview for Transparency */}
      {transparency.enabled && transparency.showCheckerPreview && (
        <div
          data-testid="transparency-checker"
          aria-hidden="true"
          className="transparency-checker pointer-events-none fixed inset-0 z-0"
        />
      )}

      {/* Customizable Canvas Background Tint */}
      <div aria-hidden="true" className="app-canvas-bg pointer-events-none fixed inset-0 z-0" />

      {/* Animated Plasma Gradient Backdrop */}
      <PlasmaBackground settings={plasma} />

      {/* Desktop Sidebar */}
      <aside className="app-sidebar-bg relative z-20 hidden w-64 shrink-0 border-r border-[#E4E0D7]/80 lg:sticky lg:top-0 lg:block lg:h-screen dark:border-[#262930]/80">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="app-sidebar-bg relative z-10 w-68 max-w-[82vw] border-r border-[#E4E0D7] dark:border-[#262930]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Bar (compact, single-row, <=15% mobile height) */}
        <header className="app-header-bg sticky top-0 z-30 flex items-center gap-3 border-b border-[#E4E0D7]/80 px-4 py-3 lg:px-6 dark:border-[#262930]/80">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Ouvrir le menu"
            className="rounded-md p-2 text-zinc-600 hover:bg-zinc-100/80 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800/80"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Search input with AI Describe (✦), visual drop/paste, and clickable Syntax Help (?) */}
          <div
            className="relative flex-1 max-w-2xl"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith('image/')) {
                e.preventDefault();
                setVisualDropName(file.name);
                const match = assets.find((a) => a.kind === 'image' && !a.trashed);
                if (match) setSimilarSource(match);
              }
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeNav !== 'library') setActiveNav('library');
              }}
              placeholder={
                aiDescribeMode
                  ? locale === 'fr'
                    ? 'Décrivez une image (ex. affiche bleue Paris)…'
                    : 'Describe an image (e.g. blue poster Paris)…'
                  : t.searchPlaceholder
              }
              aria-label="Search library"
              className="w-full rounded-lg border border-zinc-200/80 bg-white/82 py-2 pl-9 pr-20 text-sm outline-none transition-colors focus:border-accent dark:border-zinc-800/80 dark:bg-[#14171D]/78"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              <button
                type="button"
                data-testid="ai-describe-toggle"
                onClick={() => setAiDescribeMode((v) => !v)}
                aria-pressed={aiDescribeMode}
                title={locale === 'fr' ? 'Décrire l’image (IA locale)' : 'Describe image (on-device AI)'}
                className={`rounded-md p-1 transition-colors ${
                  aiDescribeMode
                    ? 'bg-accent text-accent-fg'
                    : 'text-zinc-400 hover:bg-zinc-100 hover:text-accent dark:hover:bg-zinc-800'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                data-testid="search-help-trigger"
                onClick={() => setShowSearchHelp((v) => !v)}
                aria-expanded={showSearchHelp}
                aria-label={locale === 'fr' ? 'Aide syntaxe de recherche' : 'Search syntax help'}
                title={locale === 'fr' ? 'Exemples de syntaxe' : 'Syntax examples'}
                className={`rounded-md p-1 transition-colors ${
                  showSearchHelp
                    ? 'bg-accent/15 text-accent'
                    : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
            </div>

            {visualDropName && (
              <div className="absolute left-0 top-full z-30 mt-1 flex items-center gap-2 rounded-lg border border-accent/40 bg-white px-2.5 py-1 text-[11px] shadow-md dark:bg-zinc-900">
                <span className="truncate font-medium text-zinc-700 dark:text-zinc-200">
                  {visualDropName}
                </span>
                <button
                  type="button"
                  onClick={() => setVisualDropMode((m) => (m === 'content' ? 'colors' : 'content'))}
                  className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent"
                >
                  {visualDropMode === 'content'
                    ? locale === 'fr' ? 'Contenu' : 'Content'
                    : locale === 'fr' ? 'Couleurs' : 'Colors'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVisualDropName(null);
                    setSimilarSource(null);
                  }}
                  aria-label="Clear visual search"
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            <SearchHelpPopover
              open={showSearchHelp}
              locale={locale}
              onSelectExample={(q) => {
                setAiDescribeMode(false);
                setSearchQuery(q);
                if (activeNav !== 'library') setActiveNav('library');
              }}
              onClose={() => setShowSearchHelp(false)}
            />
          </div>

          <div className="ml-auto flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              tabIndex={-1}
              className="hidden"
              onClick={(e) => {
                e.currentTarget.value = '';
              }}
              onChange={(e) => {
                void handleImportFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => {
                setShowThemeDrawer((v) => !v);
                if (!showThemeDrawer) setSelectedAssetId(null);
              }}
              aria-expanded={showThemeDrawer}
              aria-label={locale === 'fr' ? 'Ouvrir les 60 thèmes et le fond plasma' : 'Open 60 themes and plasma background'}
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showThemeDrawer
                  ? 'border-accent bg-accent/12 text-accent'
                  : 'border-zinc-200/80 bg-white/82 text-zinc-700 hover:bg-white dark:border-zinc-800/80 dark:bg-[#14171D]/78 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/25"
                style={{
                  background: `linear-gradient(135deg, var(--theme-accent) 0%, var(--plasma-c2) 100%)`,
                }}
              />
              <span className="hidden md:inline">{locale === 'fr' ? 'Thèmes' : 'Themes'}</span>
            </button>
            <button
              type="button"
              data-testid="save-url-trigger"
              onClick={() => setShowSaveUrlModal(true)}
              aria-label={locale === 'fr' ? 'Enregistrer une URL' : 'Save URL'}
              title={locale === 'fr' ? 'Enregistrer un site ou post' : 'Save website or post'}
              className="hidden rounded-lg border border-zinc-200/80 bg-white/82 p-2 text-zinc-700 transition-colors hover:bg-white sm:inline-flex dark:border-zinc-800/80 dark:bg-[#14171D]/78 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Globe className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="quick-wall-trigger"
              onClick={() => setShowQuickWall(true)}
              aria-label={locale === 'fr' ? 'Mur rapide (⌘K)' : 'Quick Wall (⌘K)'}
              title={locale === 'fr' ? 'Mur rapide (⌘K / Ctrl+K)' : 'Quick Wall (⌘K / Ctrl+K)'}
              className="hidden rounded-lg border border-zinc-200/80 bg-white/82 p-2 text-zinc-700 transition-colors hover:bg-white md:inline-flex dark:border-zinc-800/80 dark:bg-[#14171D]/78 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Grid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="shortcuts-trigger"
              onClick={() => setShowShortcutsModal(true)}
              aria-label={locale === 'fr' ? 'Raccourcis clavier' : 'Keyboard shortcuts'}
              title={locale === 'fr' ? 'Raccourcis (?)' : 'Shortcuts (?)'}
              className="hidden rounded-lg border border-zinc-200/80 bg-white/82 p-2 text-zinc-700 transition-colors hover:bg-white md:inline-flex dark:border-zinc-800/80 dark:bg-[#14171D]/78 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowEagleModal(true)}
              className="hidden rounded-lg border border-zinc-200/80 bg-white/82 px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-white sm:inline-flex whitespace-nowrap dark:border-zinc-800/80 dark:bg-[#14171D]/78 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {t.importEagle}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={t.importFiles}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-accent-fg transition-colors hover:bg-accent-hover whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.importFiles}</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main
          onClick={(e) => {
            if (activeNav !== 'library') return;
            const target = e.target as HTMLElement | null;
            if (
              target &&
              !target.closest(
                'button, a, input, select, textarea, tr, [role="dialog"], [draggable="true"]'
              )
            ) {
              setSelectedAssetId(null);
              setSelectedIds([]);
              setSelectMode(false);
              setLastSelectedId(null);
              setShowThemeDrawer(false);
            }
          }}
          className={`flex-1 transition-[padding] duration-300 ease-out ${selectedAsset && activeNav === 'library' ? 'lg:pr-[28rem]' : ''}`}
        >
          {activeNav === 'library' && (
            <div key={`lib-${scope.type}-${formatTab}`} className="animate-sooty-view space-y-4 px-4 py-5 lg:px-6">
              {/* Quiet Sooty-inspired rotating editorial line + format filter strip */}
              <div className="flex flex-col gap-3 border-b border-[#E4E0D7] pb-4 dark:border-[#262930]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm text-[#6B675E] dark:text-zinc-400">
                    <span>{locale === 'fr' ? 'Votre inspiration, ' : 'Your inspiration, '}</span>
                    <span
                      key={phraseIndex}
                      className="inline-block animate-sooty-phrase font-medium text-[#1C1B18] dark:text-zinc-100"
                    >
                      {rotatingPhrases[phraseIndex]}
                    </span>
                  </p>
                  <span className="text-xs font-mono text-[#6B675E] dark:text-zinc-500 tabular-nums">
                    {locale === 'fr' ? 'Local-first · Zéro-connaissance' : 'Local-first · Zero-knowledge'}
                  </span>
                </div>

                {/* Format tabs echoing sooty.app/fr/ */}
                <div
                  role="tablist"
                  aria-label="Filter by asset format"
                  className="flex items-center gap-1 overflow-x-auto pb-0.5"
                >
                  {(
                    [
                      { id: 'all', code: 'ALL' },
                      { id: 'image', code: 'JPG' },
                      { id: 'raw', code: 'CR3' },
                      { id: 'design', code: 'PSD' },
                      { id: 'video', code: 'MP4' },
                      { id: 'audio', code: 'WAV' },
                      { id: 'model3d', code: 'GLB' },
                      { id: 'font', code: 'TTF' },
                      { id: 'spreadsheet', code: 'CSV' },
                      { id: 'pdf', code: 'PDF' },
                      { id: 'markdown', code: 'MD' },
                      { id: 'ebook', code: 'EPUB' },
                      { id: 'web', code: 'POST' },
                    ] as const
                  ).map((tab) => {
                    const active = formatTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setFormatTab(tab.id)}
                        className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-accent text-accent-fg shadow-sm'
                            : 'text-[#6B675E] hover:bg-[#E7E3DA]/80 hover:text-[#1C1B18] dark:text-zinc-400 dark:hover:bg-zinc-800/75 dark:hover:text-zinc-100'
                        }`}
                      >
                        {tab.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h1 className="text-lg font-semibold tracking-tight text-[#1C1B18] dark:text-zinc-100">
                    {currentScopeTitle}
                  </h1>
                  <span className="text-xs font-mono tabular-nums text-[#6B675E] dark:text-zinc-400">
                    {filteredAssets.length} {t.itemsCount}
                  </span>
                  {(similarSource || searchQuery || colorHex || formatTab !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimilarSource(null);
                        setSearchQuery('');
                        setColorHex(null);
                        setFormatTab('all');
                      }}
                      className="text-xs text-accent hover:underline"
                    >
                      {t.clearFilters}
                    </button>
                  )}
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const sfName =
                          searchQuery.trim().length > 22
                            ? `${searchQuery.trim().slice(0, 22)}…`
                            : searchQuery.trim();
                        const newSf: SmartFolderItem = {
                          id: `sf-${Date.now()}`,
                          name: sfName,
                          query: searchQuery.trim(),
                        };
                        setSmartFolders((prev) => [...prev, newSf]);
                        notify(
                          locale === 'fr'
                            ? `Dossier intelligent « ${sfName} » créé.`
                            : `Smart Folder “${sfName}” saved.`
                        );
                      }}
                      className="text-xs font-medium text-accent hover:underline"
                    >
                      {locale === 'fr' ? '+ Dossier intelligent' : '+ Save Smart Folder'}
                    </button>
                  )}
                  {scope.type === 'duplicates' && filteredAssets.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setUndoSnapshot(assets);
                        const sorted = [...filteredAssets].sort(
                          (a, b) => b.rating - a.rating || b.sizeBytes - a.sizeBytes
                        );
                        const keeper = sorted[0];
                        const dups = sorted.slice(1).map((d) => d.id);
                        setAssets((prev) => mergeDuplicateGroup(prev, keeper.id, dups));
                        notify(
                          locale === 'fr'
                            ? `Doublons fusionnés dans ${keeper.name}.`
                            : `Merged duplicates into ${keeper.name}.`
                        );
                      }}
                      className="rounded-md bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/25"
                    >
                      {locale === 'fr' ? 'Fusionner doublons' : 'Merge duplicates'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="select-mode-toggle"
                    onClick={() => {
                      setSelectMode((v) => {
                        if (v) setSelectedIds([]);
                        return !v;
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      selectMode || selectedIds.length > 0
                        ? 'border-accent bg-accent/12 text-accent'
                        : 'border-[#E4E0D7]/90 bg-white/82 text-[#3F3C36] hover:bg-white dark:border-[#262930]/90 dark:bg-[#141619]/78 dark:text-zinc-300'
                    }`}
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    {selectedIds.length > 0
                      ? `${selectedIds.length}`
                      : locale === 'fr'
                      ? 'Sélection'
                      : 'Select'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowColorBar((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      colorHex || showColorBar
                        ? 'border-accent bg-accent/12 text-accent'
                        : 'border-[#E4E0D7]/90 bg-white/82 text-[#3F3C36] hover:bg-white dark:border-[#262930]/90 dark:bg-[#141619]/78 dark:text-zinc-300'
                    }`}
                  >
                    <Palette className="h-3.5 w-3.5" />
                    {colorHex ? `${colorHex} ≥${minCoverage}%` : t.colorFilter}
                  </button>

                  <select
                    aria-label="Sort assets"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="rounded-md border border-[#E4E0D7]/90 bg-white/82 px-2.5 py-1.5 text-xs text-[#3F3C36] outline-none dark:border-[#262930]/90 dark:bg-[#141619]/78 dark:text-zinc-300"
                  >
                    <option value="recent">{t.sortRecent}</option>
                    <option value="rating">{t.sortRating}</option>
                    <option value="size">{t.sortSize}</option>
                    <option value="name">{t.sortName}</option>
                    <option value="color">{t.sortColor}</option>
                  </select>

                  <LibraryDisplayBar
                    layout={layout}
                    displayPrefs={displayPrefs}
                    locale={locale}
                    onChangeLayout={setLayout}
                    onUpdateDisplayPrefs={handleUpdateDisplayPrefs}
                  />
                </div>
              </div>

              {/* Color Spectrum & Coverage Filter Bar */}
              {showColorBar && (
                <div className="app-surface-bg flex flex-wrap items-center gap-4 rounded-lg border border-zinc-200/80 px-4 py-3 text-xs dark:border-zinc-800/80">
                  <div className="flex items-center gap-1.5">
                    {COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Filter color ${hex}`}
                        onClick={() => setColorHex(colorHex === hex ? null : hex)}
                        style={{ backgroundColor: hex }}
                        className={`h-6 w-6 rounded-md border transition-transform ${
                          colorHex === hex
                            ? 'scale-110 border-zinc-900 ring-2 ring-accent/40 dark:border-white'
                            : 'border-black/15 hover:scale-105'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom color picker"
                      value={colorHex ?? '#2B5F56'}
                      onChange={(e) => setColorHex(e.target.value.toUpperCase())}
                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {t.minCoverage} <span className="font-mono text-zinc-900 dark:text-zinc-100">≥ {minCoverage}%</span>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      step={5}
                      value={minCoverage}
                      onChange={(e) => setMinCoverage(Number(e.target.value))}
                      className="w-28 accent-accent"
                    />
                  </label>
                </div>
              )}

              <FileAnalysisReport
                entries={analysisReport}
                locale={locale}
                analyzing={analyzingFiles}
                onSelectAsset={(id) => {
                  setShowThemeDrawer(false);
                  setSelectedAssetId(id);
                }}
                onDismiss={() => setAnalysisReport([])}
              />

              {/* Asset Content */}
              {filteredAssets.length === 0 ? (
                <div className="app-card-bg flex flex-col items-center justify-center rounded-xl border border-zinc-200/80 px-6 py-20 text-center dark:border-zinc-800/80">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {t.noResultsTitle}
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                    {t.noResultsDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setColorHex(null);
                      setSimilarSource(null);
                      setScope({ type: 'all' });
                    }}
                    className="mt-4 rounded-md bg-zinc-900 px-4 py-2 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    {t.clearFilters}
                  </button>
                </div>
              ) : layout === 'table' ? (
                <div className="app-card-bg overflow-x-auto rounded-lg border border-zinc-200/80 dark:border-zinc-800/80">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-200/80 bg-zinc-50/70 text-zinc-500 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:text-zinc-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">{locale === 'fr' ? 'Nom' : 'Name'}</th>
                        <th className="hidden px-4 py-2.5 font-medium md:table-cell">{locale === 'fr' ? 'Dossier' : 'Folder'}</th>
                        <th className="px-4 py-2.5 font-medium">Format</th>
                        <th className="hidden px-4 py-2.5 font-medium lg:table-cell">Palette</th>
                        <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Tags</th>
                        <th className="px-4 py-2.5 font-medium text-right">{locale === 'fr' ? 'Note' : 'Rating'}</th>
                        <th className="px-4 py-2.5 font-medium text-right">{locale === 'fr' ? 'Taille' : 'Size'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100/80 dark:divide-zinc-800/70">
                      {filteredAssets.map((a) => {
                        const showPalette = shouldShowCardPalette(a, displayPrefs.showPalette);
                        return (
                          <tr
                            key={a.id}
                            onClick={(e) => handleAssetClick(a.id, e)}
                            onDoubleClick={() => handleAssetDoubleClick(a.id)}
                            className={`cursor-pointer transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50 ${
                              selectedIds.includes(a.id) ? 'bg-accent/10' : ''
                            }`}
                          >
                            <td className="px-4 py-2 font-medium text-zinc-900 dark:text-zinc-100">
                              <span className="inline-flex items-center gap-2.5">
                                <span className="h-8 w-10 shrink-0 overflow-hidden rounded border border-black/10 bg-zinc-100 dark:border-white/10 dark:bg-zinc-900">
                                  {a.previewUrl ? (
                                    <img
                                      src={a.previewUrl}
                                      alt=""
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <span className="flex h-full w-full items-center justify-center font-mono text-[9px] uppercase text-zinc-400">
                                      {a.ext}
                                    </span>
                                  )}
                                </span>
                                {(a.kind === 'audio' || a.kind === 'video') && (
                                  <button
                                    type="button"
                                    aria-label={playingAssetId === a.id ? `Stop ${a.name}` : `Play ${a.name}`}
                                    aria-pressed={playingAssetId === a.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setShowThemeDrawer(false);
                                      handleToggleQuickPlay(a.id);
                                    }}
                                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                                      playingAssetId === a.id
                                        ? 'bg-accent text-accent-fg'
                                        : 'bg-accent/15 text-accent hover:bg-accent hover:text-accent-fg'
                                    }`}
                                    title={playingAssetId === a.id ? `Arrêter ${a.name}` : `Lire ${a.name}`}
                                  >
                                    {playingAssetId === a.id ? (
                                      <Square className="h-2.5 w-2.5 fill-current" />
                                    ) : (
                                      <Play className="ml-0.5 h-3 w-3" />
                                    )}
                                  </button>
                                )}
                                <span className="max-w-[14rem] truncate">{a.name}</span>
                              </span>
                            </td>
                            <td className="hidden px-4 py-2 text-zinc-500 md:table-cell dark:text-zinc-400">
                              {a.folderId ? folderNameMap[a.folderId] ?? '—' : t.unsorted}
                            </td>
                            <td className="px-4 py-2 font-mono uppercase text-zinc-500 dark:text-zinc-400">
                              {a.ext}
                            </td>
                            <td className="hidden px-4 py-2 lg:table-cell">
                              {showPalette ? (
                                <span className="inline-flex items-center -space-x-1">
                                  {a.colors.slice(0, 4).map((sw, sIdx) => (
                                    <span
                                      key={`${sw.hex}-${sIdx}`}
                                      title={`${sw.hex} · ${sw.coverage}%`}
                                      style={{ backgroundColor: sw.hex }}
                                      className="h-4 w-4 rounded-full ring-1 ring-white dark:ring-zinc-900"
                                    />
                                  ))}
                                </span>
                              ) : (
                                <span className="text-zinc-400">—</span>
                              )}
                            </td>
                            <td className="hidden px-4 py-2 text-zinc-500 sm:table-cell dark:text-zinc-400">
                              {a.tags.slice(0, 3).join(' · ') || '—'}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                              {a.rating > 0 ? `${a.rating}/5` : '—'}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                              {formatBytes(a.sizeBytes)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : layout === 'masonry' ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span>
                      {locale === 'fr'
                        ? `Masonry · ${activeMasonryPreset.nameFr} — glissez une carte (ou plusieurs sélectionnées) pour réorganiser`
                        : `Masonry · ${activeMasonryPreset.nameEn} — drag a card (or selected group) to reorder`}
                    </span>
                    <div className="flex items-center gap-2">
                      {draggingAssetIds.length > 0 && (
                        <span className="rounded bg-accent px-2 py-0.5 font-medium text-accent-fg">
                          {draggingAssetIds.length}{' '}
                          {locale === 'fr' ? 'en déplacement' : 'moving'}
                        </span>
                      )}
                      {customOrder.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCustomOrder([])}
                          className="rounded border border-[#E4E0D7] px-2 py-0.5 text-[10.5px] font-medium text-zinc-700 hover:border-accent dark:border-[#2A2E37] dark:text-zinc-300"
                        >
                          {locale === 'fr' ? 'Réinitialiser l’ordre' : 'Reset order'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    key={`masonry-${masonryStyle}-${displayPrefs.tileSize}-${displayPrefs.aspect}`}
                    data-testid="library-masonry"
                    data-masonry-style={masonryStyle}
                    style={{ gap: `${activeMasonryPreset.gapPx}px` }}
                    className="flex flex-wrap items-start"
                  >
                    {filteredAssets.map((asset, idx) => renderAssetCard(asset, idx, true))}
                  </div>
                </div>
              ) : layout === 'timeline' ? (
                <div data-testid="library-timeline" className="space-y-6">
                  {timelineGroups.map((group) => (
                    <section key={group.key} className="space-y-3">
                      <div className="flex items-center gap-3">
                        <h2 className="text-xs font-semibold tracking-wide text-zinc-700 dark:text-zinc-200">
                          {group.label}
                        </h2>
                        <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                          {group.assets.length}
                        </span>
                        <div className="h-px flex-1 bg-[#E4E0D7]/90 dark:bg-[#262930]/90" />
                      </div>
                      <div className={`grid gap-4 ${gridColsClass}`}>
                        {group.assets.map((asset, idx) => renderAssetCard(asset, idx, false))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div
                  data-testid={layout === 'contact' ? 'library-contact' : 'library-grid'}
                  className={`grid ${layout === 'contact' ? 'gap-2.5' : 'gap-4'} ${gridColsClass}`}
                >
                  {filteredAssets.map((asset, idx) => renderAssetCard(asset, idx, false))}
                </div>
              )}
            </div>
          )}

          {activeNav === 'stats' && (
            <StatisticsPanel
              assets={assets}
              folders={folders}
              locale={locale}
              onJumpToScope={(nextScope) => {
                setSimilarSource(null);
                setFormatTab('all');
                setSearchQuery('');
                setColorHex(null);
                setScope(nextScope);
                setActiveNav('library');
              }}
              onJumpToFormat={(kind) => {
                setSimilarSource(null);
                setScope({ type: 'all' });
                setSearchQuery('');
                setColorHex(null);
                setFormatTab(kind);
                setActiveNav('library');
              }}
              onJumpToSearch={(query) => {
                setSimilarSource(null);
                setScope({ type: 'all' });
                setFormatTab('all');
                setColorHex(null);
                setSearchQuery(query);
                setActiveNav('library');
              }}
              onJumpToColor={(hex) => {
                setSimilarSource(null);
                setScope({ type: 'all' });
                setFormatTab('all');
                setSearchQuery('');
                setColorHex(hex);
                setShowColorBar(true);
                setActiveNav('library');
              }}
              onSelectAsset={(assetId) => {
                setSimilarSource(null);
                setScope({ type: 'all' });
                setFormatTab('all');
                setSearchQuery('');
                setColorHex(null);
                setShowThemeDrawer(false);
                setSelectedAssetId(assetId);
                setActiveNav('library');
              }}
            />
          )}

          {activeNav === 'help' && (
            <HelpPanel
              locale={locale}
              onOpenNav={(section) => {
                setActiveNav(section);
                setMobileMenuOpen(false);
              }}
              onOpenSettingsTab={(tab) => {
                setSettingsTab(tab);
                setActiveNav('settings');
                setMobileMenuOpen(false);
              }}
              onRunSearch={(query) => {
                setSimilarSource(null);
                setScope({ type: 'all' });
                setFormatTab('all');
                setColorHex(null);
                setSearchQuery(query);
                setActiveNav('library');
              }}
              onOpenQuickWall={() => setShowQuickWall(true)}
              onOpenSaveUrl={() => setShowSaveUrlModal(true)}
              onOpenShortcuts={() => setShowShortcutsModal(true)}
            />
          )}

          {activeNav === 'settings' && (
            <div className="animate-sooty-view mx-auto max-w-5xl space-y-6 p-6 lg:p-10">
              <div className="space-y-4">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {t.navSettings}
                </h1>

                <div
                  role="tablist"
                  aria-label={t.navSettings}
                  className="flex items-center gap-1 overflow-x-auto border-b border-[#E4E0D7] pb-2 dark:border-[#262930]"
                >
                  {(
                    [
                      { id: 'general', label: SETTINGS_GENERAL_LABELS[locale], icon: Settings },
                      { id: 'connections', label: CONNECTIONS_TAB_LABELS[locale], icon: Plug },
                      { id: 'ai', label: t.navAi, icon: Sparkles },
                      { id: 'plugins', label: t.navPlugins, icon: Puzzle },
                      { id: 'security', label: t.navSecurity, icon: Shield },
                      { id: 'architecture', label: t.navArchitecture, icon: TerminalSquare },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = settingsTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`settings-tab-${tab.id}`}
                        aria-selected={active}
                        aria-controls={`settings-panel-${tab.id}`}
                        onClick={() => setSettingsTab(tab.id)}
                        className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-accent text-accent-fg shadow-sm'
                            : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {settingsTab === 'general' && (
                <div
                  role="tabpanel"
                  id="settings-panel-general"
                  aria-labelledby="settings-tab-general"
                  className="animate-sooty-view space-y-6"
                >
                  <SaveSettingsCard
                    snapshot={currentSettingsSnapshot}
                    isDirty={isSettingsDirty}
                    lastSavedAt={lastSavedAt}
                    locale={locale}
                    onSave={handleSaveSettings}
                    onImport={handleImportSettings}
                  />

                  {/* 40 Color Themes & Plasma Gradient Studio */}
                  <div className="app-card-bg rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90 sm:p-6">
                    <ThemePanel
                      themeId={activeTheme.id}
                      darkMode={darkMode}
                      plasma={plasma}
                      transparency={transparency}
                      locale={locale}
                      onSelectTheme={setThemeId}
                      onToggleDarkMode={() => setDarkMode((v) => !v)}
                      onUpdatePlasma={handleUpdatePlasma}
                      onUpdateTransparency={handleUpdateTransparency}
                      onResetAppearance={handleResetAppearance}
                    />
                  </div>

                  {/* 10 Masonry Layout Styles */}
                  <MasonryStylePicker
                    value={masonryStyle}
                    locale={locale}
                    onChange={(nextStyle) => {
                      setMasonryStyle(nextStyle);
                      notify(
                        locale === 'fr'
                          ? `Style Masonry : ${getMasonryStyle(nextStyle).nameFr}`
                          : `Masonry style: ${getMasonryStyle(nextStyle).nameEn}`
                      );
                    }}
                    onOpenMasonryView={() => {
                      setLayout('masonry');
                      setActiveNav('library');
                    }}
                  />

                  <UpdatesSettingsCard
                    result={updateResult}
                    checking={checkingUpdate}
                    prefs={updaterPrefs}
                    locale={locale}
                    onCheckNow={() => void runUpdateCheck(true)}
                    onToggleAutoCheck={(autoCheck) =>
                      setUpdaterPrefs((prev) => ({ ...prev, autoCheck }))
                    }
                    onOpenModal={() => setShowUpdateModal(true)}
                  />

                  <div className="app-card-bg divide-y divide-zinc-200/80 rounded-lg border border-zinc-200/80 dark:divide-zinc-800/80 dark:border-zinc-800/80">
                    <div className="flex items-center justify-between p-5">
                      <div>
                        <div className="text-sm font-medium">{t.languageLabel}</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          10 langues, changement immédiat
                        </div>
                      </div>
                      <select
                        aria-label="Select application language"
                        value={locale}
                        onChange={(e) => setLocale(e.target.value as LocaleCode)}
                        className="rounded-md border border-zinc-200 bg-transparent px-3 py-1.5 text-xs dark:border-zinc-700"
                      >
                        {LOCALE_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.nativeLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between p-5">
                      <div>
                        <div className="text-sm font-medium">Taille de la grille</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          Densité des vignettes
                        </div>
                      </div>
                      <select
                        aria-label="Grid density"
                        value={displayPrefs.tileSize}
                        onChange={(e) => handleUpdateDisplayPrefs({ tileSize: e.target.value as TileSize })}
                        className="rounded-md border border-zinc-200 bg-transparent px-3 py-1.5 text-xs dark:border-zinc-700"
                      >
                        <option value="compact">Compacte</option>
                        <option value="normal">Standard</option>
                        <option value="large">Grande</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between p-5">
                      <div>
                        <div className="text-sm font-medium">Réinitialiser les données de démo</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          Restaure la bibliothèque initiale
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAssets(SEED_ASSETS);
                          setFolders(SEED_FOLDERS);
                          setSmartFolders(SEED_SMART_FOLDERS);
                          setPlugins(SEED_PLUGINS);
                          setPlans([]);
                          setSearchQuery('');
                          setColorHex(null);
                          setSimilarSource(null);
                          notify('Bibliothèque de démonstration restaurée.');
                        }}
                        className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        Restaurer
                      </button>
                    </div>
                  </div>

                  <LibraryHistoryAndGroupsCard
                    assets={assets}
                    folders={folders}
                    smartFolders={smartFolders}
                    tagGroups={tagGroups}
                    historySnapshots={historySnapshots}
                    locale={locale}
                    onSaveSnapshot={(label) => {
                      const snap = createHistorySnapshot(assets, label);
                      setHistorySnapshots((prev) => [snap, ...prev].slice(0, 15));
                      notify(locale === 'fr' ? `Instantané « ${snap.label} » enregistré.` : `Snapshot “${snap.label}” saved.`);
                    }}
                    onRestoreSnapshot={(snap) => {
                      setUndoSnapshot(assets);
                      setAssets((prev) => restoreHistorySnapshot(prev, snap));
                      notify(locale === 'fr' ? `État « ${snap.label} » restauré.` : `Restored “${snap.label}”.`);
                    }}
                    onDeleteSnapshot={(id) =>
                      setHistorySnapshots((prev) => prev.filter((s) => s.id !== id))
                    }
                    onUpdateTagGroups={setTagGroups}
                  />
                </div>
              )}

              {settingsTab === 'connections' && (
                <div
                  role="tabpanel"
                  id="settings-panel-connections"
                  aria-labelledby="settings-tab-connections"
                  className="animate-sooty-view"
                >
                  <ConnectionsSettingsPanel
                    connections={aiConnections}
                    apiConfig={localApiConfig}
                    folders={folders}
                    assets={assets}
                    smartFolders={smartFolders}
                    tagGroups={tagGroups}
                    plugins={plugins}
                    locale={locale}
                    onUpdateConnection={(id, patch) =>
                      setAiConnections((prev) =>
                        prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
                      )
                    }
                    onUpdateApiConfig={(patch) =>
                      setLocalApiConfig((prev) => ({ ...prev, ...patch }))
                    }
                    onOpenPluginsTab={() => setSettingsTab('plugins')}
                  />
                </div>
              )}

              {settingsTab === 'ai' && (
                <div
                  role="tabpanel"
                  id="settings-panel-ai"
                  aria-labelledby="settings-tab-ai"
                  className="animate-sooty-view"
                >
                  <AiAssistantPanel
                    embedded
                    assets={assets}
                    plans={plans}
                    aiSearchSettings={aiSearchSettings}
                    t={t}
                    onCreatePlan={handleCreatePlan}
                    onApprovePlan={handleApprovePlan}
                    onRejectPlan={handleRejectPlan}
                    onUndoPlan={handleUndoPlan}
                    onUpdateAiSearchSettings={(patch) =>
                      setAiSearchSettings((prev) => ({ ...prev, ...patch }))
                    }
                  />
                </div>
              )}

              {settingsTab === 'plugins' && (
                <div
                  role="tabpanel"
                  id="settings-panel-plugins"
                  aria-labelledby="settings-tab-plugins"
                  className="animate-sooty-view"
                >
                  <PluginsCenterPanel
                    embedded
                    plugins={plugins}
                    t={t}
                    onToggleInstall={handleTogglePlugin}
                    onRunBatchPlugin={handleRunBatchPlugin}
                  />
                </div>
              )}

              {settingsTab === 'security' && (
                <div
                  role="tabpanel"
                  id="settings-panel-security"
                  aria-labelledby="settings-tab-security"
                  className="animate-sooty-view"
                >
                  <SecurityVaultPanel
                    embedded
                    hasVault={Boolean(envelope)}
                    envelopeMeta={envelope}
                    t={t}
                    onLockWithPassphrase={handleLockWithPassphrase}
                    onExportEncrypted={handleExportEncrypted}
                    onImportEncrypted={handleImportEncrypted}
                  />
                </div>
              )}

              {settingsTab === 'architecture' && (
                <div
                  role="tabpanel"
                  id="settings-panel-architecture"
                  aria-labelledby="settings-tab-architecture"
                  className="animate-sooty-view"
                >
                  <ArchitectureAndTeamPanel embedded t={t} />
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Theme & Plasma Slide-over Drawer */}
      {showThemeDrawer && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <button
            type="button"
            aria-label={locale === 'fr' ? 'Fermer les thèmes' : 'Close themes'}
            className="fixed inset-0 bg-black/20 backdrop-blur-[1px]"
            onClick={() => setShowThemeDrawer(false)}
          />
          <aside
            aria-label={locale === 'fr' ? 'Studio de thèmes et fond plasma' : 'Theme and plasma studio'}
            className="animate-sooty-drawer app-drawer-bg relative z-10 flex h-full w-full max-w-[26.5rem] flex-col border-l border-[#E4E0D7]/90 shadow-2xl dark:border-[#262930]/90"
          >
            <ThemePanel
              compact
              themeId={activeTheme.id}
              darkMode={darkMode}
              plasma={plasma}
              transparency={transparency}
              locale={locale}
              onSelectTheme={setThemeId}
              onToggleDarkMode={() => setDarkMode((v) => !v)}
              onUpdatePlasma={handleUpdatePlasma}
              onUpdateTransparency={handleUpdateTransparency}
              onResetAppearance={handleResetAppearance}
              onClose={() => setShowThemeDrawer(false)}
            />
          </aside>
        </div>
      )}

      {/* Inspector Drawer */}
      {selectedAsset && activeNav === 'library' && !showThemeDrawer && (
        <AssetInspector
          asset={selectedAsset}
          folders={folders}
          plugins={plugins}
          t={t}
          autoPlayMedia={autoPlayMedia}
          mediaCommand={mediaCommand}
          onPlayingChange={handlePlayingChange}
          onClose={() => {
            setAutoPlayMedia(false);
            setPlayingAssetId(null);
            setSelectedAssetId(null);
          }}
          onUpdate={handleUpdateAsset}
          onTrashToggle={handleTrashToggle}
          onDeleteForever={handleDeleteForever}
          onFindSimilar={(a) => {
            setSimilarSource(a);
            setAutoPlayMedia(false);
            setPlayingAssetId(null);
            setSelectedAssetId(null);
          }}
          onFilterByColor={(hex) => {
            setColorHex(hex);
            setShowColorBar(true);
            setAutoPlayMedia(false);
            setPlayingAssetId(null);
            setSelectedAssetId(null);
          }}
          onRunPlugin={handleRunPluginOnAsset}
        />
      )}

      {/* Eagle Modal */}
      {showEagleModal && (
        <EagleImportModal
          onClose={() => setShowEagleModal(false)}
          onImport={(imported) => {
            setAssets((prev) => [...imported, ...prev]);
            setActiveNav('library');
            notify(`${imported.length} élément(s) importés depuis Eagle sans altérer la source.`);
          }}
        />
      )}

      {/* Save Website / Post URL Modal */}
      {showSaveUrlModal && (
        <SaveUrlModal
          folders={folders}
          locale={locale}
          onSave={(newAsset) => {
            setAssets((prev) => [newAsset, ...prev]);
            setActiveNav('library');
            notify(
              locale === 'fr'
                ? `Page ${newAsset.webMeta?.domain ?? ''} enregistrée.`
                : `Saved ${newAsset.webMeta?.domain ?? 'webpage'}.`
            );
          }}
          onClose={() => setShowSaveUrlModal(false)}
        />
      )}

      {/* Keyboard Shortcuts & Search Syntax Modal */}
      {showShortcutsModal && (
        <ShortcutsModal locale={locale} onClose={() => setShowShortcutsModal(false)} />
      )}

      {/* Spotlight-style Quick Library Wall */}
      {showQuickWall && (
        <QuickWallModal
          assets={assets}
          folderNames={folderNameMap}
          locale={locale}
          onPickAsset={(id) => {
            setSelectedAssetId(id);
            setActiveNav('library');
          }}
          onClose={() => setShowQuickWall(false)}
        />
      )}

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && (
        <CompareModal
          assets={assets.filter((a) => selectedIds.includes(a.id))}
          locale={locale}
          onRate={(id, rating) => handleUpdateAsset(id, { rating })}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      {/* Floating Batch Operations Bar */}
      {activeNav === 'library' && (
        <BatchActionBar
          selectedIds={selectedIds}
          folders={folders}
          locale={locale}
          canUndo={undoSnapshot !== null}
          onUndo={() => {
            if (!undoSnapshot) return;
            setAssets(undoSnapshot);
            setUndoSnapshot(null);
            notify(locale === 'fr' ? 'Dernière action annulée.' : 'Last action undone.');
          }}
          onClearSelection={() => {
            setSelectedIds([]);
            setSelectMode(false);
          }}
          onAddTag={(tag) => {
            setUndoSnapshot(assets);
            setAssets((prev) =>
              prev.map((a) =>
                selectedIds.includes(a.id) && !a.tags.includes(tag)
                  ? { ...a, tags: [...a.tags, tag] }
                  : a
              )
            );
            notify(`Tag « ${tag} » ajouté à ${selectedIds.length} élément(s).`);
          }}
          onMoveFolder={(folderId) => {
            setUndoSnapshot(assets);
            setAssets((prev) =>
              prev.map((a) => (selectedIds.includes(a.id) ? { ...a, folderId } : a))
            );
            notify(locale === 'fr' ? 'Fichiers déplacés.' : 'Assets moved.');
          }}
          onSetRating={(rating) => {
            setUndoSnapshot(assets);
            setAssets((prev) =>
              prev.map((a) => (selectedIds.includes(a.id) ? { ...a, rating } : a))
            );
            notify(`Note ${rating}★ appliquée.`);
          }}
          onBatchRename={(rule: RenameRule) => {
            setUndoSnapshot(assets);
            setAssets((prev) => applyBatchRename(prev, selectedIds, rule));
            notify(
              locale === 'fr'
                ? `${selectedIds.length} fichier(s) renommés.`
                : `Renamed ${selectedIds.length} asset(s).`
            );
          }}
          onCreateStack={() => {
            setUndoSnapshot(assets);
            setAssets((prev) => createAssetStack(prev, selectedIds));
            setSelectedIds([]);
            setSelectMode(false);
            notify(locale === 'fr' ? 'Pile créée.' : 'Stack created.');
          }}
          onCompare={() => setShowCompareModal(true)}
          onTrash={() => {
            const removeSet = new Set(selectedIds);
            setUndoSnapshot(assets);
            setAssets((prev) => prev.filter((a) => !removeSet.has(a.id)));
            setCustomOrder((prev) => prev.filter((id) => !removeSet.has(id)));
            setAnalysisReport((prev) => prev.filter((entry) => !removeSet.has(entry.assetId)));
            if (selectedAssetId && removeSet.has(selectedAssetId)) setSelectedAssetId(null);
            setSelectedIds([]);
            setSelectMode(false);
            notify(
              locale === 'fr'
                ? 'Éléments retirés de l’interface — fichiers conservés sur le disque.'
                : 'Removed from interface — physical files kept.'
            );
          }}
        />
      )}

      {/* Update Prompt Banner */}
      {updateResult &&
        updateResult.status === 'update_available' &&
        !bannerSnoozed &&
        !showUpdateModal && (
          <UpdateBanner
            result={updateResult}
            locale={locale}
            onOpenModal={() => setShowUpdateModal(true)}
            onLater={() => setBannerSnoozed(true)}
          />
        )}

      {/* Fluid Linux / Windows Upgrade Modal */}
      {showUpdateModal && (
        <UpdateModal
          result={
            updateResult ?? {
              status: 'no_build',
              currentVersionKey: updaterPrefs.installedVersionKey,
              latest: null,
              latestAttempt: null,
              checkedAt: Date.now(),
            }
          }
          locale={locale}
          onClose={() => setShowUpdateModal(false)}
          onMarkInstalled={(versionKey) => {
            setUpdaterPrefs((prev) => ({
              ...prev,
              installedVersionKey: versionKey,
              dismissedVersionKey: null,
            }));
            setUpdateResult((prev) =>
              prev ? { ...prev, status: 'up_to_date', currentVersionKey: versionKey } : prev
            );
            notify('Version marquée comme installée.');
          }}
          onSkipVersion={(versionKey) => {
            setUpdaterPrefs((prev) => ({ ...prev, dismissedVersionKey: versionKey }));
            setBannerSnoozed(true);
            notify('Cette version ne sera plus proposée jusqu’au prochain build.');
          }}
          onNotify={notify}
        />
      )}

      {/* Quick-Preview Lightbox */}
      {lightboxAssetId && filteredAssets.length > 0 && (
        <LightboxModal
          assets={filteredAssets}
          activeAssetId={lightboxAssetId}
          playingAssetId={playingAssetId}
          locale={locale}
          onSelect={setLightboxAssetId}
          onClose={() => setLightboxAssetId(null)}
          onOpenInspector={(id) => {
            setShowThemeDrawer(false);
            setSelectedAssetId(id);
          }}
          onTogglePlay={handleToggleQuickPlay}
        />
      )}

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className={`animate-sooty-toast fixed right-5 z-50 rounded-lg border border-[#E4E0D7] bg-[#1C1B18] px-4 py-2.5 text-xs font-medium text-[#F6F5F1] shadow-lg dark:border-[#262930] dark:bg-[#F4F4F5] dark:text-[#0F1012] ${
            updateResult?.status === 'update_available' && !bannerSnoozed && !showUpdateModal
              ? 'bottom-28'
              : 'bottom-5'
          }`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
