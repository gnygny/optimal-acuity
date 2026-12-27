import type { AssetItem, AssetKind, ColorSwatch } from '../types';
import { sanitizeUrl } from './searchParser';

interface EaglePaletteEntry {
  color?: [number, number, number];
  ratio?: number;
}

interface EagleMetadataRecord {
  id?: string;
  name?: string;
  ext?: string;
  size?: number;
  width?: number;
  height?: number;
  duration?: number;
  star?: number;
  tags?: string[];
  annotation?: string;
  url?: string;
  palettes?: EaglePaletteEntry[];
  folders?: string[];
  btime?: number;
  mtime?: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function inferKindFromExt(extRaw: string): AssetKind {
  const ext = extRaw.toLowerCase().replace(/^\./, '');
  if (['cr2', 'cr3', 'nef', 'arw', 'dng', 'raf', 'orf', 'rw2', 'pef', 'srw'].includes(ext)) return 'raw';
  if (['mp4', 'mov', 'mkv', 'webm', 'avi'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'flac', 'aac', 'aiff', 'alac', 'ogg', 'caf'].includes(ext)) return 'audio';
  if (['glb', 'gltf', 'fbx', 'obj', 'stl', 'ply', '3ds'].includes(ext)) return 'model3d';
  if (['ttf', 'otf', 'woff2', 'ttc'].includes(ext)) return 'font';
  if (['xlsx', 'xls', 'ods', 'csv'].includes(ext)) return 'spreadsheet';
  if (ext === 'pdf') return 'pdf';
  if (['md', 'markdown', 'rs', 'ts', 'tsx', 'js', 'json', 'toml'].includes(ext)) return 'markdown';
  if (['epub', 'mobi', 'azw3', 'fb2', 'cbz'].includes(ext)) return 'ebook';
  if (['html', 'mhtml', 'post'].includes(ext)) return 'web';
  if (['psd', 'fig', 'sketch', 'procreate', 'ai', 'svg'].includes(ext)) return 'design';
  return 'image';
}

export function parseEagleMetadataBatch(rawJson: string): {
  items: AssetItem[];
  skipped: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON format for Eagle metadata.');
  }

  const records: unknown[] = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null
      ? [parsed]
      : [];

  const items: AssetItem[] = [];
  let skipped = 0;

  for (const entry of records) {
    if (!entry || typeof entry !== 'object') {
      skipped++;
      continue;
    }
    const r = entry as EagleMetadataRecord;
    const rawName = typeof r.name === 'string' ? r.name.trim() : '';
    const ext = typeof r.ext === 'string' ? r.ext.trim().toLowerCase().replace(/^\./, '') : 'png';
    if (!rawName) {
      skipped++;
      continue;
    }

    const colors: ColorSwatch[] = Array.isArray(r.palettes)
      ? r.palettes
          .filter((p) => Array.isArray(p?.color) && p.color.length === 3)
          .slice(0, 5)
          .map((p) => ({
            hex: rgbToHex(p.color![0], p.color![1], p.color![2]),
            coverage: typeof p.ratio === 'number' ? Math.max(1, Math.min(100, Math.round(p.ratio))) : 20,
          }))
      : [{ hex: '#64748B', coverage: 40 }];

    const rating =
      typeof r.star === 'number' ? Math.max(0, Math.min(5, Math.round(r.star))) : 0;

    const now = Date.now();
    const id = `eagle-${r.id && typeof r.id === 'string' ? r.id.replace(/[^a-zA-Z0-9_-]/g, '') : `${now}-${items.length}`}`;

    items.push({
      id,
      name: `${rawName}.${ext}`,
      ext,
      kind: inferKindFromExt(ext),
      sizeBytes: typeof r.size === 'number' && r.size >= 0 ? Math.round(r.size) : 512_000,
      width: typeof r.width === 'number' ? r.width : undefined,
      height: typeof r.height === 'number' ? r.height : undefined,
      durationSec: typeof r.duration === 'number' ? r.duration : undefined,
      rating,
      tags: Array.isArray(r.tags)
        ? r.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
        : [],
      folderId: null,
      trashed: false,
      createdAt: typeof r.btime === 'number' ? r.btime : now,
      lastUsedAt: typeof r.mtime === 'number' ? r.mtime : now,
      sourceUrl: sanitizeUrl(r.url),
      notes: typeof r.annotation === 'string' ? r.annotation.slice(0, 2000) : '',
      sha256: `eagle-import-${id}`,
      colors,
      annotations: [],
      customFields: {
        importedFrom: 'Eagle .library',
        originalFolders: Array.isArray(r.folders) ? r.folders.join(', ') : '',
      },
    });
  }

  return { items, skipped };
}

export const SAMPLE_EAGLE_JSON = JSON.stringify(
  [
    {
      id: 'EAGL8412A',
      name: 'nordic-staircase',
      ext: 'jpg',
      size: 2458112,
      width: 3200,
      height: 2400,
      star: 5,
      tags: ['architecture', 'lumière', 'béton'],
      annotation: 'Importé sans modifier la bibliothèque Eagle originale.',
      url: 'https://sooty.app/fr/',
      palettes: [
        { color: [168, 166, 158], ratio: 48 },
        { color: [62, 66, 70], ratio: 32 },
      ],
      folders: ['Architecture', 'Références'],
    },
    {
      id: 'EAGL8413B',
      name: 'studio-moodboard',
      ext: 'psd',
      size: 18420000,
      width: 4000,
      height: 3000,
      star: 4,
      tags: ['editorial', 'print', 'brouillon'],
      annotation: 'Mise en page magazine printemps.',
      palettes: [{ color: [149, 166, 150], ratio: 54 }],
      folders: ['Print'],
    },
  ],
  null,
  2
);
