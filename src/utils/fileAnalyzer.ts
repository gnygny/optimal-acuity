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

function readAsDataUrl(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

function renderResizedDataUrl(
  source: HTMLImageElement | HTMLVideoElement,
  naturalW: number,
  naturalH: number,
  maxEdge = 960
): string | undefined {
  try {
    if (naturalW <= 0 || naturalH <= 0) return undefined;
    const scale = Math.min(1, maxEdge / Math.max(naturalW, naturalH));
    const w = Math.max(1, Math.round(naturalW * scale));
    const h = Math.max(1, Math.round(naturalH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(source, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.84);
  } catch {
    return undefined;
  }
}

async function analyzeImage(
  file: File
): Promise<{ width?: number; height?: number; previewUrl?: string; colors: ColorSwatch[] }> {
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  // Small images and SVGs stay exact as data URLs so they persist across reloads
  const rawDataUrl =
    isSvg || file.size <= 900_000 ? await readAsDataUrl(file) : undefined;
  const loadSrc = rawDataUrl ?? URL.createObjectURL(file);
  const shouldRevoke = !rawDataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || undefined;
      const height = img.naturalHeight || undefined;
      let colors: ColorSwatch[] = [];
      let previewUrl = rawDataUrl;

      if (!previewUrl && width && height) {
        previewUrl = renderResizedDataUrl(img, width, height, 960);
      }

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

      if (shouldRevoke) {
        URL.revokeObjectURL(loadSrc);
      }
      resolve({ width, height, previewUrl, colors });
    };
    img.onerror = () => {
      if (shouldRevoke) {
        URL.revokeObjectURL(loadSrc);
      }
      resolve({ previewUrl: rawDataUrl, colors: [] });
    };
    img.src = loadSrc;
  });
}

async function analyzeMedia(
  file: File,
  kind: 'audio' | 'video'
): Promise<{
  durationSec?: number;
  width?: number;
  height?: number;
  mediaUrl: string;
  previewUrl?: string;
}> {
  const mediaUrl = URL.createObjectURL(file);
  return new Promise((resolve) => {
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    if (el instanceof HTMLVideoElement) {
      el.muted = true;
      el.playsInline = true;
    }

    let settled = false;
    const done = (extra?: {
      durationSec?: number;
      width?: number;
      height?: number;
      previewUrl?: string;
    }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      el.onloadedmetadata = null;
      el.onseeked = null;
      el.onerror = null;
      resolve({ mediaUrl, ...extra });
    };

    const timer = window.setTimeout(() => done(), 2500);

    el.onloadedmetadata = () => {
      const dur =
        Number.isFinite(el.duration) && el.duration > 0
          ? Number(el.duration.toFixed(1))
          : undefined;
      if (el instanceof HTMLVideoElement) {
        const vw = el.videoWidth || undefined;
        const vh = el.videoHeight || undefined;
        const capture = () => {
          const previewUrl =
            vw && vh ? renderResizedDataUrl(el, vw, vh, 720) : undefined;
          done({ durationSec: dur, width: vw, height: vh, previewUrl });
        };
        el.onseeked = capture;
        try {
          el.currentTime = dur && dur > 0.2 ? Math.min(0.5, dur * 0.1) : 0;
          window.setTimeout(() => {
            if (!settled) capture();
          }, 900);
        } catch {
          capture();
        }
      } else {
        done({ durationSec: dur });
      }
    };
    el.onerror = () => done();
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

async function inspectPdfMeta(
  file: File
): Promise<{ pageCount?: number; title?: string }> {
  try {
    const slice = await file.slice(0, 262_144).text();
    const matches = slice.match(/\/Type\s*\/Page\b(?!s)/g);
    const pageCount = matches && matches.length > 0 ? matches.length : undefined;
    const titleMatch = slice.match(/\/Title\s*\(([^()]{1,80})\)/);
    const title = titleMatch ? titleMatch[1].trim() : undefined;
    return { pageCount, title };
  } catch {
    return {};
  }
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
    let markdownVersions: AssetItem['markdownVersions'] | undefined;
    let csvRows: string[][] | undefined;
    let pdfPages: AssetItem['pdfPages'] | undefined;
    let webMeta: AssetItem['webMeta'] | undefined;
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
      previewUrl = info.previewUrl;
      if (width && height) summaryParts.push(`${width}×${height}`);
      if (durationSec) summaryParts.push(`${durationSec}s`);
    } else if (kind === 'spreadsheet') {
      const text = await file.text().catch(() => '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      lineCount = lines.length;
      csvRows = lines.slice(0, 14).map((l) => l.split(/[,;\t]/).map((c) => c.trim()));
      summaryParts.push(`${lineCount} rows`);
      colors = [
        { hex: '#3D7A5E', coverage: 40 },
        { hex: '#E4E4E7', coverage: 60 },
      ];
    } else if (kind === 'markdown') {
      const text = await file.text().catch(() => '');
      markdownContent = text.slice(0, 8000);
      markdownVersions = [
        {
          id: `v1-${now}-${i}`,
          timestamp: now + i,
          label: 'v1 · Importé',
          content: markdownContent,
        },
      ];
      lineCount = text.split(/\r?\n/).length;
      wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
      summaryParts.push(`${wordCount} words`);
      colors = [
        { hex: '#F4F4F5', coverage: 70 },
        { hex: '#2B5F56', coverage: 30 },
      ];
    } else if (kind === 'pdf') {
      const meta = await inspectPdfMeta(file);
      const count = meta.pageCount ?? 1;
      if (meta.pageCount) summaryParts.push(`${meta.pageCount} pages`);
      pdfPages = Array.from({ length: Math.min(count, 1) }, () => ({
        title: meta.title || file.name.replace(/\.pdf$/i, ''),
        body: `${count} page${count > 1 ? 's' : ''} · ${file.name}`,
      }));
      colors = [
        { hex: '#FAFAFA', coverage: 78 },
        { hex: '#B35D4B', coverage: 22 },
      ];
    } else if (kind === 'web') {
      const raw = await file.text().catch(() => '');
      const titleMatch = raw.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
      const plain = raw
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 220);
      webMeta = {
        domain: ext.toUpperCase(),
        title: titleMatch ? titleMatch[1].trim() : file.name,
        excerpt: plain || file.name,
      };
      colors = [
        { hex: '#E4E4E7', coverage: 58 },
        { hex: '#4C7A8A', coverage: 42 },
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
      markdownVersions,
      csvRows,
      pdfPages,
      webMeta,
      wordCount,
      storageMode: 'copy',
      customFields: {
        ...(lineCount ? { rows: String(lineCount) } : {}),
        ...(glbVersion ? { gltf: `v${glbVersion}` } : {}),
      },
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
