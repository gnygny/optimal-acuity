import type { LocaleCode } from '../types';

export interface Translations {
  appName: string;
  searchPlaceholder: string;
  all: string;
  unsorted: string;
  recent: string;
  duplicates: string;
  trash: string;
  folders: string;
  smartFolders: string;
  newFolder: string;
  newSmartFolder: string;
  navLibrary: string;
  navAi: string;
  navPlugins: string;
  navSecurity: string;
  navArchitecture: string;
  navSettings: string;
  importFiles: string;
  importEagle: string;
  colorFilter: string;
  minCoverage: string;
  clearFilters: string;
  sortRecent: string;
  sortRating: string;
  sortSize: string;
  sortName: string;
  sortColor: string;
  noResultsTitle: string;
  noResultsDesc: string;
  itemsCount: string;
  vaultUnlocked: string;
  vaultLocked: string;
  lockVault: string;
  unlockVault: string;
  lightMode: string;
  darkMode: string;
  languageLabel: string;
  aiTitle: string;
  aiSubtitle: string;
  aiApprove: string;
  aiReject: string;
  aiUndo: string;
  pluginsTitle: string;
  pluginsSubtitle: string;
  securityTitle: string;
  securitySubtitle: string;
  archTitle: string;
  archSubtitle: string;
  restore: string;
  moveToTrash: string;
  deleteForever: string;
  findSimilar: string;
  notes: string;
  tags: string;
  sourceUrl: string;
  addTagPlaceholder: string;
  regionHint: string;
  saveChanges: string;
}

const FR: Translations = {
  appName: 'optimal acuity',
  searchPlaceholder: 'Rechercher (ex. rating:>=4 size:<5mb -tag:brouillon)…',
  all: 'Tout',
  unsorted: 'Non triés',
  recent: 'Utilisés récemment',
  duplicates: 'Doublons',
  trash: 'Corbeille',
  folders: 'Dossiers',
  smartFolders: 'Dossiers intelligents',
  newFolder: 'Nouveau dossier',
  newSmartFolder: 'Nouveau dossier intelligent',
  navLibrary: 'Bibliothèque',
  navAi: 'Assistants IA',
  navPlugins: 'Plug-ins',
  navSecurity: 'Coffre chiffré',
  navArchitecture: 'Rust & Équipe',
  navSettings: 'Réglages',
  importFiles: 'Importer',
  importEagle: 'Depuis Eagle',
  colorFilter: 'Couleur',
  minCoverage: 'Couvre au moins',
  clearFilters: 'Réinitialiser',
  sortRecent: 'Récents',
  sortRating: 'Note',
  sortSize: 'Taille',
  sortName: 'Nom',
  sortColor: 'Couleur',
  noResultsTitle: 'Aucun élément trouvé',
  noResultsDesc: 'Ajustez la recherche, la couleur ou créez un dossier intelligent différent.',
  itemsCount: 'éléments',
  vaultUnlocked: 'Coffre déverrouillé',
  vaultLocked: 'Coffre verrouillé',
  lockVault: 'Verrouiller',
  unlockVault: 'Déverrouiller',
  lightMode: 'Clair',
  darkMode: 'Sombre',
  languageLabel: 'Langue',
  aiTitle: 'Assistants IA & Validation (MCP)',
  aiSubtitle: 'Décrivez l’action : un plan est préparé d’abord, rien ne bouge sans votre accord et tout s’annule en un clic.',
  aiApprove: 'Valider le plan',
  aiReject: 'Refuser',
  aiUndo: 'Annuler',
  pluginsTitle: 'Centre de plug-ins en bac à sable',
  pluginsSubtitle: 'Aucun accès libre à vos fichiers : chaque plug-in lit uniquement ce qui lui est confié.',
  securityTitle: 'Chiffrement Zéro-Connaissance & SQLite',
  securitySubtitle: 'Coffre Web Crypto actif dans le navigateur et schéma hybride post-quantique ML-KEM-1024 dans la version native Rust.',
  archTitle: 'Architecture native Rust + GPUI & Équipe IA',
  archSubtitle: 'Code source complet pour Windows et Linux, pipeline GitHub Actions et orchestration team.md.',
  restore: 'Restaurer',
  moveToTrash: 'Corbeille',
  deleteForever: 'Supprimer définitivement',
  findSimilar: 'Trouver similaires',
  notes: 'Notes',
  tags: 'Tags',
  sourceUrl: 'URL source',
  addTagPlaceholder: 'Ajouter un tag…',
  regionHint: 'Cliquez sur l’image pour épingler une note de zone',
  saveChanges: 'Enregistrer',
};

const EN: Translations = {
  appName: 'optimal acuity',
  searchPlaceholder: 'Search (e.g. rating:>=4 size:<5mb -tag:draft)…',
  all: 'All Items',
  unsorted: 'Unsorted',
  recent: 'Recently Used',
  duplicates: 'SHA-256 Duplicates',
  trash: 'Trash',
  folders: 'Folders',
  smartFolders: 'Smart Folders',
  newFolder: 'New Folder',
  newSmartFolder: 'New Smart Folder',
  navLibrary: 'Library',
  navAi: 'AI Assistants',
  navPlugins: 'Plugins',
  navSecurity: 'Encrypted Vault',
  navArchitecture: 'Rust & Team',
  navSettings: 'Settings',
  importFiles: 'Import',
  importEagle: 'From Eagle',
  colorFilter: 'Color',
  minCoverage: 'Covers at least',
  clearFilters: 'Clear',
  sortRecent: 'Recent',
  sortRating: 'Rating',
  sortSize: 'Size',
  sortName: 'Name',
  sortColor: 'Color',
  noResultsTitle: 'No matching assets',
  noResultsDesc: 'Adjust your query, color coverage, or folder filter to see assets.',
  itemsCount: 'items',
  vaultUnlocked: 'Vault unlocked',
  vaultLocked: 'Vault locked',
  lockVault: 'Lock Vault',
  unlockVault: 'Unlock Vault',
  lightMode: 'Light',
  darkMode: 'Dark',
  languageLabel: 'Language',
  aiTitle: 'AI Assistants & Approval (MCP)',
  aiSubtitle: 'Describe what should change: a plan is previewed first, nothing moves without your approval, and every change undoes cleanly.',
  aiApprove: 'Approve plan',
  aiReject: 'Reject',
  aiUndo: 'Undo',
  pluginsTitle: 'Sandboxed Plugin Center',
  pluginsSubtitle: 'No broad filesystem access: each plugin only reads the assets explicitly assigned to it.',
  securityTitle: 'Zero-Knowledge Encryption & SQLite',
  securitySubtitle: 'Live Web Crypto vault in the browser paired with hybrid ML-KEM-1024 post-quantum architecture in the native Rust build.',
  archTitle: 'Native Rust + GPUI & AI Team Architecture',
  archSubtitle: 'Windows & Linux crate layout, GitHub Actions CI/CD workflow, and team.md orchestration protocol.',
  restore: 'Restore',
  moveToTrash: 'Move to Trash',
  deleteForever: 'Delete Permanently',
  findSimilar: 'Find Similar',
  notes: 'Notes',
  tags: 'Tags',
  sourceUrl: 'Source URL',
  addTagPlaceholder: 'Add a tag…',
  regionHint: 'Click on the image to pin a region annotation',
  saveChanges: 'Save',
};

const partial = (overrides: Partial<Translations>): Translations => ({ ...EN, ...overrides });

export const I18N: Record<LocaleCode, Translations> = {
  fr: FR,
  en: EN,
  'zh-CN': partial({
    all: '全部',
    unsorted: '未分类',
    recent: '最近使用',
    duplicates: '重复项',
    trash: '废纸篓',
    folders: '文件夹',
    smartFolders: '智能文件夹',
    navLibrary: '素材库',
    navAi: 'AI 助手',
    navPlugins: '插件',
    navSecurity: '加密保险库',
    navArchitecture: 'Rust 与团队',
    navSettings: '设置',
    importFiles: '导入',
    importEagle: '从 Eagle 导入',
    colorFilter: '颜色',
    itemsCount: '项',
    lockVault: '锁定',
    unlockVault: '解锁',
    lightMode: '浅色',
    darkMode: '深色',
    aiApprove: '批准计划',
    aiReject: '拒绝',
    aiUndo: '撤销',
  }),
  'zh-TW': partial({
    all: '全部',
    unsorted: '未分類',
    recent: '最近使用',
    duplicates: '重複項目',
    trash: '垃圾桶',
    folders: '資料夾',
    smartFolders: '智慧資料夾',
    navLibrary: '素材庫',
    navAi: 'AI 助理',
    navPlugins: '外掛',
    navSecurity: '加密保險庫',
    navArchitecture: 'Rust 與團隊',
    navSettings: '設定',
    importFiles: '匯入',
    colorFilter: '顏色',
    itemsCount: '項',
    lockVault: '鎖定',
    unlockVault: '解鎖',
    lightMode: '淺色',
    darkMode: '深色',
  }),
  ja: partial({
    all: 'すべて',
    unsorted: '未整理',
    recent: '最近使用',
    duplicates: '重複ファイル',
    trash: 'ゴミ箱',
    folders: 'フォルダ',
    smartFolders: 'スマートフォルダ',
    navLibrary: 'ライブラリ',
    navAi: 'AI アシスタント',
    navPlugins: 'プラグイン',
    navSecurity: '暗号化保管庫',
    navArchitecture: 'Rust とチーム',
    navSettings: '設定',
    importFiles: '読み込み',
    colorFilter: 'カラー',
    itemsCount: '件',
    lockVault: 'ロック',
    unlockVault: 'ロック解除',
    lightMode: 'ライト',
    darkMode: 'ダーク',
  }),
  ko: partial({
    all: '전체',
    unsorted: '미분류',
    recent: '최근 항목',
    duplicates: '중복 항목',
    trash: '휴지통',
    folders: '폴더',
    smartFolders: '스마트 폴더',
    navLibrary: '라이브러리',
    navAi: 'AI 어시스턴트',
    navPlugins: '플러그인',
    navSecurity: '암호화 금고',
    navArchitecture: 'Rust & 팀',
    navSettings: '설정',
    importFiles: '가져오기',
    colorFilter: '색상',
    itemsCount: '개',
    lockVault: '잠금',
    unlockVault: '잠금 해제',
    lightMode: '라이트',
    darkMode: '다크',
  }),
  de: partial({
    all: 'Alle',
    unsorted: 'Unsortiert',
    recent: 'Zuletzt verwendet',
    duplicates: 'Duplikate',
    trash: 'Papierkorb',
    folders: 'Ordner',
    smartFolders: 'Intelligente Ordner',
    navLibrary: 'Bibliothek',
    navAi: 'KI-Assistenten',
    navPlugins: 'Plug-ins',
    navSecurity: 'Tresor',
    navArchitecture: 'Rust & Team',
    navSettings: 'Einstellungen',
    importFiles: 'Importieren',
    importEagle: 'Aus Eagle',
    colorFilter: 'Farbe',
    itemsCount: 'Elemente',
    lockVault: 'Sperren',
    unlockVault: 'Entsperren',
    lightMode: 'Hell',
    darkMode: 'Dunkel',
  }),
  es: partial({
    all: 'Todo',
    unsorted: 'Sin ordenar',
    recent: 'Recientes',
    duplicates: 'Duplicados',
    trash: 'Papelera',
    folders: 'Carpetas',
    smartFolders: 'Carpetas inteligentes',
    navLibrary: 'Biblioteca',
    navAi: 'Asistentes IA',
    navPlugins: 'Complementos',
    navSecurity: 'Bóveda cifrada',
    navArchitecture: 'Rust y Equipo',
    navSettings: 'Ajustes',
    importFiles: 'Importar',
    importEagle: 'Desde Eagle',
    colorFilter: 'Color',
    itemsCount: 'elementos',
    lockVault: 'Bloquear',
    unlockVault: 'Desbloquear',
    lightMode: 'Claro',
    darkMode: 'Oscuro',
  }),
  'pt-BR': partial({
    all: 'Tudo',
    unsorted: 'Não organizados',
    recent: 'Recentes',
    duplicates: 'Duplicados',
    trash: 'Lixeira',
    folders: 'Pastas',
    smartFolders: 'Pastas inteligentes',
    navLibrary: 'Biblioteca',
    navAi: 'Assistentes IA',
    navPlugins: 'Plug-ins',
    navSecurity: 'Cofre criptografado',
    navArchitecture: 'Rust e Equipe',
    navSettings: 'Configurações',
    importFiles: 'Importar',
    importEagle: 'Do Eagle',
    colorFilter: 'Cor',
    itemsCount: 'itens',
    lockVault: 'Bloquear',
    unlockVault: 'Desbloquear',
    lightMode: 'Claro',
    darkMode: 'Escuro',
  }),
  ru: partial({
    all: 'Все',
    unsorted: 'Неразобранные',
    recent: 'Недавние',
    duplicates: 'Дубликаты',
    trash: 'Корзина',
    folders: 'Папки',
    smartFolders: 'Умные папки',
    navLibrary: 'Библиотека',
    navAi: 'ИИ-помощники',
    navPlugins: 'Плагины',
    navSecurity: 'Шифрованный сейф',
    navArchitecture: 'Rust и команда',
    navSettings: 'Настройки',
    importFiles: 'Импорт',
    importEagle: 'Из Eagle',
    colorFilter: 'Цвет',
    itemsCount: 'элементов',
    lockVault: 'Заблокировать',
    unlockVault: 'Разблокировать',
    lightMode: 'Светлая',
    darkMode: 'Тёмная',
  }),
};

export const LOCALE_OPTIONS: { code: LocaleCode; nativeLabel: string }[] = [
  { code: 'fr', nativeLabel: 'Français' },
  { code: 'en', nativeLabel: 'English' },
  { code: 'de', nativeLabel: 'Deutsch' },
  { code: 'es', nativeLabel: 'Español' },
  { code: 'pt-BR', nativeLabel: 'Português' },
  { code: 'ja', nativeLabel: '日本語' },
  { code: 'ko', nativeLabel: '한국어' },
  { code: 'zh-CN', nativeLabel: '简体中文' },
  { code: 'zh-TW', nativeLabel: '繁體中文' },
  { code: 'ru', nativeLabel: 'Русский' },
];
