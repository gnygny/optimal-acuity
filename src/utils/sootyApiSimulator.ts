import type {
  AiSearchSettings,
  AssetItem,
  ExtensionShortcutMap,
  FolderItem,
  PluginItem,
  SmartFolderItem,
  TagGroup,
} from '../types';
import { findDuplicateIds, matchesAssetQuery, colorDistance } from './searchParser';

export const DEFAULT_EXTENSION_SHORTCUTS: ExtensionShortcutMap = {
  collectPage: 'Alt+Shift+S',
  captureBlock: 'Alt+Shift+D',
  captureFullPage: 'Alt+Shift+F',
  saveWebsite: 'Alt+Shift+G',
};

export const DEFAULT_AI_SEARCH_SETTINGS: AiSearchSettings = {
  enabled: true,
  modelReady: true,
  modelSizeGb: 1.5,
  languages: ['en', 'fr', 'zh'],
  visualSimilarityEngine: 'hybrid',
  dontAskUntil: null,
};

export interface ApiEndpointSpec {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  summaryFr: string;
  summaryEn: string;
  authRequired: boolean;
  sampleQuery?: string;
  sampleBody?: string;
  canSimulate: boolean;
}

export const API_ENDPOINTS_CATALOG: ApiEndpointSpec[] = [
  {
    id: 'hello',
    method: 'GET',
    path: '/api/v1/hello',
    summaryFr: 'Vérifie si l’application répond (sans token)',
    summaryEn: 'Health check, tells whether the app is running (no token)',
    authRequired: false,
    canSimulate: true,
  },
  {
    id: 'info',
    method: 'GET',
    path: '/api/v1/info',
    summaryFr: 'Nom, chemin et nombre d’éléments',
    summaryEn: 'Library name, location, and item count',
    authRequired: true,
    canSimulate: true,
  },
  {
    id: 'search',
    method: 'GET',
    path: '/api/v1/search',
    summaryFr: 'Recherche avancée, filtres couleur/scope/tri',
    summaryEn: 'Full search syntax with scope, sort, and limits',
    authRequired: true,
    sampleQuery: 'rating:>=4',
    canSimulate: true,
  },
  {
    id: 'folders',
    method: 'GET',
    path: '/api/v1/folders',
    summaryFr: 'Lister ou créer des dossiers (POST)',
    summaryEn: 'List folders or create one (POST)',
    authRequired: true,
    canSimulate: true,
  },
  {
    id: 'tags',
    method: 'GET',
    path: '/api/v1/tags',
    summaryFr: 'Tous les tags avec leur nombre d’items',
    summaryEn: 'All tags and how many items have each',
    authRequired: true,
    canSimulate: true,
  },
  {
    id: 'tag-groups',
    method: 'GET',
    path: '/api/v1/tag-groups',
    summaryFr: 'Groupes de tags configurés',
    summaryEn: 'Configured tag groups',
    authRequired: true,
    canSimulate: true,
  },
  {
    id: 'smart-folders',
    method: 'GET',
    path: '/api/v1/smart-folders',
    summaryFr: 'Dossiers intelligents et leurs requêtes',
    summaryEn: 'Smart folders and their filter expressions',
    authRequired: true,
    canSimulate: true,
  },
  {
    id: 'stacks',
    method: 'GET',
    path: '/api/v1/stacks',
    summaryFr: 'Piles d’éléments et couvertures',
    summaryEn: 'Item stacks and cover IDs',
    authRequired: true,
    canSimulate: true,
  },
  {
    id: 'duplicates',
    method: 'GET',
    path: '/api/v1/duplicates',
    summaryFr: 'Doublons groupés (same / close / loose)',
    summaryEn: 'Grouped duplicates (same / close / loose)',
    authRequired: true,
    sampleQuery: 'level=same',
    canSimulate: true,
  },
  {
    id: 'plugin-commands',
    method: 'GET',
    path: '/api/v1/plugin-commands',
    summaryFr: 'Commandes exposées par les plug-ins installés',
    summaryEn: 'Commands exposed by installed plugins',
    authRequired: true,
    canSimulate: true,
  },
  {
    id: 'contact-sheet',
    method: 'POST',
    path: '/api/v1/contact-sheet',
    summaryFr: 'Planche-contact numérotée (jusqu’à 100 items)',
    summaryEn: 'Render numbered contact sheet (up to 100 items)',
    authRequired: true,
    sampleBody: '{"query":"type:image","limit":20}',
    canSimulate: false,
  },
  {
    id: 'import',
    method: 'POST',
    path: '/api/v1/import',
    summaryFr: 'Importer des URLs http/https/data: ou fichiers locaux',
    summaryEn: 'Import web URLs or local files/folders',
    authRequired: true,
    sampleBody: '{"items":[{"url":"https://example.com/a.jpg","tags":["ref"]}]}',
    canSimulate: false,
  },
  {
    id: 'web',
    method: 'POST',
    path: '/api/v1/web',
    summaryFr: 'Sauvegarder un post ou une vidéo (Web Downloader)',
    summaryEn: 'Save post or video page (needs Web Downloader)',
    authRequired: true,
    sampleBody: '{"url":"https://x.com/studio/status/123"}',
    canSimulate: false,
  },
  {
    id: 'site',
    method: 'POST',
    path: '/api/v1/site',
    summaryFr: 'Capturer un site web en favori local',
    summaryEn: 'Save a website bookmark item',
    authRequired: true,
    sampleBody: '{"url":"https://sooty.app/"}',
    canSimulate: false,
  },
  {
    id: 'changes-preview',
    method: 'POST',
    path: '/api/v1/changes/preview',
    summaryFr: 'Simuler des éditions par lot sans modifier',
    summaryEn: 'Preview batch edits without applying changes',
    authRequired: true,
    sampleBody: '{"changes":[{"query":"rating:>=4","action":"addTags","tags":["pick"]}]}',
    canSimulate: false,
  },
  {
    id: 'changes-apply',
    method: 'POST',
    path: '/api/v1/changes/apply',
    summaryFr: 'Appliquer une proposition après approbation',
    summaryEn: 'Apply a previewed proposal after user approval',
    authRequired: true,
    sampleBody: '{"proposalId":"prop_example"}',
    canSimulate: false,
  },
  {
    id: 'changes-undo',
    method: 'POST',
    path: '/api/v1/changes/undo',
    summaryFr: 'Annuler un changement précis ou le dernier',
    summaryEn: 'Undo a specific change or the latest one',
    authRequired: true,
    sampleBody: '{}',
    canSimulate: false,
  },
];

export interface ApiSimContext {
  assets: AssetItem[];
  folders: FolderItem[];
  smartFolders: SmartFolderItem[];
  tagGroups: TagGroup[];
  plugins: PluginItem[];
  port: number;
}

/** Pure in-memory simulator for read-only Local HTTP API v1 endpoints. */
export function simulateLocalApiRequest(
  endpointId: string,
  param: string,
  ctx: ApiSimContext
): { status: number; body: Record<string, unknown> } {
  const active = ctx.assets.filter((a) => !a.trashed);
  const folderNames: Record<string, string> = {};
  for (const f of ctx.folders) folderNames[f.id] = f.name;

  switch (endpointId) {
    case 'hello':
      return {
        status: 200,
        body: { ok: true, app: 'optimal acuity', apiVersion: 'v1', port: ctx.port },
      };
    case 'info':
      return {
        status: 200,
        body: {
          name: 'optimal acuity Library',
          location: '~/Pictures/OptimalAcuity.library',
          itemCount: active.length,
          trashedCount: ctx.assets.length - active.length,
          foldersCount: ctx.folders.length,
          smartFoldersCount: ctx.smartFolders.length,
        },
      };
    case 'search': {
      const q = param.trim();
      const hits = active.filter((a) =>
        matchesAssetQuery(a, q, folderNames, null, { tagGroups: ctx.tagGroups })
      );
      return {
        status: 200,
        body: {
          query: q,
          total: hits.length,
          items: hits.slice(0, 12).map((a) => ({
            id: a.id,
            name: a.name,
            ext: a.ext,
            rating: a.rating,
            tags: a.tags,
            sizeBytes: a.sizeBytes,
          })),
        },
      };
    }
    case 'folders':
      return {
        status: 200,
        body: {
          folders: ctx.folders.map((f) => ({
            id: f.id,
            name: f.name,
            count: active.filter((a) => a.folderId === f.id).length,
          })),
        },
      };
    case 'tags': {
      const counts = new Map<string, number>();
      for (const a of active) {
        for (const t of a.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
      }
      const tags = Array.from(counts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
      return { status: 200, body: { total: tags.length, tags } };
    }
    case 'tag-groups':
      return { status: 200, body: { groups: ctx.tagGroups } };
    case 'smart-folders':
      return { status: 200, body: { smartFolders: ctx.smartFolders } };
    case 'stacks': {
      const map = new Map<string, string[]>();
      for (const a of active) {
        if (!a.stackId) continue;
        const list = map.get(a.stackId) ?? [];
        list.push(a.id);
        map.set(a.stackId, list);
      }
      const stacks = Array.from(map.entries()).map(([id, itemIds]) => ({
        id,
        itemIds,
        coverId: active.find((a) => a.stackId === id && a.isStackCover)?.id ?? itemIds[0],
      }));
      return { status: 200, body: { total: stacks.length, stacks } };
    }
    case 'duplicates': {
      const level = param.includes('loose')
        ? 'loose'
        : param.includes('close')
        ? 'close'
        : 'same';
      const exactIds = findDuplicateIds(active);
      const groups: string[][] = [];
      if (exactIds.size > 0) {
        const byHash = new Map<string, string[]>();
        for (const a of active) {
          if (!exactIds.has(a.id)) continue;
          const list = byHash.get(a.sha256) ?? [];
          list.push(a.id);
          byHash.set(a.sha256, list);
        }
        for (const list of byHash.values()) groups.push(list);
      }
      if (level !== 'same' && groups.length < 10) {
        // Also group visually close color palettes for close/loose preview
        for (let i = 0; i < active.length; i++) {
          for (let j = i + 1; j < active.length; j++) {
            const a = active[i];
            const b = active[j];
            if (a.sha256 === b.sha256) continue;
            if (a.kind !== b.kind || !a.colors[0] || !b.colors[0]) continue;
            const d = colorDistance(a.colors[0].hex, b.colors[0].hex);
            if ((level === 'close' && d < 0.08) || (level === 'loose' && d < 0.16)) {
              groups.push([a.id, b.id]);
            }
          }
        }
      }
      return { status: 200, body: { level, groupCount: groups.length, groups } };
    }
    case 'plugin-commands': {
      const commands = ctx.plugins
        .filter((p) => p.installed && p.commandLabel)
        .map((p) => ({ plugin: p.id, id: p.id, title: p.commandLabel }));
      return { status: 200, body: { commands } };
    }
    default:
      return { status: 400, body: { error: 'Endpoint requires approval or write payload' } };
  }
}

export const PLUGIN_CAPABILITIES = [
  'Thumbnails & previews',
  'Processing on import',
  'Context menu commands',
  'Background analysis',
  'Inspector panels',
  'Searchable & sortable fields',
  'Tag suggestions',
];

export const PLUGIN_SDK_MANIFEST = `id = "yourname.size-tags"
name = "Size tags"
api = "1.0"
icon = "scales"

[[commands]]
id = "tag-big"
title = "Tag large files"`;

export const PLUGIN_SDK_RUST = `impl Plugin for SizeTags {
    fn run_command(_: &str, assets: Vec<Asset>) -> Result<CommandResult, String> {
        let patches = assets.iter()
            .filter(|a| a.size > 10 * 1024 * 1024)
            .map(|a| patch(&a.id).add_tag("large"))
            .collect();
        Ok(CommandResult::patches(patches, "Done"))
    }
}`;

export function buildApiEndpointCurl(
  spec: ApiEndpointSpec,
  port: number,
  token: string,
  param?: string
): string {
  const auth = spec.authRequired ? `-H "Authorization: Bearer ${token}" ` : '';
  if (spec.method === 'GET') {
    const q = param?.trim() || spec.sampleQuery;
    if (q) {
      return `curl -G ${auth}--data-urlencode "${spec.id === 'duplicates' ? q : `query=${q}`}" http://127.0.0.1:${port}${spec.path}`;
    }
    return `curl ${auth}http://127.0.0.1:${port}${spec.path}`;
  }
  const body = spec.sampleBody ?? '{}';
  return `curl -X POST ${auth}-H "Content-Type: application/json" -d '${body}' http://127.0.0.1:${port}${spec.path}`;
}
