import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Download,
  Globe,
  History,
  KeyRound,
  Play,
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
  ExtensionShortcutMap,
  FolderItem,
  HistorySnapshot,
  LocalApiConfig,
  LocaleCode,
  PluginItem,
  SmartFolderItem,
  TagGroup,
} from '../types';
import {
  MCP_TOOLS_CATALOG,
  buildClaudeCodeCommand,
  buildLocalApiCurl,
  buildMcpConfigJson,
  buildOtherAssistantPrompt,
  buildPowerShellApiCurl,
  diffHistorySnapshot,
  exportLibraryPackJson,
  generateApiToken,
} from '../utils/sootyFeatures';
import {
  API_ENDPOINTS_CATALOG,
  DEFAULT_EXTENSION_SHORTCUTS,
  buildApiEndpointCurl,
  simulateLocalApiRequest,
} from '../utils/sootyApiSimulator';

interface ConnectionsSettingsPanelProps {
  connections: AiConnection[];
  apiConfig: LocalApiConfig;
  folders: FolderItem[];
  assets?: AssetItem[];
  smartFolders?: SmartFolderItem[];
  tagGroups?: TagGroup[];
  plugins?: PluginItem[];
  locale: LocaleCode;
  onUpdateConnection: (id: string, patch: Partial<AiConnection>) => void;
  onUpdateApiConfig: (patch: Partial<LocalApiConfig>) => void;
  onOpenPluginsTab?: () => void;
}

export const ConnectionsSettingsPanel: React.FC<ConnectionsSettingsPanelProps> = ({
  connections,
  apiConfig,
  folders,
  assets = [],
  smartFolders = [],
  tagGroups = [],
  plugins = [],
  locale,
  onUpdateConnection,
  onUpdateApiConfig,
  onOpenPluginsTab,
}) => {
  const isFr = locale === 'fr';
  const [copied, setCopied] = useState<string | null>(null);
  const [shellMode, setShellMode] = useState<'bash' | 'powershell'>('bash');
  const [showOfflineGuide, setShowOfflineGuide] = useState(false);
  const [selectedEndpointId, setSelectedEndpointId] = useState('search');
  const [simParam, setSimParam] = useState('rating:>=4');
  const [simResponse, setSimResponse] = useState<string | null>(null);

  const shortcuts: ExtensionShortcutMap = {
    ...DEFAULT_EXTENSION_SHORTCUTS,
    ...(apiConfig.extensionShortcuts ?? {}),
  };

  const copy = (value: string, key: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1600);
  };

  const mcpJson = buildMcpConfigJson(apiConfig.port);
  const curlCmd =
    shellMode === 'powershell'
      ? buildPowerShellApiCurl(apiConfig.port, apiConfig.token)
      : buildLocalApiCurl(apiConfig.port, apiConfig.token);

  const activeEndpoint =
    API_ENDPOINTS_CATALOG.find((e) => e.id === selectedEndpointId) ?? API_ENDPOINTS_CATALOG[0];

  const handleRunSim = () => {
    const res = simulateLocalApiRequest(activeEndpoint.id, simParam, {
      assets,
      folders,
      smartFolders,
      tagGroups,
      plugins,
      port: apiConfig.port,
    });
    setSimResponse(JSON.stringify({ status: res.status, ...res.body }, null, 2));
  };

  const handleDownloadExtensionManifest = () => {
    const manifest = {
      manifest_version: 3,
      name: 'optimal acuity Saver',
      version: '1.13.0',
      description: 'Local-first clipper connected strictly to 127.0.0.1.',
      permissions: ['contextMenus', 'activeTab', 'storage'],
      host_permissions: [`http://127.0.0.1:${apiConfig.port}/*`],
      commands: {
        'collect-page': { suggested_key: { default: shortcuts.collectPage }, description: 'Collect page images' },
        'capture-block': { suggested_key: { default: shortcuts.captureBlock }, description: 'Capture block' },
        'capture-full': { suggested_key: { default: shortcuts.captureFullPage }, description: 'Capture full page' },
        'save-website': { suggested_key: { default: shortcuts.saveWebsite }, description: 'Save website' },
      },
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'optimal-acuity-extension-manifest.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div data-testid="connections-panel" className="min-w-0 max-w-full space-y-6">
      {/* MCP AI Assistants */}
      <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {isFr ? 'Assistants IA connectés (MCP)' : 'AI Assistants (MCP)'}
              </h2>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                  apiConfig.enabled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                {apiConfig.enabled ? (isFr ? 'Actif' : 'Running') : isFr ? 'Arrêté' : 'Stopped'}
              </span>
            </div>
            <p className="text-xs text-[#6B675E] dark:text-zinc-400">
              {isFr
                ? 'Choisissez individuellement le niveau de permission et copiez la commande adaptée à chaque assistant.'
                : 'Configure permissions per assistant and use the one-click setup action for each client.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copy(mcpJson, 'mcp')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {copied === 'mcp' ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === 'mcp' ? (isFr ? 'Copié' : 'Copied') : isFr ? 'Copier config MCP' : 'Copy Config'}
          </button>
        </div>

        <div className="divide-y divide-[#E4E0D7]/70 rounded-lg border border-[#E4E0D7]/80 dark:divide-[#262930] dark:border-[#262930]">
          {connections.map((conn) => (
            <div key={conn.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={conn.enabled}
                  onChange={(e) => onUpdateConnection(conn.id, { enabled: e.target.checked })}
                  className="accent-[var(--theme-accent)]"
                />
                <span>{conn.name}</span>
                {conn.enabled && (
                  <span className="font-mono text-[10px] text-accent">
                    {isFr ? 'Ajouté' : 'Added'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {conn.kind === 'claude-code' && (
                  <button
                    type="button"
                    onClick={() => copy(buildClaudeCodeCommand(apiConfig.port), 'cc')}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D7] bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    {copied === 'cc' ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3" />}
                    {copied === 'cc' ? (isFr ? 'Copié' : 'Copied') : isFr ? 'Copier commande' : 'Copy Command'}
                  </button>
                )}
                {conn.kind === 'other' && (
                  <button
                    type="button"
                    onClick={() => copy(buildOtherAssistantPrompt(apiConfig.port), 'other')}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D7] bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    {copied === 'other' ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3" />}
                    {copied === 'other' ? (isFr ? 'Copié' : 'Copied') : isFr ? 'Copier prompt' : 'Copy Prompt'}
                  </button>
                )}
                <select
                  aria-label={`${conn.name} permission`}
                  value={conn.permission}
                  onChange={(e) =>
                    onUpdateConnection(conn.id, { permission: e.target.value as AiPermissionMode })
                  }
                  className="rounded-md border border-[#E4E0D7] bg-transparent px-2 py-1 text-xs text-zinc-700 outline-none dark:border-[#262930] dark:text-zinc-300"
                >
                  <option value="view-only">{isFr ? 'Lecture seule' : 'View only'}</option>
                  <option value="ask">{isFr ? 'Demander chaque fois' : 'Ask'}</option>
                  <option value="dont-ask">{isFr ? 'Ne pas demander' : "Don't ask"}</option>
                </select>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-medium text-[#6B675E] dark:text-zinc-400">
            {isFr ? `Outils MCP exposés (${MCP_TOOLS_CATALOG.length})` : `Exposed MCP tools (${MCP_TOOLS_CATALOG.length})`}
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

      {/* Local HTTP API + Interactive Explorer */}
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

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B675E] dark:text-zinc-400">
          <span className="font-mono">
            {shellMode === 'bash'
              ? '~/Library/Application Support/SOOTY/api.json'
              : '%APPDATA%\\SOOTY\\api.json'}
          </span>
          <div className="inline-flex rounded-md border border-[#E4E0D7] p-0.5 dark:border-[#262930]">
            {(['bash', 'powershell'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setShellMode(m)}
                className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                  shellMode === m ? 'bg-accent text-accent-fg' : 'text-zinc-500'
                }`}
              >
                {m === 'bash' ? 'macOS / Linux' : 'PowerShell'}
              </button>
            ))}
          </div>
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

        {/* Interactive Endpoint Explorer */}
        <div className="space-y-3 rounded-lg border border-[#E4E0D7]/80 p-3.5 dark:border-[#262930]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr
                ? `Explorateur d’endpoints (${API_ENDPOINTS_CATALOG.length})`
                : `Endpoint explorer (${API_ENDPOINTS_CATALOG.length})`}
            </h3>
            <span className="text-[10px] text-zinc-500">
              {isFr ? 'Simulation en direct sur votre bibliothèque' : 'Live local test on current library'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="API endpoint"
              value={selectedEndpointId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedEndpointId(id);
                const spec = API_ENDPOINTS_CATALOG.find((x) => x.id === id);
                setSimParam(spec?.sampleQuery ?? '');
                setSimResponse(null);
              }}
              className="min-w-[210px] flex-1 rounded-md border border-[#E4E0D7] bg-transparent px-2.5 py-1.5 font-mono text-xs outline-none dark:border-[#262930]"
            >
              {API_ENDPOINTS_CATALOG.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.method} {ep.path}
                </option>
              ))}
            </select>

            {(activeEndpoint.id === 'search' || activeEndpoint.id === 'duplicates') && (
              <input
                value={simParam}
                onChange={(e) => setSimParam(e.target.value)}
                placeholder={activeEndpoint.id === 'duplicates' ? 'level=same|close|loose' : 'rating:>=4'}
                className="w-44 rounded-md border border-[#E4E0D7] bg-transparent px-2.5 py-1.5 font-mono text-xs outline-none focus:border-accent dark:border-[#262930]"
              />
            )}

            <button
              type="button"
              onClick={() =>
                copy(buildApiEndpointCurl(activeEndpoint, apiConfig.port, apiConfig.token, simParam), 'ep-curl')
              }
              className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D7] px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:border-[#262930] dark:text-zinc-200"
            >
              {copied === 'ep-curl' ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3" />}
              cURL
            </button>

            {activeEndpoint.canSimulate && (
              <button
                type="button"
                data-testid="api-sim-run-btn"
                onClick={handleRunSim}
                className="inline-flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
              >
                <Play className="h-3 w-3" />
                {isFr ? 'Tester' : 'Run'}
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#6B675E] dark:text-zinc-400">
            {isFr ? activeEndpoint.summaryFr : activeEndpoint.summaryEn}
          </p>

          {simResponse && (
            <pre
              data-testid="api-sim-output"
              className="max-h-48 overflow-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] text-emerald-300"
            >
              {simResponse}
            </pre>
          )}
        </div>
      </section>

      {/* Browser Extension + Offline Install */}
      <section className="app-card-bg space-y-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {isFr ? 'Extension navigateur (Chrome, Edge, Brave, Arc)' : 'Browser Extension (Chrome, Edge, Brave, Arc)'}
              </h2>
              <p className="text-[11px] text-[#6B675E] dark:text-zinc-400">
                {isFr
                  ? 'Communique uniquement avec 127.0.0.1 — aucun serveur externe.'
                  : 'Talks strictly to 127.0.0.1 on this machine — never external servers.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onUpdateApiConfig({ extensionConnected: !(apiConfig.extensionConnected ?? true) })}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
              (apiConfig.extensionConnected ?? true)
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300'
            }`}
          >
            {(apiConfig.extensionConnected ?? true)
              ? isFr ? 'Connectée' : 'Connected'
              : isFr ? 'Autoriser la connexion' : 'Allow connection'}
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-lg border border-[#E4E0D7]/80 px-3 py-2 text-xs text-zinc-700 dark:border-[#262930] dark:text-zinc-300">
            <input
              type="checkbox"
              checked={apiConfig.extensionDragBox}
              onChange={(e) => onUpdateApiConfig({ extensionDragBox: e.target.checked })}
              className="accent-[var(--theme-accent)]"
            />
            {isFr ? 'Zone de dépôt au glisser d’image' : 'Top drop box on image drag'}
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-[#E4E0D7]/80 px-3 py-2 text-xs text-zinc-700 dark:border-[#262930] dark:text-zinc-300">
            <input
              type="checkbox"
              checked={apiConfig.extensionAltFolderPicker ?? true}
              onChange={(e) => onUpdateApiConfig({ extensionAltFolderPicker: e.target.checked })}
              className="accent-[var(--theme-accent)]"
            />
            {isFr ? 'Maintenir Alt/⌥ pour choisir un dossier' : 'Hold Alt/⌥ to pick folder'}
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-[#E4E0D7]/80 px-3 py-2 text-xs text-zinc-700 dark:border-[#262930] dark:text-zinc-300 sm:col-span-2">
            <input
              type="checkbox"
              checked={apiConfig.extensionSocialButtons ?? true}
              onChange={(e) => onUpdateApiConfig({ extensionSocialButtons: e.target.checked })}
              className="accent-[var(--theme-accent)]"
            />
            <span className="flex-1">
              {isFr
                ? 'Bouton de capture sur X, Xiaohongshu & Bilibili (Web Downloader)'
                : 'Capture button on X, Xiaohongshu & Bilibili (Web Downloader)'}
            </span>
            {onOpenPluginsTab && (
              <button
                type="button"
                onClick={onOpenPluginsTab}
                className="text-[11px] font-medium text-accent hover:underline"
              >
                {isFr ? 'Ouvrir Plug-ins' : 'Open Plugins'}
              </button>
            )}
          </label>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="text-[11px] font-medium text-zinc-500">
              {isFr ? 'Dossier par défaut (« Enregistrer dans »)' : 'Default folder (“Save to”)'}
            </span>
            <select
              aria-label={isFr ? 'Dossier par défaut' : 'Default folder'}
              value={apiConfig.extensionDefaultFolderId ?? ''}
              onChange={(e) => onUpdateApiConfig({ extensionDefaultFolderId: e.target.value || null })}
              className="w-full rounded-md border border-[#E4E0D7] bg-transparent px-2.5 py-1.5 text-xs outline-none dark:border-[#262930]"
            >
              <option value="">{isFr ? 'Non triés' : 'Unsorted'}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-[11px] font-medium text-zinc-500">
              {isFr ? 'Tags par défaut' : 'Default tags'}
            </span>
            <input
              value={apiConfig.extensionDefaultTags ?? 'web, reference'}
              onChange={(e) => onUpdateApiConfig({ extensionDefaultTags: e.target.value })}
              placeholder="web, reference"
              className="w-full rounded-md border border-[#E4E0D7] bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-accent dark:border-[#262930]"
            />
          </label>
        </div>

        <div className="grid gap-2 text-xs sm:grid-cols-2">
          {(
            [
              ['collectPage', isFr ? 'Collecter les images de la page' : 'Collect page images'],
              ['captureBlock', isFr ? 'Capturer un bloc' : 'Capture a block'],
              ['captureFullPage', isFr ? 'Capture pleine page' : 'Capture full page'],
              ['saveWebsite', isFr ? 'Enregistrer le site web' : 'Save this website'],
            ] as [keyof ExtensionShortcutMap, string][]
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900/60"
            >
              <span className="text-zinc-600 dark:text-zinc-300">{label}</span>
              <input
                value={shortcuts[key]}
                onChange={(e) =>
                  onUpdateApiConfig({
                    extensionShortcuts: { ...shortcuts, [key]: e.target.value },
                  })
                }
                aria-label={`${label} shortcut`}
                className="w-28 rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-center font-mono text-[10px] outline-none focus:border-accent dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
          ))}
        </div>

        {/* Offline install guide (/help/extension-offline/) */}
        <div className="rounded-lg border border-[#E4E0D7]/80 dark:border-[#262930]">
          <button
            type="button"
            data-testid="offline-extension-toggle"
            onClick={() => setShowOfflineGuide((v) => !v)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200"
          >
            <span>
              {isFr
                ? 'Impossible d’ouvrir le Chrome Web Store ? Installer hors ligne'
                : "Can't open the Chrome Web Store? Install offline"}
            </span>
            {showOfflineGuide ? <ChevronUp className="h-4 w-4 text-zinc-400" /> : <ChevronDown className="h-4 w-4 text-zinc-400" />}
          </button>
          {showOfflineGuide && (
            <div className="space-y-3 border-t border-[#E4E0D7]/70 px-3.5 py-3 text-xs text-zinc-600 dark:border-[#262930] dark:text-zinc-300">
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>
                  {isFr
                    ? 'Téléchargez le paquet hors ligne (sans le décompresser).'
                    : 'Download the offline package zip (do not unzip it).'}
                </li>
                <li>
                  {isFr ? 'Ouvrez ' : 'Open '}
                  <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[10px] dark:bg-zinc-800">chrome://extensions</code>
                  {isFr ? ' ou ' : ' or '}
                  <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[10px] dark:bg-zinc-800">edge://extensions</code>
                  {isFr ? ' et activez le mode Développeur.' : ' and turn on Developer mode.'}
                </li>
                <li>
                  {isFr
                    ? 'Glissez l’archive dans la page des extensions, puis cliquez sur « Autoriser » dans l’application.'
                    : 'Drag the zip onto the extensions page, then click Allow when prompted.'}
                </li>
                <li>
                  {isFr
                    ? 'Gardez le mode Développeur actif (Safari : glissez le dossier décompressé sans le déplacer).'
                    : 'Leave Developer mode on (Safari auto-unzips: drag the folder without moving it later).'}
                </li>
              </ol>
              <button
                type="button"
                onClick={handleDownloadExtensionManifest}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E0D7] bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                {isFr ? 'Télécharger manifest.json (MV3)' : 'Download MV3 manifest.json'}
              </button>
            </div>
          )}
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

  const copyCount = assets.filter((a) => !a.trashed && (a.storageMode ?? 'copy') === 'copy').length;
  const linkedCount = assets.filter((a) => !a.trashed && a.storageMode === 'linked').length;
  const missingCount = assets.filter((a) => !a.trashed && a.storageMode === 'missing').length;

  return (
    <div className="space-y-5">
      {/* Cloud Drives & NAS Multi-device sync (#keep) */}
      <section className="app-card-bg flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex items-start gap-3">
          <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Stockage local, Cloud & NAS multi-postes' : 'Local storage, Cloud Drive & NAS sync'}
            </h2>
            <p className="text-xs text-[#6B675E] dark:text-zinc-400">
              {isFr
                ? 'Vos fichiers restent sur votre disque dans un dossier lisible sans verrou propriétaire, synchronisable sur plusieurs ordinateurs.'
                : 'Files stay on disk in plain folders with no lock-in, ready to share across computers via Cloud Drive or NAS.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300">
          <span>{copyCount} {isFr ? 'copies' : 'copy'}</span>
          <span>·</span>
          <span>{linkedCount} {isFr ? 'liés' : 'linked'}</span>
          {missingCount > 0 && (
            <>
              <span>·</span>
              <span className="text-amber-600 dark:text-amber-400">{missingCount} {isFr ? 'manquants' : 'missing'}</span>
            </>
          )}
        </div>
      </section>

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
    </div>
  );
};
