import type { AssetItem, SortMode, TagGroup } from '../types';

export interface ColorFilter {
  hex: string;
  minCoverage: number; // 0..100
}

export type SearchField =
  | 'rating'
  | 'size'
  | 'tag'
  | 'ext'
  | 'type'
  | 'ocr'
  | 'color'
  | 'bpm'
  | 'key'
  | 'folder'
  | 'url'
  | 'name'
  | 'original'
  | 'note'
  | 'shape'
  | 'width'
  | 'height'
  | 'duration'
  | 'added'
  | 'has'
  | 'region'
  | 'camera'
  | 'iso'
  | 'focal'
  | 'taken'
  | 'modified'
  | 'storage'
  | 'words'
  | 'font'
  | 'gps'
  | 'taggroup';

export interface ParsedClause {
  negated: boolean;
  field?: SearchField;
  op?: '=' | '>=' | '<=' | '>' | '<';
  value: string;
}

export interface ParsedQuery {
  clauses: ParsedClause[];
  freeTerms: { negated: boolean; text: string }[];
  orGroups: ParsedClause[][];
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/** Normalized Euclidean distance in sRGB (0 = identical, 1 = opposite corners). */
export function colorDistance(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 1;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db) / Math.sqrt(255 * 255 * 3);
}

/** Coverage matching: sum coverage of all swatches within tolerance (default 0.30). */
export function matchingColorCoverage(asset: AssetItem, targetHex: string, tolerance = 0.30): number {
  let total = 0;
  for (const sw of asset.colors) {
    if (colorDistance(sw.hex, targetHex) <= tolerance) {
      total += sw.coverage;
    }
  }
  return Math.min(100, total);
}

export function parseByteSize(raw: string): number | null {
  const m = raw.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(b|kb|ko|mb|mo|gb|go)?$/);
  if (!m) return null;
  const num = parseFloat(m[1]);
  const unit = m[2] ?? 'b';
  const map: Record<string, number> = {
    b: 1,
    kb: 1024,
    ko: 1024,
    mb: 1024 * 1024,
    mo: 1024 * 1024,
    gb: 1024 * 1024 * 1024,
    go: 1024 * 1024 * 1024,
  };
  return num * (map[unit] ?? 1);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const FIELD_ALIASES: Record<string, SearchField> = {
  format: 'ext',
  标签: 'tag',
  评分: 'rating',
  大小: 'size',
  类型: 'type',
  格式: 'ext',
  文件夹: 'folder',
  颜色: 'color',
  时长: 'duration',
  备注: 'note',
  名称: 'name',
  原名: 'original',
  相机: 'camera',
  区域: 'region',
  标签组: 'taggroup',
  焦距: 'focal',
  字数: 'words',
  字体: 'font',
  存储: 'storage',
  修改: 'modified',
  添加: 'added',
};

function normalizeQueryString(input: string): string {
  return input
    .replace(/：/g, ':')
    .replace(/[“”]/g, '"')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/｜/g, ' OR ')
    .replace(/\s*\|\s*/g, ' OR ')
    .replace(/\s+或\s+/g, ' OR ');
}

function tokenizeQuery(input: string): string[] {
  const normalized = normalizeQueryString(input).replace(/[()]/g, ' ');
  const tokens: string[] = [];
  const regex =
    /(-?[\p{L}a-zA-Z]+:(?:>=|<=|>|<|=)?(?:"[^"]+"|\/[^/]+\/|\S+))|(-?"[^"]+")|(\S+)/gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(normalized)) !== null) {
    tokens.push(match[0]);
  }
  return tokens;
}

function parseFocalMm(raw: string): number | null {
  const m = raw.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(?:mm)?$/);
  return m ? parseFloat(m[1]) : null;
}

function parseIsoDateBound(raw: string, isEnd = false): number | null {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const ms = Date.parse(`${s}T${isEnd ? '23:59:59.999' : '00:00:00.000'}Z`);
    return Number.isFinite(ms) ? ms : null;
  }
  if (/^\d{4}-\d{2}$/.test(s)) {
    const [y, m] = s.split('-').map(Number);
    const ms = isEnd
      ? Date.UTC(y, m, 0, 23, 59, 59, 999)
      : Date.UTC(y, m - 1, 1, 0, 0, 0, 0);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function matchesDateExpr(timestamp: number | undefined, rawVal: string, op: ParsedClause['op'], now: number): boolean {
  if (typeof timestamp !== 'number') return false;
  const valLower = rawVal.trim().toLowerCase();
  const dayMs = 86_400_000;
  if (valLower === 'today' || valLower === "aujourd'hui") {
    return now - timestamp <= dayMs;
  }
  if (valLower.includes('..')) {
    const [loRaw, hiRaw] = valLower.split('..');
    const lo = loRaw ? parseIsoDateBound(loRaw, false) : -Infinity;
    const hi = hiRaw ? parseIsoDateBound(hiRaw, true) : Infinity;
    if (lo === null || hi === null) return false;
    return timestamp >= lo && timestamp <= hi;
  }
  const rel = valLower.match(/^(\d+)(d|j|w|m|y)$/);
  if (rel) {
    const count = parseInt(rel[1], 10);
    const mult = rel[2] === 'y' ? 365 : rel[2] === 'm' ? 30 : rel[2] === 'w' ? 7 : 1;
    const threshold = count * mult * dayMs;
    const age = now - timestamp;
    if (op === '>' || op === '>=') return age >= threshold;
    return age <= threshold;
  }
  const start = parseIsoDateBound(valLower, false);
  const end = parseIsoDateBound(valLower, true);
  if (start !== null && end !== null) {
    return timestamp >= start && timestamp <= end;
  }
  return false;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function parseDurationSec(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  const mmss = s.match(/^(\d+):(\d{1,2})$/);
  if (mmss) return parseInt(mmss[1], 10) * 60 + parseInt(mmss[2], 10);
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(s|sec|m|min|h)?$/);
  if (!m) return null;
  const num = parseFloat(m[1]);
  const unit = m[2] ?? 's';
  if (unit === 'h') return num * 3600;
  if (unit === 'm' || unit === 'min') return num * 60;
  return num;
}

function matchPattern(haystack: string, pattern: string): boolean {
  if (pattern.startsWith('/') && pattern.endsWith('/') && pattern.length > 2) {
    try {
      const re = new RegExp(pattern.slice(1, -1), 'i');
      return re.test(haystack);
    } catch {
      return false;
    }
  }
  if (pattern.includes('*')) {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    try {
      return new RegExp(`^${escaped}$`, 'i').test(haystack) || new RegExp(escaped, 'i').test(haystack);
    } catch {
      return false;
    }
  }
  return haystack.toLowerCase().includes(pattern.toLowerCase());
}

export function parseSearchQuery(query: string): ParsedQuery {
  const trimmed = query.trim();
  const empty: ParsedQuery = { clauses: [], freeTerms: [], orGroups: [] };
  if (!trimmed) return empty;

  const tokens = tokenizeQuery(trimmed);
  const clauses: ParsedClause[] = [];
  const freeTerms: { negated: boolean; text: string }[] = [];
  const orGroups: ParsedClause[][] = [];
  let currentGroup: ParsedClause[] = [];
  let sawOr = false;
  let pendingNot = false;

  const fieldSet = new Set<string>([
    'rating',
    'size',
    'tag',
    'ext',
    'type',
    'ocr',
    'color',
    'bpm',
    'key',
    'folder',
    'url',
    'name',
    'original',
    'note',
    'shape',
    'width',
    'height',
    'duration',
    'added',
    'has',
    'region',
    'camera',
    'iso',
    'focal',
    'taken',
    'modified',
    'storage',
    'words',
    'font',
    'gps',
    'taggroup',
  ]);

  for (const tok of tokens) {
    const upper = tok.toUpperCase();
    if (upper === 'AND') continue;
    if (upper === 'NOT') {
      pendingNot = true;
      continue;
    }
    if (upper === 'OR') {
      sawOr = true;
      if (currentGroup.length > 0) {
        orGroups.push(currentGroup);
        currentGroup = [];
      }
      continue;
    }

    const fieldMatch = tok.match(/^(-?)([\p{L}a-zA-Z]+):(>=|<=|>|<|=)?(.*)$/u);
    const rawKey = fieldMatch ? fieldMatch[2] : '';
    const resolvedField = fieldMatch
      ? (FIELD_ALIASES[rawKey] ?? FIELD_ALIASES[rawKey.toLowerCase()] ?? (fieldSet.has(rawKey.toLowerCase()) ? (rawKey.toLowerCase() as SearchField) : undefined))
      : undefined;
    if (fieldMatch && resolvedField) {
      const negated = fieldMatch[1] === '-' || pendingNot;
      pendingNot = false;
      const op = (fieldMatch[3] as ParsedClause['op']) || '=';
      const value = fieldMatch[4].replace(/^"|"$/g, '');
      const clause: ParsedClause = { negated, field: resolvedField, op, value };
      clauses.push(clause);
      currentGroup.push(clause);
      continue;
    }

    const negated = tok.startsWith('-') || pendingNot;
    pendingNot = false;
    const text = tok.replace(/^-/, '').replace(/^"|"$/g, '').toLowerCase();
    if (text) {
      freeTerms.push({ negated, text });
      currentGroup.push({ negated, value: text });
    }
  }

  if (sawOr && currentGroup.length > 0) {
    orGroups.push(currentGroup);
  }

  return { clauses, freeTerms, orGroups };
}

function compareNumeric(actual: number, op: ParsedClause['op'], target: number): boolean {
  switch (op) {
    case '>=':
      return actual >= target;
    case '<=':
      return actual <= target;
    case '>':
      return actual > target;
    case '<':
      return actual < target;
    default:
      return actual === target;
  }
}

function compareNumberOrRange(
  actual: number,
  rawVal: string,
  op: ParsedClause['op'],
  parser: (s: string) => number | null,
  eqTolerance = 0
): boolean {
  if (rawVal.includes('..')) {
    const [loRaw, hiRaw] = rawVal.split('..');
    const lo = loRaw ? parser(loRaw) : -Infinity;
    const hi = hiRaw ? parser(hiRaw) : Infinity;
    if (lo === null || hi === null) return false;
    return actual >= lo && actual <= hi;
  }
  const target = parser(rawVal);
  if (target === null || !Number.isFinite(target)) return false;
  if ((!op || op === '=') && eqTolerance > 0) {
    return Math.abs(actual - target) <= eqTolerance;
  }
  return compareNumeric(actual, op, target);
}

function matchClause(
  asset: AssetItem,
  clause: ParsedClause,
  folderNames: Record<string, string>,
  tagGroups: TagGroup[] = [],
  now = Date.now()
): boolean {
  let result = false;
  const valLower = clause.value.toLowerCase();
  const numParse = (s: string) => {
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : null;
  };

  if (!clause.field) {
    const haystack = [
      asset.name,
      asset.originalName ?? '',
      asset.ext,
      asset.kind,
      asset.notes,
      asset.ocrText ?? '',
      asset.aiDescription ?? '',
      asset.sourceUrl ?? '',
      asset.musicalKey ?? '',
      asset.exif?.camera ?? '',
      ...asset.tags,
      ...asset.annotations.map((an) => an.label),
      ...Object.values(asset.customFields),
    ]
      .join(' ')
      .toLowerCase();
    result = haystack.includes(valLower);
  } else {
    switch (clause.field) {
      case 'rating': {
        result = compareNumberOrRange(asset.rating, clause.value, clause.op, numParse);
        break;
      }
      case 'size': {
        result = compareNumberOrRange(asset.sizeBytes, clause.value, clause.op, parseByteSize);
        break;
      }
      case 'width': {
        result =
          typeof asset.width === 'number' &&
          compareNumberOrRange(asset.width, clause.value, clause.op, numParse);
        break;
      }
      case 'height': {
        result =
          typeof asset.height === 'number' &&
          compareNumberOrRange(asset.height, clause.value, clause.op, numParse);
        break;
      }
      case 'duration': {
        result =
          typeof asset.durationSec === 'number' &&
          compareNumberOrRange(asset.durationSec, clause.value, clause.op, parseDurationSec, 0.5);
        break;
      }
      case 'bpm': {
        result =
          typeof asset.bpm === 'number' &&
          compareNumberOrRange(asset.bpm, clause.value, clause.op, numParse);
        break;
      }
      case 'iso': {
        result =
          typeof asset.exif?.iso === 'number' &&
          compareNumberOrRange(asset.exif.iso, clause.value, clause.op, numParse);
        break;
      }
      case 'camera': {
        result = matchPattern(asset.exif?.camera ?? '', clause.value);
        break;
      }
      case 'focal': {
        const focalVal =
          asset.exif?.focalLengthMm ??
          (asset.exif?.focalLength ? parseFocalMm(asset.exif.focalLength) : null);
        result =
          focalVal !== null &&
          compareNumberOrRange(focalVal, clause.value, clause.op, parseFocalMm);
        break;
      }
      case 'taken': {
        result = matchesDateExpr(asset.exif?.takenAt ?? asset.createdAt, clause.value, clause.op, now);
        break;
      }
      case 'modified': {
        result = matchesDateExpr(asset.modifiedAt ?? asset.lastUsedAt, clause.value, clause.op, now);
        break;
      }
      case 'storage': {
        const mode = asset.storageMode ?? 'copy';
        result = mode === valLower;
        break;
      }
      case 'words': {
        const inferred =
          asset.wordCount ??
          (asset.markdownContent
            ? asset.markdownContent.trim().split(/\s+/).filter(Boolean).length
            : asset.ebookChapter
            ? asset.ebookChapter.paragraphs.join(' ').trim().split(/\s+/).filter(Boolean).length
            : 0);
        result = inferred > 0 && compareNumberOrRange(inferred, clause.value, clause.op, numParse);
        break;
      }
      case 'font': {
        const fonts = [asset.fontFamily ?? '', asset.webMeta?.font ?? ''].join(' ');
        result = matchPattern(fonts, clause.value);
        break;
      }
      case 'gps': {
        if (asset.exif?.gps) {
          const parts = clause.value.split(',').map((s) => s.trim());
          const lat = parseFloat(parts[0]);
          const lon = parseFloat(parts[1]);
          const radiusKm = parseFloat((parts[2] ?? '5').replace(/km$/i, ''));
          if (Number.isFinite(lat) && Number.isFinite(lon) && Number.isFinite(radiusKm)) {
            result =
              haversineKm(asset.exif.gps.lat, asset.exif.gps.lon, lat, lon) <= radiusKm;
          }
        }
        break;
      }
      case 'name': {
        result = matchPattern(asset.name, clause.value);
        break;
      }
      case 'original': {
        result = matchPattern(asset.originalName ?? asset.name, clause.value);
        break;
      }
      case 'note': {
        result = matchPattern(asset.notes ?? '', clause.value);
        break;
      }
      case 'shape': {
        if (asset.width && asset.height) {
          const ratio = asset.width / asset.height;
          if (valLower === 'landscape' || valLower === 'paysage') result = ratio > 1.08;
          else if (valLower === 'portrait') result = ratio < 0.92;
          else if (valLower === 'square' || valLower === 'carre' || valLower === 'carré')
            result = ratio >= 0.92 && ratio <= 1.08;
        }
        break;
      }
      case 'tag': {
        result = asset.tags.some((t) => matchPattern(t, clause.value));
        break;
      }
      case 'taggroup': {
        const group = tagGroups.find((g) => g.name.toLowerCase().includes(valLower));
        if (group) {
          const tagSet = new Set(group.tags.map((t) => t.toLowerCase()));
          result = asset.tags.some((t) => tagSet.has(t.toLowerCase()));
        }
        break;
      }
      case 'region': {
        result = asset.annotations.some((an) => matchPattern(an.label, clause.value));
        break;
      }
      case 'has': {
        if (valLower === 'note' || valLower === 'notes') result = Boolean(asset.notes.trim());
        else if (valLower === 'ocr') result = Boolean(asset.ocrText?.trim());
        else if (valLower === 'region' || valLower === 'annotation')
          result = asset.annotations.length > 0;
        else if (valLower === 'tag' || valLower === 'tags') result = asset.tags.length > 0;
        else if (valLower === 'url') result = Boolean(asset.sourceUrl?.trim());
        else if (valLower === 'crop') result = Boolean(asset.crop);
        else if (valLower === 'stack') result = Boolean(asset.stackId);
        else if (valLower === 'installed') result = Boolean(asset.fontInstalled);
        else if (valLower === 'author') result = Boolean(asset.author?.trim());
        break;
      }
      case 'added': {
        result = matchesDateExpr(asset.createdAt, clause.value, clause.op, now);
        break;
      }
      case 'ext': {
        const list = valLower.split(',').map((s) => s.trim().replace(/^\./, ''));
        result = list.includes(asset.ext.toLowerCase());
        break;
      }
      case 'type': {
        result = asset.kind.toLowerCase() === valLower;
        break;
      }
      case 'ocr': {
        result = matchPattern(asset.ocrText ?? '', clause.value);
        break;
      }
      case 'key': {
        result = (asset.musicalKey ?? '').toLowerCase().includes(valLower);
        break;
      }
      case 'folder': {
        const fn = asset.folderId ? (folderNames[asset.folderId] ?? '').toLowerCase() : 'unsorted';
        result = fn.includes(valLower);
        break;
      }
      case 'url': {
        result = (asset.sourceUrl ?? '').toLowerCase().includes(valLower);
        break;
      }
      case 'color': {
        const cov = matchingColorCoverage(asset, clause.value);
        result = cov >= 15;
        break;
      }
    }
  }

  return clause.negated ? !result : result;
}

export function matchesAssetQuery(
  asset: AssetItem,
  query: string,
  folderNames: Record<string, string>,
  colorFilter?: ColorFilter | null,
  options?: { tagGroups?: TagGroup[]; now?: number }
): boolean {
  if (colorFilter && colorFilter.hex) {
    const coverage = matchingColorCoverage(asset, colorFilter.hex);
    if (coverage < colorFilter.minCoverage) return false;
  }

  const tagGroups = options?.tagGroups ?? [];
  const now = options?.now ?? Date.now();
  const normalized = normalizeQueryString(query).trim();

  // Handle parenthesized sub-expressions like "(poster OR photo) -draft"
  if (normalized.includes('(') && normalized.includes(')')) {
    const groups: string[] = [];
    const remainder = normalized.replace(/\(([^()]+)\)/g, (_, inner: string) => {
      groups.push(inner.trim());
      return ' ';
    }).trim();
    const groupsOk = groups.every((g) =>
      matchesAssetQuery(asset, g, folderNames, null, { tagGroups, now })
    );
    if (!groupsOk) return false;
    if (!remainder) return true;
    return matchesAssetQuery(asset, remainder, folderNames, null, { tagGroups, now });
  }

  const parsed = parseSearchQuery(query);
  if (parsed.orGroups.length > 0) {
    return parsed.orGroups.some((group) =>
      group.every((c) => matchClause(asset, c, folderNames, tagGroups, now))
    );
  }

  for (const clause of parsed.clauses) {
    if (!matchClause(asset, clause, folderNames, tagGroups, now)) return false;
  }
  for (const term of parsed.freeTerms) {
    if (!matchClause(asset, { negated: term.negated, value: term.text }, folderNames, tagGroups, now)) {
      return false;
    }
  }
  return true;
}

export function findDuplicateIds(assets: AssetItem[]): Set<string> {
  const counts = new Map<string, string[]>();
  for (const a of assets) {
    if (a.trashed) continue;
    const list = counts.get(a.sha256) ?? [];
    list.push(a.id);
    counts.set(a.sha256, list);
  }
  const dupIds = new Set<string>();
  for (const list of counts.values()) {
    if (list.length > 1) {
      for (const id of list) dupIds.add(id);
    }
  }
  return dupIds;
}

export function findSimilarAssets(source: AssetItem, pool: AssetItem[], limit = 4): AssetItem[] {
  const sourceTags = new Set(source.tags.map((t) => t.toLowerCase()));
  return pool
    .filter((a) => a.id !== source.id && !a.trashed)
    .map((candidate) => {
      let score = 0;
      if (candidate.kind === source.kind) score += 2.5;
      for (const tag of candidate.tags) {
        if (sourceTags.has(tag.toLowerCase())) score += 1.5;
      }
      if (source.colors[0] && candidate.colors[0]) {
        const dist = colorDistance(source.colors[0].hex, candidate.colors[0].hex);
        score += Math.max(0, 1 - dist) * 3.0;
      }
      return { candidate, score };
    })
    .filter((x) => x.score > 1.0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.candidate);
}

export function sortAssets(assets: AssetItem[], sortMode: SortMode, colorTargetHex?: string | null): AssetItem[] {
  const copy = [...assets];
  switch (sortMode) {
    case 'rating':
      return copy.sort((a, b) => b.rating - a.rating || b.lastUsedAt - a.lastUsedAt);
    case 'size':
      return copy.sort((a, b) => b.sizeBytes - a.sizeBytes);
    case 'name':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'color': {
      const target = colorTargetHex || '#2B5F56';
      return copy.sort((a, b) => matchingColorCoverage(b, target) - matchingColorCoverage(a, target));
    }
    case 'recent':
    default:
      return copy.sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  }
}

export function findSimilarByMode(
  source: AssetItem,
  pool: AssetItem[],
  mode: 'content' | 'colors' = 'content',
  limit = 6
): AssetItem[] {
  if (mode === 'colors') {
    if (!source.colors.length) return [];
    return pool
      .filter((a) => a.id !== source.id && !a.trashed && a.colors.length > 0)
      .map((candidate) => {
        let sim = 0;
        for (const sw of source.colors.slice(0, 3)) {
          const best = Math.min(
            ...candidate.colors.map((c) => colorDistance(sw.hex, c.hex))
          );
          sim += Math.max(0, 1 - best) * (sw.coverage / 100);
        }
        return { candidate, score: sim };
      })
      .filter((x) => x.score > 0.15)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.candidate);
  }
  return findSimilarAssets(source, pool, limit);
}

/** Lightweight offline natural-language description matcher for AI Describe search mode. */
export function searchByDescription(assets: AssetItem[], phrase: string): AssetItem[] {
  const tokens = phrase
    .toLowerCase()
    .split(/[^a-z0-9\u00c0-\u024f\u4e00-\u9fff]+/i)
    .filter((t) => t.length >= 2 && !['the', 'and', 'with', 'des', 'les', 'une', 'sur', 'dans', 'pour', 'de', 'la', 'le'].includes(t));
  if (tokens.length === 0) return assets.filter((a) => !a.trashed);

  return assets
    .filter((a) => !a.trashed)
    .map((asset) => {
      const hay = [
        asset.aiDescription ?? '',
        asset.name,
        asset.notes,
        asset.ocrText ?? '',
        asset.kind,
        asset.tags.join(' '),
        asset.webMeta?.title ?? '',
        asset.webMeta?.excerpt ?? '',
        asset.annotations.map((an) => an.label).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) {
          score += (asset.aiDescription ?? '').toLowerCase().includes(tok) ? 3 : 1.5;
        }
      }
      return { asset, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.asset);
}

export const SEARCH_SYNTAX_EXAMPLES: { groupFr: string; groupEn: string; items: { query: string; labelFr: string; labelEn: string }[] }[] = [
  {
    groupFr: 'Combinaisons & groupes',
    groupEn: 'Combinations & groups',
    items: [
      { query: '(affiche OR photo) -brouillon', labelFr: 'Parenthèses + exclusion', labelEn: 'Parentheses + exclude' },
      { query: 'tag:post* | type:audio', labelFr: 'Joker * et OU |', labelEn: 'Wildcard * and OR |' },
      { query: 'name:/^IMG_\\d+/', labelFr: 'Regex /…/', labelEn: 'Regex /…/' },
    ],
  },
  {
    groupFr: 'Qualité, format & taille',
    groupEn: 'Quality, format & size',
    items: [
      { query: 'rating:>=4 size:<5mb', labelFr: 'Bien notés & légers', labelEn: 'Top-rated & small' },
      { query: 'format:jpg,png shape:landscape', labelFr: 'Format & orientation', labelEn: 'Format & orientation' },
      { query: 'duration:20s..1m', labelFr: 'Plage de durée', labelEn: 'Duration range' },
      { query: 'width:>1920', labelFr: 'Haute résolution', labelEn: 'High resolution' },
    ],
  },
  {
    groupFr: 'Métadonnées & contenu',
    groupEn: 'Metadata & content',
    items: [
      { query: 'has:ocr has:note', labelFr: 'Avec OCR & notes', labelEn: 'With OCR & notes' },
      { query: 'camera:R5 iso:>=400', labelFr: 'Boîtier & ISO', labelEn: 'Camera & ISO' },
      { query: 'bpm:110..135', labelFr: 'Plage BPM audio', labelEn: 'Audio BPM range' },
      { query: 'added:30d', labelFr: '30 derniers jours', labelEn: 'Last 30 days' },
      { query: 'storage:copy -has:tag', labelFr: 'Non tagués en copie', labelEn: 'Untagged local copies' },
    ],
  },
];

export function sanitizeUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

