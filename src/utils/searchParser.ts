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

function tokenizeQuery(input: string): string[] {
  const normalized = input
    .replace(/：/g, ':')
    .replace(/｜/g, ' OR ')
    .replace(/\s*\|\s*/g, ' OR ')
    .replace(/\s+或\s+/g, ' OR ')
    .replace(/[（）()]/g, ' ');
  const tokens: string[] = [];
  const regex = /(-?[a-zA-Z]+:(?:>=|<=|>|<|=)?(?:"[^"]+"|\/[^/]+\/|\S+))|(-?"[^"]+")|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(normalized)) !== null) {
    tokens.push(match[0]);
  }
  return tokens;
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

    const fieldMatch = tok.match(/^(-?)([a-zA-Z]+):(>=|<=|>|<|=)?(.*)$/);
    if (fieldMatch && fieldSet.has(fieldMatch[2].toLowerCase())) {
      const negated = fieldMatch[1] === '-' || pendingNot;
      pendingNot = false;
      const field = fieldMatch[2].toLowerCase() as SearchField;
      const op = (fieldMatch[3] as ParsedClause['op']) || '=';
      const value = fieldMatch[4].replace(/^"|"$/g, '');
      const clause: ParsedClause = { negated, field, op, value };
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
        break;
      }
      case 'added': {
        const dayMs = 86_400_000;
        if (valLower === 'today' || valLower === "aujourd'hui") {
          result = now - asset.createdAt <= dayMs;
        } else {
          const rel = valLower.match(/^(\d+)(d|j|w|m|y)$/);
          if (rel) {
            const count = parseInt(rel[1], 10);
            const mult =
              rel[2] === 'y' ? 365 : rel[2] === 'm' ? 30 : rel[2] === 'w' ? 7 : 1;
            result = now - asset.createdAt <= count * mult * dayMs;
          } else if (/^\d{4}-\d{2}$/.test(valLower)) {
            const d = new Date(asset.createdAt);
            const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            result = ym === valLower;
          }
        }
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
