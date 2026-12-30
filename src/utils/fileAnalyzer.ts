import type { AssetItem, AssetKind, ColorSwatch } from '../types';

export interface FileAnalysisEntry {
  assetId: string;
  name: string;
  ext: string;
  kind: AssetKind;
  sizeBytes: number;
  sha256: string;
  isDuplicate: boolean;
  dimensions?: string;
  durationSec?: number;
  wordCount?: number;
  lineCount?: number;
  glbVersion?: number;
  colors: ColorSwatch[];
  summary: string;
}

export interface AnalyzeFilesResult {
  assets: AssetItem[];
  entries: FileAnalysisEntry[];
}

function detectKind(ext: string, mime: string): AssetKind {
  const e = ext.toLowerCase();
  if (['cr2', 'cr3', 'nef', 'arw', 'dng', 'raf', 'orf'].includes(e)) return 'raw';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'bmp', 'tif', 'tiff', 'svg'].includes(e)) {
    return 'image';
  }
  if (['mp4', 'mov', 'webm', 'mkv', 'm4v', 'avi'].includes(e)) return 'video';
  if (['wav', 'flac', 'mp3', 'm4a', 'ogg', 'aac', 'aiff'].includes(e)) return 'audio';
  if (['glb', 'gltf', 'obj', 'fbx', 'stl', 'usd', 'usdz'].includes(e)) return 'model3d';
  if (['ttf', 'otf', 'woff', 'woff2'].includes(e)) return 'font';
  if (['csv', 'tsv', 'xlsx', 'ods'].includes(e)) return 'spreadsheet';
  if (e === 'pdf') return 'pdf';
  if (['md', 'markdown', 'txt', 'rst'].includes(e)) return 'markdown';
  if (['epub', 'mobi', 'azw3'].includes(e)) return 'ebook';
  if (['psd', 'ai', 'fig', 'sketch', 'xd'].includes(e)) return 'design';
  if (['html', 'htm', 'url', 'post'].includes(e)) return 'web';

  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('text/')) return 'markdown';
  return 'web';
}

async function computeSha256(file: File): Promise<string> {
  try {
    const buf = await file.arrayBuffer();
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return `${file.name}-${file.size}-${file.lastModified}`;
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`.toUpperCase();
}

async function analyzeImage(
  file: File
): Promise<{ width?: number; height?: number; previewUrl?: string; colors: ColorSwatch[] }> {
  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || undefined;
      const height = img.naturalHeight || undefined;
      let colors: ColorSwatch[] = [];
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, size, size);
          const data = ctx.getImageData(0, 0, size, size).data;
          const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
          let total = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            const qr = data[i] >> 5;
            const qg = data[i + 1] >> 5;
            const qb = data[i + 2] >> 5;
            const key = `${qr}-${qg}-${qb}`;
            const prev = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 };
            prev.r += data[i];
            prev.g += data[i + 1];
            prev.b += data[i + 2];
            prev.count += 1;
            buckets.set(key, prev);
            total += 1;
          }
          if (total > 0) {
            colors = Array.from(buckets.values())
              .sort((a, b) => b.count - a.count)
              .slice(0, 5)
              .map((b) => ({
                hex: rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count),
                coverage: Math.max(1, Math.round((b.count / total) * 100)),
              }));
          }
        }
      } catch {
        colors = [];
      }
      resolve({ width, height, previewUrl: objectUrl, colors });
    };
    img.onerror = () => resolve({ previewUrl: objectUrl, colors: [] });
    img.src = objectUrl;
  });
}

async function analyzeMedia(
  file: File,
  kind: 'audio' | 'video'
): Promise<{ durationSec?: number; width?: number; height?: number; mediaUrl: string }> {
  const mediaUrl = URL.createObjectURL(file);
  return new Promise((resolve) => {
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    const done = (extra?: { durationSec?: number; width?: number; height?: number }) => {
      el.onloadedmetadata = null;
      el.onerror = null;
      resolve({ mediaUrl, ...extra });
    };
    const timer = window.setTimeout(() => done(), 1800);
    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? Number(el.duration.toFixed(1)) : undefined;
      if (el instanceof HTMLVideoElement) {
        done({
          durationSec: dur,
          width: el.videoWidth || undefined,
          height: el.videoHeight || undefined,
        });
      } else {
        done({ durationSec: dur });
      }
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      done();
    };
    el.src = mediaUrl;
  });
}

async function inspectGlbVersion(file: File): Promise<number | undefined> {
  try {
    const head = new DataView(await file.slice(0, 12).arrayBuffer());
    if (head.byteLength >= 12 && head.getUint32(0, true) === 0x46546c67) {
      return head.getUint32(4, true);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function analyzeDroppedFiles(
  files: File[],
  existingSha256: Set<string>,
  targetFolderId: string | null = null
): Promise<AnalyzeFilesResult> {
  const now = Date.now();
  const assets: AssetItem[] = [];
  const entries: FileAnalysisEntry[] = [];
  const seenHashes = new Set(existingSha256);

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const dot = file.name.lastIndexOf('.');
    const ext = dot >= 0 && dot < file.name.length - 1 ? file.name.slice(dot + 1).toLowerCase() : 'bin';
    const kind = detectKind(ext, file.type);
    const sha256 = await computeSha256(file);
    const isDuplicate = seenHashes.has(sha256);
    seenHashes.add(sha256);

    let width: number | undefined;
    let height: number | undefined;
    let durationSec: number | undefined;
    let previewUrl: string | undefined;
    let mediaUrl: string | undefined;
    let colors: ColorSwatch[] = [];
    let markdownContent: string | undefined;
    let csvRows: string[][] | undefined;
    let wordCount: number | undefined;
    let lineCount: number | undefined;
    let glbVersion: number | undefined;

    const summaryParts: string[] = [ext.toUpperCase()];

    if (kind === 'image' || kind === 'raw') {
      const info = await analyzeImage(file);
      width = info.width;
      height = info.height;
      previewUrl = info.previewUrl;
      colors = info.colors;
      if (width && height) summaryParts.push(`${width}×${height}`);
      if (colors.length > 0) summaryParts.push(`${colors.length} colors`);
    } else if (kind === 'audio' || kind === 'video') {
      const info = await analyzeMedia(file, kind);
      durationSec = info.durationSec;
      width = info.width;
      height = info.height;
      mediaUrl = info.mediaUrl;
      if (width && height) summaryParts.push(`${width}×${height}`);
      if (durationSec) summaryParts.push(`${durationSec}s`);
    } else if (kind === 'spreadsheet') {
      const text = await file.text().catch(() => '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      lineCount = lines.length;
      csvRows = lines.slice(0, 12).map((l) => l.split(/[,;\t]/).map((c) => c.trim()));
      summaryParts.push(`${lineCount} rows`);
      colors = [
        { hex: '#3D7A5E', coverage: 40 },
        { hex: '#E4E4E7', coverage: 60 },
      ];
    } else if (kind === 'markdown') {
      const text = await file.text().catch(() => '');
      markdownContent = text.slice(0, 8000);
      lineCount = text.split(/\r?\n/).length;
      wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
      summaryParts.push(`${wordCount} words`);
      colors = [
        { hex: '#F4F4F5', coverage: 70 },
        { hex: '#2B5F56', coverage: 30 },
      ];
    } else if (kind === 'model3d' && ext === 'glb') {
      glbVersion = await inspectGlbVersion(file);
      if (glbVersion) summaryParts.push(`glTF v${glbVersion}`);
      colors = [
        { hex: '#8A8F98', coverage: 60 },
        { hex: '#2B5F56', coverage: 40 },
      ];
    }

    const assetId = `drop-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`;
    const asset: AssetItem = {
      id: assetId,
      name: file.name,
      originalName: file.name,
      ext,
      kind,
      sizeBytes: file.size,
      width,
      height,
      durationSec,
      rating: 0,
      tags: ['import', kind],
      folderId: targetFolderId,
      trashed: false,
      createdAt: now + i,
      lastUsedAt: now + i,
      modifiedAt: file.lastModified || now,
      notes: isDuplicate
        ? `Duplicate detected by SHA-256 (${sha256.slice(0, 12)}).`
        : `Imported & analyzed locally (${summaryParts.join(' · ')}).`,
      sha256,
      colors: kind === 'audio' || kind === 'video' ? [] : colors,
      annotations: [],
      previewUrl,
      mediaUrl,
      markdownContent,
      csvRows,
      wordCount,
      storageMode: 'copy',
      customFields: {},
    };

    assets.push(asset);
    entries.push({
      assetId,
      name: file.name,
      ext,
      kind,
      sizeBytes: file.size,
      sha256,
      isDuplicate,
      dimensions: width && height ? `${width}×${height}` : undefined,
      durationSec,
      wordCount,
      lineCount,
      glbVersion,
      colors: asset.colors,
      summary: summaryParts.join(' · '),
    });
  }

  return { assets, entries };
}
