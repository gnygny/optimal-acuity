import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  History,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Tag,
  Terminal,
  Trash2,
} from 'lucide-react';
import type {
  AiConnection,
  AiPermissionMode,
  AssetItem,
  FolderItem,
  HistorySnapshot,
  LocalApiConfig,
  LocaleCode,
  SmartFolderItem,
  TagGroup,
} from '../types';
import {
  MCP_TOOLS_CATALOG,
  buildLocalApiCurl,
  buildMcpConfigJson,
  diffHistorySnapshot,
  exportLibraryPackJson,
  generateApiToken,
} from '../utils/sootyFeatures';

interface ConnectionsSettingsPanelProps {
  connections: AiConnection[];
  apiConfig: LocalApiConfig;
  folders: FolderItem[];
  locale: LocaleCode;
  onUpdateConnection: (id: string, patch: Partial<AiConnection>) => void;
  onUpdateApiConfig: (patch: Partial<LocalApiConfig>) => void;
}

export const ConnectionsSettingsPanel: React.FC<ConnectionsSettingsPanelProps> = ({
  connections,
  apiConfig,
  folders,
  locale,
  onUpdateConnection,
  onUpdateApiConfig,
}) => {
  const isFr = locale === 'fr';
  const [copied, setCopied] = useState<string | null>(null);

  const copy = (value: string, key: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1600);
  };

  const mcpJson = buildMcpConfigJson(apiConfig.port);
  const curlCmd = buildLocalApiCurl(apiConfig.port, apiConfig.token);

  return (
    <div data-testid="connections-panel" className="space-y-6">
      {/* MCP AI Assistants */}
      <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Assistants IA connectés (MCP)' : 'AI Assistants (MCP)'}
            </h2>
            <p className="text-xs text-[#6B675E] dark:text-zinc-400">
              {isFr
                ? 'Choisissez individuellement le niveau de permission pour chaque assistant connecté.'
                : 'Control permissions individually for each connected assistant.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copy(mcpJson, 'mcp')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {copied === 'mcp' ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === 'mcp' ? (isFr ? 'Copié' : 'Copied') : isFr ? 'Copier config MCP' : 'Copy MCP config'}
          </button>
        </div>

        <div className="divide-y divide-[#E4E0D7]/70 rounded-lg border border-[#E4E0D7]/80 dark:divide-[#262930] dark:border-[#262930]">
          {connections.map((conn) => (
            <div key={conn.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
              <label className="flex items-center gap-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={conn.enabled}
                  onChange={(e) => onUpdateConnection(conn.id, { enabled: e.target.checked })}
                  className="accent-[var(--theme-accent)]"
                />
                {conn.name}
              </label>

              <select
                aria-label={`${conn.name} permission`}
                value={conn.permission}
                onChange={(e) =>
                  onUpdateConnection(conn.id, { permission: e.target.value as AiPermissionMode })
                }
                className="rounded-md border border-[#E4E0D7] bg-transparent px-2 py-1 text-xs text-zinc-700 outline-none dark:border-[#262930] dark:text-zinc-300"
              >
                <option value="view-only">{isFr ? 'Lecture seule' : 'View only'}</option>
                <option value="ask">{isFr ? 'Demander chaque fois' : 'Ask every time'}</option>
                <option value="dont-ask">{isFr ? 'Ne pas demander' : "Don't ask"}</option>
              </select>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-medium text-[#6B675E] dark:text-zinc-400">
            {isFr ? 'Outils MCP exposés (19)' : 'Exposed MCP tools (19)'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MCP_TOOLS_CATALOG.map((tool) => (
              <span
                key={tool.name}
                className="rounded border border-[#E4E0D7] bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-300"
              >
                {tool.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Local HTTP API */}
      <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {isFr ? 'API locale (Scripts & Raycast)' : 'Local HTTP API (Scripts & Raycast)'}
              </h2>
              <p className="font-mono text-[11px] text-[#6B675E] dark:text-zinc-400">
                http://127.0.0.1:{apiConfig.port}/api/v1 · {isFr ? 'Compatible Eagle API' : 'Eagle API compatible'}
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={apiConfig.enabled}
              onChange={(e) => onUpdateApiConfig({ enabled: e.target.checked })}
              className="accent-[var(--theme-accent)]"
            />
            {isFr ? 'Activer' : 'Enabled'}
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E4E0D7] bg-zinc-50/70 px-3 py-2 dark:border-[#262930] dark:bg-zinc-900/60">
          <KeyRound className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
            {apiConfig.token}
          </code>
          <button
            type="button"
            onClick={() => copy(apiConfig.token, 'token')}
            className="inline-flex items-center gap-1 rounded border border-[#E4E0D7] bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 dark:border-[#262930] dark:bg-zinc-800 dark:text-zinc-200"
          >
            {copied === 'token' ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3" />}
            {isFr ? 'Copier' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateApiConfig({ token: generateApiToken() })}
            className="inline-flex items-center gap-1 rounded border border-[#E4E0D7] bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 dark:border-[#262930] dark:bg-zinc-800 dark:text-zinc-200"
          >
            <RefreshCw className="h-3 w-3" />
            {isFr ? 'Régénérer' : 'Regenerate'}
          </button>
        </div>

        <div className="relative rounded-lg bg-zinc-950 p-3 font-mono text-[11px] text-zinc-200">
          <pre className="overflow-x-auto">{curlCmd}</pre>
          <button
            type="button"
            onClick={() => copy(curlCmd, 'curl')}
            className="absolute right-2 top-2 rounded bg-white/10 px-2 py-1 text-[10px] hover:bg-white/20"
          >
            {copied === 'curl' ? (isFr ? 'Copié' : 'Copied') : 'Copy'}
          </button>
        </div>
      </section>

      {/* Browser Extension */}
      <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Extension navigateur (Chrome, Edge, Brave, Arc)' : 'Browser Extension (Chrome, Edge, Brave, Arc)'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E0D7]/80 px-3.5 py-2.5 text-xs dark:border-[#262930]">
          <label className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={apiConfig.extensionDragBox}
              onChange={(e) => onUpdateApiConfig({ extensionDragBox: e.target.checked })}
              className="accent-[var(--theme-accent)]"
            />
            {isFr
              ? 'Afficher une zone de dépôt en haut de la page lors du glisser d’une image'
              : 'Show drop box at top of page when dragging an image'}
          </label>
          <select
            aria-label={isFr ? 'Dossier par défaut' : 'Default folder'}
            value={apiConfig.extensionDefaultFolderId ?? ''}
            onChange={(e) =>
              onUpdateApiConfig({ extensionDefaultFolderId: e.target.value || null })
            }
            className="rounded-md border border-[#E4E0D7] bg-transparent px-2 py-1 text-xs outline-none dark:border-[#262930]"
          >
            <option value="">{isFr ? 'Non triés' : 'Unsorted'}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-2 text-xs sm:grid-cols-2">
          {[
            ['Alt+Shift+S', isFr ? 'Collecter toutes les images de la page' : 'Collect page images'],
            ['Alt+Shift+D', isFr ? 'Capturer un bloc' : 'Capture a block'],
            ['Alt+Shift+F', isFr ? 'Capture pleine page' : 'Capture full page'],
            ['Alt+Shift+G', isFr ? 'Enregistrer le site web' : 'Save this website'],
          ].map(([k, d]) => (
            <div
              key={k}
              className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900/60"
            >
              <span className="text-zinc-600 dark:text-zinc-300">{d}</span>
              <kbd className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 font-mono text-[10px] dark:border-zinc-700 dark:bg-zinc-800">
                {k}
              </kbd>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

interface LibraryHistoryAndGroupsCardProps {
  assets: AssetItem[];
  folders: FolderItem[];
  smartFolders: SmartFolderItem[];
  tagGroups: TagGroup[];
  historySnapshots: HistorySnapshot[];
  locale: LocaleCode;
  onSaveSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: HistorySnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onUpdateTagGroups: (groups: TagGroup[]) => void;
}

const GROUP_COLORS = ['#2B5F56', '#2B4257', '#B35D4B', '#7C5C8A', '#8E6D4B'];

export const LibraryHistoryAndGroupsCard: React.FC<LibraryHistoryAndGroupsCardProps> = ({
  assets,
  folders,
  smartFolders,
  tagGroups,
  historySnapshots,
  locale,
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onUpdateTagGroups,
}) => {
  const isFr = locale === 'fr';
  const [snapLabel, setSnapLabel] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupTagsRaw, setGroupTagsRaw] = useState('');

  const handleExportPack = () => {
    const json = exportLibraryPackJson({ assets, folders, smartFolders, tagGroups });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optimal-acuity-pack-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = groupName.trim();
    if (!cleanName) return;
    const tags = groupTagsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const next: TagGroup = {
      id: `tg-${Date.now()}`,
      name: cleanName,
      color: GROUP_COLORS[tagGroups.length % GROUP_COLORS.length],
      tags,
    };
    onUpdateTagGroups([...tagGroups, next]);
    setGroupName('');
    setGroupTagsRaw('');
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Organizing History & Export */}
      <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Historique d’organisation & export' : 'Organizing history & export'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleExportPack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            {isFr ? 'Exporter Pack' : 'Export Pack'}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSnapshot(snapLabel || (isFr ? 'Instantané manuel' : 'Manual snapshot'));
            setSnapLabel('');
          }}
          className="flex gap-2"
        >
          <input
            value={snapLabel}
            onChange={(e) => setSnapLabel(e.target.value)}
            placeholder={isFr ? 'Nom de l’instantané…' : 'Snapshot label…'}
            className="min-w-0 flex-1 rounded-lg border border-[#E4E0D7] bg-transparent px-3 py-1.5 text-xs outline-none focus:border-accent dark:border-[#262930]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            {isFr ? 'Capturer' : 'Snapshot'}
          </button>
        </form>

        <div className="space-y-2">
          {historySnapshots.length === 0 ? (
            <p className="text-xs text-[#6B675E] dark:text-zinc-400">
              {isFr
                ? 'Capturez un état de votre bibliothèque (tags, notes, dossiers, notes ★) pour y revenir plus tard sans toucher aux fichiers ajoutés ensuite.'
                : 'Save a snapshot of names, tags, folders, ratings, and notes so you can roll back anytime.'}
            </p>
          ) : (
            historySnapshots.map((snap) => {
              const diff = diffHistorySnapshot(assets, snap);
              return (
                <div
                  key={snap.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E0D7]/80 px-3 py-2 text-xs dark:border-[#262930]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-zinc-800 dark:text-zinc-100">
                      {snap.label}
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-[#6B675E] dark:text-zinc-400">
                      {new Date(snap.createdAt).toLocaleString()} · {snap.itemCount}{' '}
                      {isFr ? 'items' : 'items'} · {diff} {isFr ? 'modif.' : 'changed'}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onRestoreSnapshot(snap)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D7] px-2 py-1 text-[11px] font-medium text-accent hover:bg-accent/10 dark:border-[#262930]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {isFr ? 'Restaurer' : 'Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label="Delete snapshot"
                      className="p-1 text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Tag Groups */}
      <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Groupes de tags' : 'Tag groups'}
          </h2>
        </div>

        <form onSubmit={handleAddGroup} className="grid gap-2 sm:grid-cols-5">
          <input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder={isFr ? 'Nom du groupe' : 'Group name'}
            className="rounded-lg border border-[#E4E0D7] bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-accent sm:col-span-2 dark:border-[#262930]"
          />
          <input
            value={groupTagsRaw}
            onChange={(e) => setGroupTagsRaw(e.target.value)}
            placeholder="mer, côte, dunes"
            className="rounded-lg border border-[#E4E0D7] bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-accent sm:col-span-2 dark:border-[#262930]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="space-y-2">
          {tagGroups.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E0D7]/80 px-3 py-2 text-xs dark:border-[#262930]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-medium text-zinc-800 dark:text-zinc-100">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: g.color }} />
                  <span>{g.name}</span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    taggroup:{g.name}
                  </span>
                </div>
                <div className="mt-1 truncate text-[11px] text-[#6B675E] dark:text-zinc-400">
                  {g.tags.join(', ') || '—'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateTagGroups(tagGroups.filter((x) => x.id !== g.id))}
                aria-label={`Delete ${g.name}`}
                className="p-1 text-zinc-400 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
