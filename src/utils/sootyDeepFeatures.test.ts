import assert from 'node:assert/strict';
import test from 'node:test';
import type { AssetItem } from '../types';
import {
  findSimilarByMode,
  matchesAssetQuery,
  searchByDescription,
} from './searchParser';
import {
  buildApiEndpointCurl,
  API_ENDPOINTS_CATALOG,
  simulateLocalApiRequest,
} from './sootyApiSimulator';
import {
  MCP_TOOLS_CATALOG,
  buildClaudeCodeCommand,
  buildOtherAssistantPrompt,
  buildPowerShellApiCurl,
} from './sootyFeatures';

const BASE_TIME = Date.UTC(2026, 5, 15, 12, 0, 0);

const SAMPLE_ASSETS: AssetItem[] = [
  {
    id: 'img-1',
    name: 'paris-poster.jpg',
    ext: 'jpg',
    kind: 'image',
    sizeBytes: 1200000,
    width: 2400,
    height: 1600,
    rating: 5,
    tags: ['poster', 'paris'],
    folderId: 'f1',
    trashed: false,
    createdAt: Date.UTC(2026, 2, 10),
    lastUsedAt: BASE_TIME,
    notes: 'Exhibition poster',
    aiDescription: 'Minimalist blue poster overlooking the Seine at dusk',
    sha256: 'hash-a',
    storageMode: 'copy',
    colors: [{ hex: '#2B5F56', coverage: 60 }],
    annotations: [],
    exif: {
      camera: 'Canon R5',
      iso: 800,
      focalLength: '35mm',
      focalLengthMm: 35,
      takenAt: Date.UTC(2026, 2, 8),
      gps: { lat: 48.8566, lon: 2.3522 },
    },
    customFields: {},
  },
  {
    id: 'doc-1',
    name: 'notes-architecture.md',
    ext: 'md',
    kind: 'markdown',
    sizeBytes: 42000,
    rating: 4,
    tags: ['draft', 'notes'],
    folderId: 'f1',
    trashed: false,
    createdAt: BASE_TIME - 40 * 86_400_000,
    modifiedAt: BASE_TIME - 400 * 86_400_000,
    lastUsedAt: BASE_TIME - 20 * 86_400_000,
    notes: 'Architecture guide',
    author: 'Erian',
    wordCount: 12500,
    storageMode: 'linked',
    sha256: 'hash-b',
    colors: [],
    annotations: [],
    customFields: {},
  },
  {
    id: 'img-dup',
    name: 'paris-poster-copy.jpg',
    ext: 'jpg',
    kind: 'image',
    sizeBytes: 1200000,
    width: 2400,
    height: 1600,
    rating: 3,
    tags: ['poster'],
    folderId: null,
    trashed: false,
    createdAt: BASE_TIME - 5 * 86_400_000,
    lastUsedAt: BASE_TIME - 2 * 86_400_000,
    notes: '',
    fontInstalled: true,
    webMeta: { domain: 'studio.test', title: 'Studio', excerpt: '', font: 'Inter' },
    sha256: 'hash-a',
    storageMode: 'missing',
    colors: [{ hex: '#2B5F56', coverage: 55 }],
    annotations: [],
    customFields: {},
  },
];

const FOLDERS = { f1: 'Editorial' };

test('search supports format alias, focal range, date ranges, modified, storage, words, font, gps, has:author/installed', () => {
  const opts = { now: BASE_TIME };
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], 'format:jpg,png', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], 'focal:24..70', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], 'focal:85..200', FOLDERS, null, opts), false);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], 'taken:2026-03', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], 'added:2026-01-01..2026-03-31', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[1], 'modified:>1y', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[1], 'storage:linked', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[2], 'storage:missing', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[1], 'words:>10000', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[1], 'has:author', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[2], 'has:installed font:Inter', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], 'gps:48.86,2.35,5km', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], 'gps:35.67,139.65,5km', FOLDERS, null, opts), false);
});

test('search supports Chinese aliases, full-width quotes, and parenthesized grouping', () => {
  const opts = { now: BASE_TIME };
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], '标签：poster 评分：>=4', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], '格式:jpg “paris”', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[0], '(poster OR guide) -draft', FOLDERS, null, opts), true);
  assert.equal(matchesAssetQuery(SAMPLE_ASSETS[1], '(poster OR guide) -draft', FOLDERS, null, opts), false);
});

test('searchByDescription and findSimilarByMode return relevant ranked matches', () => {
  const descHits = searchByDescription(SAMPLE_ASSETS, 'blue poster Seine');
  assert.equal(descHits[0]?.id, 'img-1');

  const colorSims = findSimilarByMode(SAMPLE_ASSETS[0], SAMPLE_ASSETS, 'colors', 5);
  assert.equal(colorSims[0]?.id, 'img-dup');
});

test('MCP catalog has all 20 tools including show_in_sooty and helper builders work', () => {
  assert.equal(MCP_TOOLS_CATALOG.length, 20);
  assert.equal(MCP_TOOLS_CATALOG.some((t) => t.name === 'show_in_sooty'), true);
  assert.match(buildClaudeCodeCommand(41590), /claude mcp add/);
  assert.match(buildOtherAssistantPrompt(41590), /propose_changes/);
  assert.match(buildPowerShellApiCurl(41590, 'tok123'), /curl\.exe/);
});

test('simulateLocalApiRequest handles hello, info, search, tags, and duplicates levels', () => {
  const ctx = {
    assets: SAMPLE_ASSETS,
    folders: [{ id: 'f1', name: 'Editorial' }],
    smartFolders: [{ id: 'sf1', name: 'Top', query: 'rating:>=4' }],
    tagGroups: [{ id: 'tg1', name: 'Print', color: '#2B5F56', tags: ['poster'] }],
    plugins: [
      {
        id: 'p1',
        name: 'Size tags',
        version: '0.3.0',
        description: 'demo',
        installed: true,
        commandLabel: 'Tag large',
        permissions: { filesystem: 'assigned-only' as const, networkAllowed: false, memoryCapMb: 512 },
      },
    ],
    port: 41590,
  };

  assert.equal(simulateLocalApiRequest('hello', '', ctx).status, 200);
  assert.equal(simulateLocalApiRequest('info', '', ctx).body.itemCount, 3);
  assert.equal(simulateLocalApiRequest('search', 'rating:>=4', ctx).body.total, 2);
  assert.equal(simulateLocalApiRequest('duplicates', 'level=same', ctx).body.groupCount, 1);
  assert.equal((simulateLocalApiRequest('plugin-commands', '', ctx).body.commands as unknown[]).length, 1);

  const searchSpec = API_ENDPOINTS_CATALOG.find((e) => e.id === 'search')!;
  assert.match(buildApiEndpointCurl(searchSpec, 41590, 'abc', 'rating:>=5'), /Authorization: Bearer abc/);
});
