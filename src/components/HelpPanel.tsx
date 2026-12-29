import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Compass,
  FileType2,
  Keyboard,
  Layers,
  LayoutGrid,
  Lightbulb,
  Palette,
  Play,
  Plug,
  Puzzle,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { ActiveNavSection, LocaleCode, SettingsTab } from '../types';
import {
  HELP_GROUPS,
  HELP_QUICK_START,
  HELP_SECTIONS,
  filterHelpSections,
  getHelpSectionMatchesCount,
  type HelpAction,
  type HelpCategoryId,
  type HelpSection,
} from '../utils/helpGuide';

interface HelpPanelProps {
  locale: LocaleCode;
  onOpenNav: (section: ActiveNavSection) => void;
  onOpenSettingsTab: (tab: SettingsTab) => void;
  onRunSearch: (query: string) => void;
  onOpenQuickWall: () => void;
  onOpenSaveUrl: () => void;
  onOpenShortcuts: () => void;
}

const SECTION_ICONS: Record<HelpCategoryId, React.ComponentType<{ className?: string }>> = {
  'getting-started': Compass,
  importing: Upload,
  formats: FileType2,
  browsing: LayoutGrid,
  search: Search,
  canvas: Layers,
  inspector: SlidersHorizontal,
  statistics: BarChart3,
  'ai-mcp': Sparkles,
  'local-api': Plug,
  plugins: Puzzle,
  'themes-sync': Palette,
  'vault-native': Shield,
  shortcuts: Keyboard,
};

function renderWithCode(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={index}
          className="rounded bg-zinc-200/75 px-1.5 py-0.5 font-mono text-[11px] break-words text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

export const HelpPanel: React.FC<HelpPanelProps> = ({
  locale,
  onOpenNav,
  onOpenSettingsTab,
  onRunSearch,
  onOpenQuickWall,
  onOpenSaveUrl,
  onOpenShortcuts,
}) => {
  const isFr = locale === 'fr';
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<HelpCategoryId | 'all'>('all');

  const filteredSections = useMemo(
    () => filterHelpSections(HELP_SECTIONS, query, activeCategory, isFr),
    [query, activeCategory, isFr]
  );

  const totalMatches = useMemo(
    () => getHelpSectionMatchesCount(HELP_SECTIONS, query, isFr),
    [query, isFr]
  );

  const groupedSections = useMemo(() => {
    return HELP_GROUPS.map((group) => ({
      ...group,
      items: filteredSections.filter((s) => s.group === group.id),
    })).filter((group) => group.items.length > 0);
  }, [filteredSections]);

  const handleAction = (action: HelpAction) => {
    const t = action.target;
    if (t.type === 'nav') {
      onOpenNav(t.section);
    } else if (t.type === 'settings') {
      onOpenSettingsTab(t.tab);
    } else if (t.type === 'search') {
      onRunSearch(t.query);
    } else if (t.type === 'quickWall') {
      onOpenQuickWall();
    } else if (t.type === 'saveUrl') {
      onOpenSaveUrl();
    } else if (t.type === 'shortcuts') {
      onOpenShortcuts();
    }
  };

  const showQuickStart = activeCategory === 'all' && !query.trim();

  const renderSectionCard = (section: HelpSection) => {
    const Icon = SECTION_ICONS[section.id];
    const title = isFr ? section.title.fr : section.title.en;
    const summary = isFr ? section.summary.fr : section.summary.en;

    return (
      <article
        key={section.id}
        id={`help-section-${section.id}`}
        data-testid={`help-section-${section.id}`}
        className="app-card-bg min-w-0 space-y-5 rounded-xl border border-[#E4E0D7]/90 p-5 sm:p-6 dark:border-[#262930]/90"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="text-accent bg-accent/10 mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
              <Icon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0 space-y-1">
              <h3 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {title}
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {renderWithCode(summary)}
              </p>
            </div>
          </div>

          {section.actions && section.actions.length > 0 && (
            <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
              {section.actions.map((action, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAction(action)}
                  className="border-[#E4E0D7] bg-white/80 hover:border-accent/60 hover:text-accent dark:border-[#2E323A] dark:bg-zinc-900/70 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors dark:text-zinc-200"
                >
                  <span>{isFr ? action.label.fr : action.label.en}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {section.steps && section.steps.length > 0 && (
          <div className="min-w-0 space-y-2.5 rounded-lg border border-[#E4E0D7]/70 bg-zinc-50/70 p-4 dark:border-[#262930]/80 dark:bg-zinc-900/40">
            <h4 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
              {isFr ? 'Comment l’utiliser' : 'How to use'}
            </h4>
            <ol className="space-y-2">
              {section.steps.map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300"
                >
                  <span className="bg-accent/12 text-accent mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-semibold">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    {renderWithCode(isFr ? step.fr : step.en)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {section.features.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {section.features.map((feat, idx) => (
              <div
                key={idx}
                className="min-w-0 space-y-1.5 rounded-lg border border-[#E4E0D7]/60 bg-white/50 p-3.5 dark:border-[#262930]/70 dark:bg-zinc-900/30"
              >
                <h4 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                  {renderWithCode(isFr ? feat.title.fr : feat.title.en)}
                </h4>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {renderWithCode(isFr ? feat.description.fr : feat.description.en)}
                </p>
                {feat.code && (
                  <pre className="mt-2 max-w-full overflow-x-auto rounded-md bg-zinc-900 px-2.5 py-1.5 font-mono text-[11px] text-zinc-100 dark:bg-zinc-950">
                    <code>{feat.code}</code>
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}

        {section.searchExamples && section.searchExamples.length > 0 && (
          <div className="min-w-0 space-y-2.5">
            <h4 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
              {isFr ? 'Aide-mémoire complet de syntaxe' : 'Complete search syntax reference'}
            </h4>
            <div className="overflow-x-auto rounded-lg border border-[#E4E0D7]/80 dark:border-[#262930]">
              <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E0D7]/80 bg-zinc-100/70 text-[11px] font-semibold text-zinc-500 dark:border-[#262930] dark:bg-zinc-900/60 dark:text-zinc-400">
                    <th className="px-3.5 py-2.5">{isFr ? 'Requête / Filtre' : 'Query / Filter'}</th>
                    <th className="px-3.5 py-2.5">{isFr ? 'Effet' : 'What it matches'}</th>
                    <th className="px-3.5 py-2.5 text-right">{isFr ? 'Action' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0D7]/60 dark:divide-[#262930]/70">
                  {section.searchExamples.map((ex, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                      <td className="px-3.5 py-2.5 align-top">
                        <code className="rounded bg-zinc-200/75 px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                          {ex.syntax}
                        </code>
                      </td>
                      <td className="px-3.5 py-2.5 align-top text-zinc-600 dark:text-zinc-400">
                        {isFr ? ex.description.fr : ex.description.en}
                      </td>
                      <td className="px-3.5 py-2.5 text-right align-top">
                        {ex.tryQuery ? (
                          <button
                            type="button"
                            onClick={() => onRunSearch(ex.tryQuery!)}
                            className="text-accent hover:bg-accent/10 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors"
                          >
                            <Play className="h-3 w-3 shrink-0" />
                            <span>{isFr ? 'Essayer' : 'Try'}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-zinc-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section.shortcuts && section.shortcuts.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-[#E4E0D7]/80 dark:border-[#262930]">
            <table className="w-full min-w-[420px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E0D7]/80 bg-zinc-100/70 text-[11px] font-semibold text-zinc-500 dark:border-[#262930] dark:bg-zinc-900/60 dark:text-zinc-400">
                  <th className="px-3.5 py-2.5">{isFr ? 'Touche' : 'Key'}</th>
                  <th className="px-3.5 py-2.5">{isFr ? 'Action' : 'Action'}</th>
                  <th className="px-3.5 py-2.5">{isFr ? 'Contexte' : 'Context'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0D7]/60 dark:divide-[#262930]/70">
                {section.shortcuts.map((sc, idx) => (
                  <tr key={idx} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                    <td className="px-3.5 py-2.5">
                      <kbd className="inline-block rounded border border-zinc-300 bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                        {sc.keys}
                      </kbd>
                    </td>
                    <td className="px-3.5 py-2.5 text-zinc-700 dark:text-zinc-300">
                      {isFr ? sc.action.fr : sc.action.en}
                    </td>
                    <td className="px-3.5 py-2.5 text-zinc-500 dark:text-zinc-400">
                      {isFr ? sc.context.fr : sc.context.en}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {section.tip && (
          <div className="border-accent/25 bg-accent/5 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
            <Lightbulb className="text-accent mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">
              {renderWithCode(isFr ? section.tip.fr : section.tip.en)}
            </span>
          </div>
        )}
      </article>
    );
  };

  return (
    <div
      data-testid="help-panel"
      className="animate-sooty-view mx-auto max-w-5xl min-w-0 space-y-6 p-4 sm:p-6 lg:p-10"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="text-accent flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>{isFr ? 'Documentation complète' : 'Complete guide'}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Aide & guide d’utilisation' : 'Help & User Guide'}
          </h1>
          <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
            {isFr
              ? 'Découvrez chaque fonctionnalité d’optimal acuity et suivez des guides étape par étape pour importer, rechercher, organiser, connecter l’IA et sécuriser vos fichiers.'
              : 'Explore every feature in optimal acuity with step-by-step instructions to import, search, organize, connect AI assistants, and protect your library.'}
          </p>
        </div>

        <div className="relative w-full shrink-0 sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            data-testid="help-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isFr ? 'Chercher une fonction, syntaxe…' : 'Search a feature or syntax…'}
            aria-label={isFr ? 'Rechercher dans l’aide' : 'Search help documentation'}
            className="app-card-bg focus:border-accent w-full rounded-lg border border-[#E4E0D7] py-2 pr-8 pl-9 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:border-[#2E323A] dark:text-zinc-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={isFr ? 'Effacer la recherche' : 'Clear search'}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category filter strip */}
      <div
        role="tablist"
        aria-label={isFr ? 'Catégories d’aide' : 'Help categories'}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'all'}
          onClick={() => setActiveCategory('all')}
          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            activeCategory === 'all'
              ? 'border-accent bg-accent/12 text-accent'
              : 'border-[#E4E0D7] bg-white/60 text-zinc-600 hover:text-zinc-900 dark:border-[#262930] dark:bg-zinc-900/50 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          {isFr ? `Tout (${totalMatches})` : `All (${totalMatches})`}
        </button>

        {HELP_SECTIONS.map((sec) => {
          const isSelected = activeCategory === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveCategory(isSelected ? 'all' : sec.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isSelected
                  ? 'border-accent bg-accent/12 text-accent'
                  : 'border-[#E4E0D7] bg-white/60 text-zinc-600 hover:text-zinc-900 dark:border-[#262930] dark:bg-zinc-900/50 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {isFr ? sec.shortLabel.fr : sec.shortLabel.en}
            </button>
          );
        })}
      </div>

      {/* Quick Start Workflow */}
      {showQuickStart && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            {isFr ? 'Démarrage rapide en 4 étapes' : 'Quick start in 4 steps'}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {HELP_QUICK_START.map((item) => (
              <div
                key={item.step}
                className="app-card-bg flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-[#E4E0D7]/90 p-4 dark:border-[#262930]/90"
              >
                <div className="space-y-1.5">
                  <span className="text-accent font-mono text-xs font-semibold">{item.step}</span>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {isFr ? item.title.fr : item.title.en}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {isFr ? item.description.fr : item.description.en}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAction(item.action)}
                  className="text-accent inline-flex w-fit items-center gap-1 text-xs font-medium hover:underline"
                >
                  <span>{isFr ? item.action.label.fr : item.action.label.en}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Results */}
      {groupedSections.length === 0 ? (
        <div className="app-card-bg flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#E4E0D7] p-10 text-center dark:border-[#2E323A]">
          <Search className="h-6 w-6 text-zinc-400" />
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {isFr
              ? `Aucun guide ne correspond à « ${query} ».`
              : `No help section matches "${query}".`}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('all');
            }}
            className="text-accent text-xs font-medium hover:underline"
          >
            {isFr ? 'Réinitialiser le filtre' : 'Reset filter'}
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedSections.map((group) => (
            <section key={group.id} className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                  {isFr ? group.label.fr : group.label.en}
                </h2>
                <div className="h-px flex-1 bg-[#E4E0D7]/80 dark:bg-[#262930]" />
              </div>
              <div className="space-y-4">{group.items.map(renderSectionCard)}</div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
