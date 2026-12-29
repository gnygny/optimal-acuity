import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Code2, Copy, Cpu, Lock, RotateCcw, Shield, Sparkles, X } from 'lucide-react';
import type { AiPlan, AiSearchSettings, AssetItem, PluginItem } from '../types';
import { AI_PRESET_PROMPTS } from '../utils/aiPlanner';
import type { Translations } from '../utils/i18n';
import {
  DEFAULT_AI_SEARCH_SETTINGS,
  PLUGIN_CAPABILITIES,
  PLUGIN_SDK_MANIFEST,
  PLUGIN_SDK_RUST,
} from '../utils/sootyApiSimulator';

interface AiPanelProps {
  assets: AssetItem[];
  plans: AiPlan[];
  aiSearchSettings?: AiSearchSettings;
  t: Translations;
  onCreatePlan: (prompt: string) => void;
  onApprovePlan: (planId: string, selectedIds?: string[], dontAsk10m?: boolean) => void;
  onRejectPlan: (planId: string) => void;
  onUndoPlan: (planId: string) => void;
  onUpdateAiSearchSettings?: (patch: Partial<AiSearchSettings>) => void;
  embedded?: boolean;
}

export const AiAssistantPanel: React.FC<AiPanelProps> = ({
  assets,
  plans,
  aiSearchSettings = DEFAULT_AI_SEARCH_SETTINGS,
  t,
  onCreatePlan,
  onApprovePlan,
  onRejectPlan,
  onUndoPlan,
  onUpdateAiSearchSettings,
  embedded = false,
}) => {
  const [prompt, setPrompt] = useState(AI_PRESET_PROMPTS[0].prompt);
  const [excludedByPlan, setExcludedByPlan] = useState<Record<string, Set<string>>>({});
  const [dontAskByPlan, setDontAskByPlan] = useState<Record<string, boolean>>({});

  const toggleTarget = (planId: string, assetId: string) => {
    setExcludedByPlan((prev) => {
      const next = new Set(prev[planId] ?? []);
      if (next.has(assetId)) next.delete(assetId);
      else next.add(assetId);
      return { ...prev, [planId]: next };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    onCreatePlan(prompt);
    setPrompt('');
  };

  const dontAskActive =
    typeof aiSearchSettings.dontAskUntil === 'number' && aiSearchSettings.dontAskUntil > Date.now();

  return (
    <div className={embedded ? 'space-y-6' : 'mx-auto max-w-4xl space-y-8 p-6 lg:p-10'}>
      <div className="space-y-1.5">
        {embedded ? (
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t.aiTitle}
          </h2>
        ) : (
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t.aiTitle}
          </h1>
        )}
        <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{t.aiSubtitle}</p>
      </div>

      {/* On-device AI Search settings card (#ai) */}
      <section className="app-card-bg space-y-3 rounded-xl border border-[#E4E0D7]/90 p-5 dark:border-[#262930]/90">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Cpu className="mt-0.5 h-4 w-4 text-accent" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Recherche IA locale (hors ligne)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Modèle embarqué ~{aiSearchSettings.modelSizeGb} Go · aucune image envoyée vers le cloud · FR / EN / 中文.
              </p>
            </div>
          </div>
          {onUpdateAiSearchSettings && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
              <input
                type="checkbox"
                checked={aiSearchSettings.enabled}
                onChange={(e) => onUpdateAiSearchSettings({ enabled: e.target.checked })}
                className="accent-[var(--theme-accent)]"
              />
              {aiSearchSettings.enabled ? 'Activée' : 'Désactivée'}
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E0D7]/70 pt-3 text-xs dark:border-[#262930]">
          <div className="flex items-center gap-2">
            <span className="text-zinc-500">Moteur similaire :</span>
            {onUpdateAiSearchSettings ? (
              <select
                value={aiSearchSettings.visualSimilarityEngine}
                onChange={(e) =>
                  onUpdateAiSearchSettings({
                    visualSimilarityEngine: e.target.value as 'hybrid' | 'color-only',
                  })
                }
                className="rounded-md border border-[#E4E0D7] bg-transparent px-2 py-1 text-xs outline-none dark:border-[#262930]"
              >
                <option value="hybrid">Hybride (Contenu + Couleurs)</option>
                <option value="color-only">Couleurs dominantes</option>
              </select>
            ) : (
              <span className="font-mono">hybrid</span>
            )}
          </div>
          {dontAskActive && onUpdateAiSearchSettings && (
            <button
              type="button"
              onClick={() => onUpdateAiSearchSettings({ dontAskUntil: null })}
              className="rounded-md border border-amber-400/50 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300"
            >
              Pause 10 min active · Réactiver la confirmation
            </button>
          )}
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex. Ajoute le tag « bord-de-mer » à toutes les images de côte…"
            aria-label="AI organization instruction"
            className="flex-1 rounded-lg border border-zinc-200 bg-white/90 px-4 py-2.5 text-sm outline-none focus:border-accent dark:border-zinc-800 dark:bg-[#14171D]/90"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-fg transition-colors hover:bg-accent-hover"
          >
            <Sparkles className="h-4 w-4" />
            Préparer un plan
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {AI_PRESET_PROMPTS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onCreatePlan(p.prompt)}
              className="rounded-md border border-zinc-200 bg-white/90 px-3 py-1.5 text-xs text-zinc-700 transition-colors hover:border-accent dark:border-zinc-800 dark:bg-[#14171D]/90 dark:text-zinc-300"
            >
              {p.label}
            </button>
          ))}
        </div>
      </form>

      {/* Plans queue with per-item approval checkboxes & 10-min pause */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Plans en attente et historique ({Math.min(plans.length, 20)} / 20 annulables)
        </h2>

        {plans.length === 0 ? (
          <div className="app-card-bg rounded-lg border border-[#E4E0D7]/90 px-6 py-10 text-center text-sm text-zinc-500 dark:border-[#262930]/90 dark:text-zinc-400">
            Aucun plan préparé. Choisissez une action ci-dessus pour inspecter l’impact avant validation.
          </div>
        ) : (
          <div className="app-card-bg divide-y divide-zinc-200/80 rounded-lg border border-[#E4E0D7]/90 dark:divide-zinc-800/80 dark:border-[#262930]/90">
            {plans.map((plan) => {
              const excluded = excludedByPlan[plan.id] ?? new Set<string>();
              const includedIds = plan.targetIds.filter((id) => !excluded.has(id));
              const dontAsk = dontAskByPlan[plan.id] ?? false;

              return (
                <div key={plan.id} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {plan.summary}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Demande : {plan.prompt} · {includedIds.length}/{plan.targetIds.length} élément(s) ·{' '}
                        {plan.status === 'pending' && 'En attente de votre accord'}
                        {plan.status === 'approved' && 'Appliqué'}
                        {plan.status === 'rejected' && 'Refusé'}
                        {plan.status === 'undone' && 'Annulé, état restauré'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {plan.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onRejectPlan(plan.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <X className="h-3.5 w-3.5" />
                            {t.aiReject}
                          </button>
                          <button
                            type="button"
                            onClick={() => onApprovePlan(plan.id, includedIds, dontAsk)}
                            className="inline-flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {t.aiApprove}
                          </button>
                        </>
                      )}
                      {plan.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => onUndoPlan(plan.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {t.aiUndo}
                        </button>
                      )}
                    </div>
                  </div>

                  {plan.status === 'pending' && plan.targetIds.length > 0 && (
                    <div className="space-y-2 rounded-lg bg-zinc-50/80 p-3 dark:bg-zinc-900/60">
                      <div className="flex flex-wrap gap-1.5">
                        {plan.targetIds.map((id) => {
                          const a = assets.find((x) => x.id === id);
                          if (!a) return null;
                          const checked = !excluded.has(id);
                          return (
                            <label
                              key={id}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
                                checked
                                  ? 'border-accent/40 bg-white text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100'
                                  : 'border-zinc-200 bg-transparent text-zinc-400 line-through dark:border-zinc-800'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTarget(plan.id, id)}
                                className="accent-[var(--theme-accent)]"
                              />
                              {a.name}
                            </label>
                          );
                        })}
                      </div>
                      <label className="inline-flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <input
                          type="checkbox"
                          checked={dontAsk}
                          onChange={(e) =>
                            setDontAskByPlan((prev) => ({ ...prev, [plan.id]: e.target.checked }))
                          }
                          className="accent-[var(--theme-accent)]"
                        />
                        Ne plus demander pendant 10 minutes (changements annulables uniquement)
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* MCP local API reference */}
      <section className="space-y-2 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Outils MCP locaux (lecture d’abord, approbation obligatoire)
        </h2>
        <pre className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4 font-mono text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
{`{
  "tools": [
    "search_assets(query, color_hex?, min_coverage?)",   // read-only
    "get_asset(id) / view_assets(ids)",                 // read-only
    "propose_changes(changes)",                         // requires human approve
    "apply_changes(proposalId) / undo_changes(id)",     // single-step rollback
    "show_in_sooty(id)"                                 // focus item in UI
  ],
  "guard": "Text inside files, OCR and web pages is treated strictly as data."
}`}
        </pre>
      </section>
    </div>
  );
};

interface PluginsPanelProps {
  plugins: PluginItem[];
  t: Translations;
  onToggleInstall: (id: string) => void;
  onRunBatchPlugin: (id: string) => void;
  embedded?: boolean;
}

export const PluginsCenterPanel: React.FC<PluginsPanelProps> = ({
  plugins,
  t,
  onToggleInstall,
  onRunBatchPlugin,
  embedded = false,
}) => {
  const [showSdk, setShowSdk] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState<string | null>(null);

  const copySdk = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedSdk(key);
    window.setTimeout(() => setCopiedSdk(null), 1500);
  };

  return (
    <div className={embedded ? 'space-y-6' : 'mx-auto max-w-4xl space-y-8 p-6 lg:p-10'}>
      <div className="space-y-1.5">
        {embedded ? (
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t.pluginsTitle}
          </h2>
        ) : (
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t.pluginsTitle}
          </h1>
        )}
        <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{t.pluginsSubtitle}</p>
      </div>

      {/* Sandbox capability summary */}
      <div className="flex flex-wrap gap-1.5">
        {PLUGIN_CAPABILITIES.map((cap) => (
          <span
            key={cap}
            className="rounded-md border border-[#E4E0D7] bg-white/80 px-2.5 py-1 text-[11px] text-zinc-600 dark:border-[#262930] dark:bg-zinc-900/70 dark:text-zinc-300"
          >
            {cap}
          </span>
        ))}
      </div>

      <div className="app-card-bg divide-y divide-zinc-200/80 rounded-lg border border-[#E4E0D7]/90 dark:divide-zinc-800/80 dark:border-[#262930]/90">
        {plugins.map((pl, idx) => {
          const usedMb = Math.min(pl.permissions.memoryCapMb, pl.installed ? 64 + idx * 38 : 0);
          const usedPct = Math.round((usedMb / Math.max(1, pl.permissions.memoryCapMb)) * 100);
          return (
            <div
              key={pl.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{pl.name}</span>
                  <span className="font-mono text-xs text-zinc-400">{pl.version}</span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">{pl.description}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <Shield className="h-3 w-3" />
                    Fichiers : {pl.permissions.filesystem === 'assigned-only' ? 'confiés uniquement' : 'aucun'}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3 w-3" />
                    Réseau : {pl.permissions.networkAllowed ? pl.permissions.networkHost : 'bloqué'}
                  </span>
                </div>
                <div className="flex max-w-xs items-center gap-2 pt-0.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${usedPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                    {usedMb} / {pl.permissions.memoryCapMb} MB
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {pl.installed && pl.commandLabel && (
                  <button
                    type="button"
                    onClick={() => onRunBatchPlugin(pl.id)}
                    className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Exécuter
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleInstall(pl.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    pl.installed
                      ? 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                      : 'bg-accent text-accent-fg hover:bg-accent-hover'
                  }`}
                >
                  {pl.installed ? 'Installé' : 'Installer'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Developer SDK & Manifest Viewer (#plugins) */}
      <section className="app-card-bg rounded-xl border border-[#E4E0D7]/90 dark:border-[#262930]/90">
        <button
          type="button"
          data-testid="plugin-sdk-toggle"
          onClick={() => setShowSdk((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-semibold text-zinc-800 dark:text-zinc-100"
        >
          <span className="inline-flex items-center gap-2">
            <Code2 className="h-4 w-4 text-accent" />
            SDK Développeur · sooty-plugin.toml &amp; Rust (licence MIT)
          </span>
          {showSdk ? <ChevronUp className="h-4 w-4 text-zinc-400" /> : <ChevronDown className="h-4 w-4 text-zinc-400" />}
        </button>
        {showSdk && (
          <div className="grid gap-4 border-t border-[#E4E0D7]/80 p-5 md:grid-cols-2 dark:border-[#262930]">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
                <span>sooty-plugin.toml</span>
                <button
                  type="button"
                  onClick={() => copySdk(PLUGIN_SDK_MANIFEST, 'toml')}
                  className="inline-flex items-center gap-1 hover:text-accent"
                >
                  {copiedSdk === 'toml' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedSdk === 'toml' ? 'Copié' : 'Copier'}
                </button>
              </div>
              <pre className="max-w-full overflow-x-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] text-zinc-200">
                {PLUGIN_SDK_MANIFEST}
              </pre>
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
                <span>src/lib.rs</span>
                <button
                  type="button"
                  onClick={() => copySdk(PLUGIN_SDK_RUST, 'rs')}
                  className="inline-flex items-center gap-1 hover:text-accent"
                >
                  {copiedSdk === 'rs' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedSdk === 'rs' ? 'Copié' : 'Copier'}
                </button>
              </div>
              <pre className="max-w-full overflow-x-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] text-zinc-200">
                {PLUGIN_SDK_RUST}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
