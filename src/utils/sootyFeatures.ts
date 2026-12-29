import type {
  AiConnection,
  AssetItem,
  FolderItem,
  HistoryAssetState,
  HistorySnapshot,
  LocalApiConfig,
  SmartFolderItem,
  TagGroup,
} from '../types';
import { sanitizeUrl } from './searchParser';

export type RenameRule =
  | { mode: 'number'; baseName: string; start: number }
  | { mode: 'replace'; find: string; withText: string }
  | { mode: 'add'; prefix: string; suffix: string }
  | { mode: 'fields'; template: string };

function splitNameExt(filename: string, fallbackExt: string): { stem: string; ext: string } {
  const dot = filename.lastIndexOf('.');
  if (dot > 0) {
    return { stem: filename.slice(0, dot), ext: filename.slice(dot + 1) };
  }
  return { stem: filename, ext: fallbackExt };
}

export function formatTemplateName(asset: AssetItem, template: string, index: number): string {
  const date = new Date(asset.createdAt);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const { stem } = splitNameExt(asset.originalName ?? asset.name, asset.ext);
  const camera = (asset.exif?.camera ?? 'cam').replace(/\s+/g, '-');
  const size = asset.width && asset.height ? `${asset.width}x${asset.height}` : `${Math.round(asset.sizeBytes / 1024)}KB`;
  const tags = asset.tags.slice(0, 2).join('-') || 'untagged';

  return template
    .replace(/\{date\}/g, `${y}-${m}-${d}`)
    .replace(/\{taken\}/g, `${y}-${m}-${d}`)
    .replace(/\{camera\}/g, camera)
    .replace(/\{size\}/g, size)
    .replace(/\{tags\}/g, tags)
    .replace(/\{original\}/g, stem)
    .replace(/\{number\}/g, String(index + 1).padStart(2, '0'))
    .trim();
}

/** Applies one of SOOTY's 4 batch-rename rules while preserving originalName for revert. */
export function applyBatchRename(
  assets: AssetItem[],
  targetIds: string[],
  rule: RenameRule
): AssetItem[] {
  const idSet = new Set(targetIds);
  let seq = 0;

  return assets.map((asset) => {
    if (!idSet.has(asset.id)) return asset;
    const { stem, ext } = splitNameExt(asset.name, asset.ext);
    let nextStem = stem;

    if (rule.mode === 'number') {
      const base = rule.baseName.trim() || 'asset';
      const num = String(rule.start + seq).padStart(2, '0');
      nextStem = `${base}-${num}`;
    } else if (rule.mode === 'replace') {
      if (rule.find) {
        nextStem = stem.split(rule.find).join(rule.withText);
      }
    } else if (rule.mode === 'add') {
      nextStem = `${rule.prefix}${stem}${rule.suffix}`;
    } else if (rule.mode === 'fields') {
      const rendered = formatTemplateName(asset, rule.template || '{original}', seq);
      nextStem = rendered || stem;
    }

    seq += 1;
    const nextName = `${nextStem.trim() || stem}.${ext}`;
    if (nextName === asset.name) return asset;
    return {
      ...asset,
      originalName: asset.originalName ?? asset.name,
      name: nextName,
    };
  });
}

/** Groups selected assets into a stack with the first ID as cover. */
export function createAssetStack(
  assets: AssetItem[],
  targetIds: string[],
  stackId = `stk-${Date.now()}`
): AssetItem[] {
  if (targetIds.length < 2) return assets;
  const idSet = new Set(targetIds);
  const coverId = targetIds[0];

  return assets.map((a) => {
    if (!idSet.has(a.id)) return a;
    return {
      ...a,
      stackId,
      isStackCover: a.id === coverId,
    };
  });
}

/** Removes one asset from its stack and promotes a new cover if needed. */
export function unstackAsset(assets: AssetItem[], assetId: string): AssetItem[] {
  const target = assets.find((a) => a.id === assetId);
  if (!target?.stackId) return assets;
  const stackId = target.stackId;
  const remaining = assets.filter((a) => a.stackId === stackId && a.id !== assetId && !a.trashed);

  return assets.map((a) => {
    if (a.id === assetId) {
      return { ...a, stackId: null, isStackCover: false };
    }
    if (remaining.length <= 1 && a.stackId === stackId) {
      return { ...a, stackId: null, isStackCover: false };
    }
    if (target.isStackCover && remaining.length > 1 && a.id === remaining[0].id) {
      return { ...a, isStackCover: true };
    }
    return a;
  });
}

export function dissolveStack(assets: AssetItem[], stackId: string): AssetItem[] {
  return assets.map((a) =>
    a.stackId === stackId ? { ...a, stackId: null, isStackCover: false } : a
  );
}

/** Merges duplicate copies into keepId (union tags/notes/annotations) and moves duplicates to Trash. */
export function mergeDuplicateGroup(
  assets: AssetItem[],
  keepId: string,
  duplicateIds: string[]
): AssetItem[] {
  const dupSet = new Set(duplicateIds.filter((id) => id !== keepId));
  if (dupSet.size === 0) return assets;

  const keeper = assets.find((a) => a.id === keepId);
  if (!keeper) return assets;

  const dupItems = assets.filter((a) => dupSet.has(a.id));
  const mergedTags = Array.from(
    new Set([...keeper.tags, ...dupItems.flatMap((d) => d.tags)])
  );
  const extraNotes = dupItems
    .map((d) => d.notes.trim())
    .filter((n) => n && !keeper.notes.includes(n));
  const mergedNotes = [keeper.notes.trim(), ...extraNotes].filter(Boolean).join('\n');
  const mergedFolderId = keeper.folderId ?? dupItems.find((d) => d.folderId)?.folderId ?? null;
  const bestRating = Math.max(keeper.rating, ...dupItems.map((d) => d.rating));

  return assets.map((a) => {
    if (a.id === keepId) {
      return {
        ...a,
        tags: mergedTags,
        notes: mergedNotes,
        folderId: mergedFolderId,
        rating: bestRating,
      };
    }
    if (dupSet.has(a.id)) {
      return { ...a, trashed: true };
    }
    return a;
  });
}

/** Captures an organizing history snapshot (names, tags, folders, ratings, notes). */
export function createHistorySnapshot(
  assets: AssetItem[],
  label: string,
  now = Date.now()
): HistorySnapshot {
  const assetsState: Record<string, HistoryAssetState> = {};
  const active = assets.filter((a) => !a.trashed);
  for (const a of active) {
    assetsState[a.id] = {
      name: a.name,
      tags: [...a.tags],
      folderId: a.folderId,
      rating: a.rating,
      notes: a.notes,
    };
  }
  return {
    id: `hist-${now}-${Math.floor(Math.random() * 1000)}`,
    label: label.trim() || 'Snapshot',
    createdAt: now,
    itemCount: active.length,
    assetsState,
  };
}

export function diffHistorySnapshot(
  assets: AssetItem[],
  snapshot: HistorySnapshot
): number {
  let changed = 0;
  for (const a of assets) {
    const prev = snapshot.assetsState[a.id];
    if (!prev) continue;
    const sameTags =
      prev.tags.length === a.tags.length && prev.tags.every((t, i) => t === a.tags[i]);
    if (
      prev.name !== a.name ||
      !sameTags ||
      prev.folderId !== a.folderId ||
      prev.rating !== a.rating ||
      prev.notes !== a.notes
    ) {
      changed += 1;
    }
  }
  return changed;
}

export function restoreHistorySnapshot(
  assets: AssetItem[],
  snapshot: HistorySnapshot
): AssetItem[] {
  return assets.map((a) => {
    const prev = snapshot.assetsState[a.id];
    if (!prev) return a; // Keep assets added after the snapshot untouched (SOOTY behavior)
    return {
      ...a,
      name: prev.name,
      tags: [...prev.tags],
      folderId: prev.folderId,
      rating: prev.rating,
      notes: prev.notes,
    };
  });
}

export interface LibraryPackExport {
  format: 'optimal-acuity-pack-v1';
  exportedAt: number;
  assets: AssetItem[];
  folders: FolderItem[];
  smartFolders: SmartFolderItem[];
  tagGroups: TagGroup[];
}

export function exportLibraryPackJson(payload: Omit<LibraryPackExport, 'format' | 'exportedAt'>): string {
  const envelope: LibraryPackExport = {
    format: 'optimal-acuity-pack-v1',
    exportedAt: Date.now(),
    ...payload,
  };
  return JSON.stringify(envelope, null, 2);
}

/** Creates a safe web bookmark asset from a pasted URL (never throws, rejects non-http/https). */
export function buildWebsiteAsset(
  rawUrl: string,
  options?: { title?: string; note?: string; tags?: string[]; folderId?: string | null; now?: number }
): AssetItem | null {
  const candidate = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
  const safeUrl = sanitizeUrl(normalized);
  if (!safeUrl) return null;

  const parsed = new URL(safeUrl);
  const domain = parsed.hostname.replace(/^www\./, '');
  const now = options?.now ?? Date.now();
  const cleanTitle = options?.title?.trim() || `${domain}${parsed.pathname !== '/' ? parsed.pathname : ''}`;
  const slug = domain.replace(/[^a-z0-9-]/gi, '-').toLowerCase();

  return {
    id: `web-${now}-${Math.floor(Math.random() * 1000)}`,
    name: `${slug}.post`,
    originalName: `${slug}.post`,
    ext: 'post',
    kind: 'web',
    sizeBytes: 380 * 1024,
    rating: 3,
    tags: options?.tags && options.tags.length > 0 ? options.tags : ['web', 'bookmark'],
    folderId: options?.folderId ?? null,
    trashed: false,
    createdAt: now,
    lastUsedAt: now,
    sourceUrl: safeUrl,
    notes: options?.note?.trim() || `Saved from ${domain}`,
    sha256: `web-${now}-${slug}`,
    colors: [],
    annotations: [],
    webMeta: {
      domain,
      title: cleanTitle,
      excerpt: options?.note?.trim() || `Captured webpage reference from ${safeUrl}`,
    },
    customFields: {
      domain,
    },
  };
}

export function generateApiToken(length = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = 'oa_';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const DEFAULT_AI_CONNECTIONS: AiConnection[] = [
  { id: 'conn-claude', name: 'Claude Desktop', kind: 'claude-desktop', enabled: true, permission: 'ask' },
  { id: 'conn-cursor', name: 'Cursor', kind: 'cursor', enabled: false, permission: 'ask' },
  { id: 'conn-chatgpt', name: 'ChatGPT Desktop', kind: 'chatgpt', enabled: false, permission: 'view-only' },
  { id: 'conn-code', name: 'Claude Code CLI', kind: 'claude-code', enabled: true, permission: 'ask' },
  { id: 'conn-other', name: 'Other AI Assistant / Scripts', kind: 'other', enabled: true, permission: 'ask' },
];

export const DEFAULT_LOCAL_API_CONFIG: LocalApiConfig = {
  enabled: true,
  port: 41590,
  token: 'oa_local_7kP9mQ2rT4vX8zB1nC5dF6hJ',
  extensionDragBox: true,
  extensionDefaultFolderId: null,
};

export const MCP_TOOLS_CATALOG: { name: string; scope: 'read' | 'write' | 'plan' }[] = [
  { name: 'search_assets', scope: 'read' },
  { name: 'get_asset', scope: 'read' },
  { name: 'get_assets', scope: 'read' },
  { name: 'view_assets', scope: 'read' },
  { name: 'list_folders', scope: 'read' },
  { name: 'list_tags', scope: 'read' },
  { name: 'list_smart_folders', scope: 'read' },
  { name: 'list_stacks', scope: 'read' },
  { name: 'library_info', scope: 'read' },
  { name: 'find_duplicates', scope: 'read' },
  { name: 'list_changes', scope: 'read' },
  { name: 'list_plugin_commands', scope: 'read' },
  { name: 'propose_changes', scope: 'plan' },
  { name: 'apply_changes', scope: 'write' },
  { name: 'undo_changes', scope: 'write' },
  { name: 'import_assets', scope: 'write' },
  { name: 'create_folder', scope: 'write' },
  { name: 'create_smart_folder', scope: 'write' },
  { name: 'run_plugin_command', scope: 'write' },
  { name: 'show_in_sooty', scope: 'read' },
];

export function buildMcpConfigJson(port: number): string {
  return JSON.stringify(
    {
      mcpServers: {
        'optimal-acuity': {
          command: 'sooty-mcp-bridge',
          args: ['--port', String(port)],
        },
      },
    },
    null,
    2
  );
}

export function buildClaudeCodeCommand(port: number): string {
  return `claude mcp add optimal-acuity -- sooty-mcp-bridge --port ${port}`;
}

export function buildOtherAssistantPrompt(port: number): string {
  return `Connect to my local optimal acuity MCP server via stdio command "sooty-mcp-bridge --port ${port}". Use read-only tools first (search_assets, get_assets, list_folders) and always call propose_changes before editing existing items.`;
}

export function buildLocalApiCurl(port: number, token: string): string {
  return `curl -G -H "Authorization: Bearer ${token}" \\\n  --data-urlencode "query=rating:>=4 size:<10mb" \\\n  http://127.0.0.1:${port}/api/v1/search`;
}

export function buildPowerShellApiCurl(port: number, token: string): string {
  return `$T = "${token}"\ncurl.exe -G -H "Authorization: Bearer $T" \`\n  --data-urlencode "query=rating:>=4 size:<10mb" \`\n  http://127.0.0.1:${port}/api/v1/search`;
}

