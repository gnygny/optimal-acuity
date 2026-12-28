export type LocaleCode =
  | 'fr'
  | 'en'
  | 'zh-CN'
  | 'zh-TW'
  | 'ja'
  | 'ko'
  | 'de'
  | 'es'
  | 'pt-BR'
  | 'ru';

export type AssetKind =
  | 'image'
  | 'raw'
  | 'video'
  | 'audio'
  | 'model3d'
  | 'font'
  | 'spreadsheet'
  | 'pdf'
  | 'markdown'
  | 'ebook'
  | 'web'
  | 'design';

export interface ColorSwatch {
  hex: string;
  coverage: number; // 0..100 percentage of image area
}

export interface RegionAnnotation {
  id: string;
  x: number; // 0..100 percent
  y: number; // 0..100 percent
  label: string;
}

export interface MarkdownVersion {
  id: string;
  timestamp: number;
  label: string;
  content: string;
}

export interface AssetExif {
  camera?: string;
  iso?: number;
  shutter?: string;
  aperture?: string;
  focalLength?: string;
}

export interface AssetItem {
  id: string;
  name: string;
  ext: string;
  kind: AssetKind;
  sizeBytes: number;
  width?: number;
  height?: number;
  durationSec?: number;
  bpm?: number;
  musicalKey?: string;
  rating: number; // 0..5
  tags: string[];
  folderId: string | null; // null => Unsorted
  trashed: boolean;
  createdAt: number;
  lastUsedAt: number;
  sourceUrl?: string;
  notes: string;
  ocrText?: string;
  aiDescription?: string;
  sha256: string;
  colors: ColorSwatch[];
  annotations: RegionAnnotation[];
  previewUrl?: string; // local asset URL or data URL
  mediaUrl?: string; // session object URL for playable local audio/video files
  exif?: AssetExif;
  facesCount?: number;
  fontFamily?: string;
  markdownVersions?: MarkdownVersion[];
  markdownContent?: string;
  csvRows?: string[][];
  pdfPages?: { title: string; body: string }[];
  ebookChapter?: { bookTitle: string; chapter: string; paragraphs: string[] };
  webMeta?: { domain: string; title: string; excerpt: string };
  customFields: Record<string, string>;
}

export interface FolderItem {
  id: string;
  name: string;
}

export interface SmartFolderItem {
  id: string;
  name: string;
  query: string;
}

export interface PluginItem {
  id: string;
  name: string;
  version: string;
  description: string;
  installed: boolean;
  commandLabel?: string;
  permissions: {
    filesystem: 'assigned-only' | 'none';
    networkAllowed: boolean;
    networkHost?: string;
    memoryCapMb: number;
  };
}

export type AiActionType = 'add_tag' | 'remove_tag' | 'create_smart_folder' | 'set_rating';

export interface AiPlan {
  id: string;
  prompt: string;
  summary: string;
  actionType: AiActionType;
  tagValue?: string;
  ratingValue?: number;
  smartFolderName?: string;
  smartFolderQuery?: string;
  targetIds: string[];
  status: 'pending' | 'approved' | 'rejected' | 'undone';
  createdAt: number;
  snapshotBefore?: Record<string, { tags: string[]; rating: number }>;
  createdSmartFolderId?: string;
}

export interface EncryptedVaultEnvelope {
  format: 'sootyvault-v1';
  kdf: 'PBKDF2-SHA512';
  iterations: number;
  cipher: 'AES-256-GCM';
  hybridSchemeNote: string;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  integritySha256: string;
  updatedAt: number;
}

export type ActiveNavSection = 'library' | 'settings';

export type SettingsTab = 'general' | 'ai' | 'plugins' | 'security' | 'architecture';

export type LibraryFilterScope =
  | { type: 'all' }
  | { type: 'unsorted' }
  | { type: 'recent' }
  | { type: 'duplicates' }
  | { type: 'trash' }
  | { type: 'folder'; id: string }
  | { type: 'smart'; id: string };

export type ViewLayout = 'grid' | 'masonry' | 'contact' | 'table' | 'timeline';
export type SortMode = 'recent' | 'rating' | 'size' | 'name' | 'color';
export type TileSize = 'compact' | 'normal' | 'large';
export type CardAspectMode = 'auto' | '4/3' | '1/1' | '16/10';

export interface LibraryDisplayPrefs {
  tileSize: TileSize;
  aspect: CardAspectMode;
  showCaptions: boolean;
  showMeta: boolean;
  showTags: boolean;
  showPalette: boolean;
}
