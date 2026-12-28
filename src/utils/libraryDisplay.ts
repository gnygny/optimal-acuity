import type {
  AssetItem,
  CardAspectMode,
  LibraryDisplayPrefs,
  LocaleCode,
  TileSize,
  ViewLayout,
} from '../types';

export const DEFAULT_DISPLAY_PREFS: LibraryDisplayPrefs = {
  tileSize: 'normal',
  aspect: 'auto',
  showCaptions: true,
  showMeta: true,
  showTags: false,
  showPalette: true,
};

export const VALID_LAYOUTS: ViewLayout[] = ['grid', 'masonry', 'contact', 'table', 'timeline'];
const VALID_TILE_SIZES: TileSize[] = ['compact', 'normal', 'large'];
const VALID_ASPECTS: CardAspectMode[] = ['auto', '4/3', '1/1', '16/10'];

export function sanitizeDisplayPrefs(raw: unknown): LibraryDisplayPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DISPLAY_PREFS };
  const obj = raw as Partial<LibraryDisplayPrefs>;
  return {
    tileSize:
      obj.tileSize && VALID_TILE_SIZES.includes(obj.tileSize)
        ? obj.tileSize
        : DEFAULT_DISPLAY_PREFS.tileSize,
    aspect:
      obj.aspect && VALID_ASPECTS.includes(obj.aspect)
        ? obj.aspect
        : DEFAULT_DISPLAY_PREFS.aspect,
    showCaptions:
      typeof obj.showCaptions === 'boolean' ? obj.showCaptions : DEFAULT_DISPLAY_PREFS.showCaptions,
    showMeta: typeof obj.showMeta === 'boolean' ? obj.showMeta : DEFAULT_DISPLAY_PREFS.showMeta,
    showTags: typeof obj.showTags === 'boolean' ? obj.showTags : DEFAULT_DISPLAY_PREFS.showTags,
    showPalette:
      typeof obj.showPalette === 'boolean' ? obj.showPalette : DEFAULT_DISPLAY_PREFS.showPalette,
  };
}

export function resolveLayout(raw: unknown): ViewLayout {
  return typeof raw === 'string' && VALID_LAYOUTS.includes(raw as ViewLayout)
    ? (raw as ViewLayout)
    : 'masonry';
}

export function getGridColumnsClass(layout: ViewLayout, tileSize: TileSize): string {
  if (layout === 'contact') {
    return tileSize === 'compact'
      ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8'
      : tileSize === 'large'
        ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
        : 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6';
  }
  return tileSize === 'compact'
    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'
    : tileSize === 'large'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';
}

export function getMasonryColumnsClass(tileSize: TileSize): string {
  return tileSize === 'compact'
    ? 'columns-2 sm:columns-3 lg:columns-5 xl:columns-6'
    : tileSize === 'large'
      ? 'columns-1 sm:columns-2 lg:columns-3'
      : 'columns-2 sm:columns-3 lg:columns-4';
}

/**
 * Computes a harmonious CSS aspect ratio class for an asset based on layout & preference.
 * In `masonry` with `auto` ratio, uses true image dimensions when available and balanced
 * editorial ratios per media kind for varied organic rhythm.
 */
export function getAssetAspectClass(
  asset: AssetItem,
  layout: ViewLayout,
  aspect: CardAspectMode
): string {
  if (layout === 'contact') return 'aspect-square';
  if (aspect === '1/1') return 'aspect-square';
  if (aspect === '4/3') return 'aspect-[4/3]';
  if (aspect === '16/10') return 'aspect-[16/10]';

  if (layout !== 'masonry') return 'aspect-[4/3]';

  // Organic masonry proportions
  if (asset.width && asset.height && asset.height > 0) {
    const r = asset.width / asset.height;
    if (r <= 0.85) return 'aspect-[3/4]';
    if (r <= 1.15) return 'aspect-square';
    if (r >= 1.65) return 'aspect-[16/10]';
    return 'aspect-[4/3]';
  }

  switch (asset.kind) {
    case 'image':
    case 'raw':
      return asset.id.length % 2 === 0 ? 'aspect-[4/5]' : 'aspect-[4/3]';
    case 'video':
      return 'aspect-[16/10]';
    case 'audio':
      return 'aspect-[5/3]';
    case 'pdf':
    case 'ebook':
      return 'aspect-[3/4]';
    case 'markdown':
    case 'web':
      return 'aspect-[5/4]';
    case 'model3d':
      return 'aspect-square';
    case 'spreadsheet':
      return 'aspect-[4/3]';
    case 'font':
    default:
      return 'aspect-[4/3]';
  }
}

export interface TimelineGroup {
  key: 'today' | 'week' | 'month' | 'older';
  label: string;
  assets: AssetItem[];
}

export function groupAssetsByTimeline(
  assets: AssetItem[],
  locale: LocaleCode,
  now = Date.now()
): TimelineGroup[] {
  const isFr = locale === 'fr';
  const dayMs = 86_400_000;
  const buckets: Record<TimelineGroup['key'], AssetItem[]> = {
    today: [],
    week: [],
    month: [],
    older: [],
  };

  for (const asset of assets) {
    const age = Math.max(0, now - asset.lastUsedAt);
    if (age < dayMs) buckets.today.push(asset);
    else if (age < dayMs * 7) buckets.week.push(asset);
    else if (age < dayMs * 30) buckets.month.push(asset);
    else buckets.older.push(asset);
  }

  const labels: Record<TimelineGroup['key'], string> = isFr
    ? {
        today: 'Aujourd’hui',
        week: '7 derniers jours',
        month: '30 derniers jours',
        older: 'Archives',
      }
    : {
        today: 'Today',
        week: 'Past 7 days',
        month: 'Past 30 days',
        older: 'Archive',
      };

  return (['today', 'week', 'month', 'older'] as const)
    .filter((k) => buckets[k].length > 0)
    .map((key) => ({
      key,
      label: labels[key],
      assets: buckets[key],
    }));
}

export function shouldShowCardPalette(asset: AssetItem, prefEnabled: boolean): boolean {
  if (!prefEnabled) return false;
  if (asset.kind === 'audio' || asset.kind === 'video') return false;
  return asset.colors.length > 0;
}
