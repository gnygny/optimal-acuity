import React, { useState } from 'react';
import { Check, Lock, RotateCcw, Shield, Sparkles, X } from 'lucide-react';
import type { AiPlan, AssetItem, PluginItem } from '../types';
import { AI_PRESET_PROMPTS } from '../utils/aiPlanner';
import type { Translations } from '../utils/i18n';

interface AiPanelProps {
  assets: AssetItem[];
  plans: AiPlan[];
  t: Translations;
  onCreatePlan: (prompt: string) => void;
  onApprovePlan: (planId: string) => void;
  onRejectPlan: (planId: string) => void;
  onUndoPlan: (planId: string) => void;
  embedded?: boolean;
}

export const AiAssistantPanel: React.FC<AiPanelProps> = ({
  assets,
  plans,
  t,
  onCreatePlan,
  onApprovePlan,
  onRejectPlan,
  onUndoPlan,
  embedded = false,
}) => {
  const [prompt, setPrompt] = useState(AI_PRESET_PROMPTS[0].prompt);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    onCreatePlan(prompt);
    setPrompt('');
  };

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

      {/* Plans queue */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Plans en attente et historique ({plans.length})
        </h2>

        {plans.length === 0 ? (
          <div className="app-card-bg rounded-lg border border-[#E4E0D7]/90 px-6 py-10 text-center text-sm text-zinc-500 dark:border-[#262930]/90 dark:text-zinc-400">
            Aucun plan préparé. Choisissez une action ci-dessus pour inspecter l’impact avant validation.
          </div>
        ) : (
          <div className="app-card-bg divide-y divide-zinc-200/80 rounded-lg border border-[#E4E0D7]/90 dark:divide-zinc-800/80 dark:border-[#262930]/90">
            {plans.map((plan) => {
              const targetNames = plan.targetIds
                .map((id) => assets.find((a) => a.id === id)?.name)
                .filter(Boolean)
                .slice(0, 4);

              return (
                <div key={plan.id} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {plan.summary}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Demande : {plan.prompt} · {plan.targetIds.length} élément(s) ·{' '}
                        {plan.status === 'pending' && 'En attente de votre accord'}
                        {plan.status === 'approved' && 'Appliqué'}
                        {plan.status === 'rejected' && 'Refusé'}
                        {plan.status === 'undone' && 'Annulé, état restauré'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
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
                            onClick={() => onApprovePlan(plan.id)}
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
                  {targetNames.length > 0 && (
                    <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                      Cibles : {targetNames.join(' · ')}
                      {plan.targetIds.length > 4 ? ` · +${plan.targetIds.length - 4}` : ''}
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
    "sooty_search(query, color_hex?, min_coverage?)",   // read-only
    "sooty_get_asset(id)",                             // read-only
    "sooty_prepare_plan(action, target_ids, reason)",  // requires human approve
    "sooty_undo_plan(plan_id)"                         // single-step rollback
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

      <div className="app-card-bg divide-y divide-zinc-200/80 rounded-lg border border-[#E4E0D7]/90 dark:divide-zinc-800/80 dark:border-[#262930]/90">
        {plugins.map((pl) => (
          <div
            key={pl.id}
            className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">{pl.name}</span>
                <span className="font-mono text-xs text-zinc-400">{pl.version}</span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">{pl.description}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3" />
                  Système de fichiers : {pl.permissions.filesystem === 'assigned-only' ? 'fichiers confiés uniquement' : 'aucun'}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" />
                  Réseau : {pl.permissions.networkAllowed ? pl.permissions.networkHost : 'bloqué'}
                </span>
                <span>·</span>
                <span className="tabular-nums">Mémoire : {pl.permissions.memoryCapMb} Mo max</span>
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
        ))}
      </div>
    </div>
  );
};
