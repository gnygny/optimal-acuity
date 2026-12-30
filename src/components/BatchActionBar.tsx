import React, { useEffect, useState } from 'react';
import {
  Columns2,
  FolderInput,
  Layers,
  Pencil,
  RotateCcw,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { FolderItem, LocaleCode } from '../types';
import type { RenameRule } from '../utils/sootyFeatures';

interface BatchActionBarProps {
  selectedIds: string[];
  folders: FolderItem[];
  locale: LocaleCode;
  canUndo: boolean;
  onUndo: () => void;
  onClearSelection: () => void;
  onAddTag: (tag: string) => void;
  onMoveFolder: (folderId: string | null) => void;
  onSetRating: (rating: number) => void;
  onBatchRename: (rule: RenameRule) => void;
  onCreateStack: () => void;
  onCompare: () => void;
  onTrash: () => void;
}

export const BatchActionBar: React.FC<BatchActionBarProps> = ({
  selectedIds,
  folders,
  locale,
  canUndo,
  onUndo,
  onClearSelection,
  onAddTag,
  onMoveFolder,
  onSetRating,
  onBatchRename,
  onCreateStack,
  onCompare,
  onTrash,
}) => {
  const isFr = locale === 'fr';
  const [showRename, setShowRename] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [showTagInput, setShowTagInput] = useState(false);
  const [mode, setMode] = useState<RenameRule['mode']>('number');
  const [baseName, setBaseName] = useState('asset');
  const [startNum, setStartNum] = useState(1);
  const [findText, setFindText] = useState('');
  const [withText, setWithText] = useState('');
  const [prefix, setPrefix] = useState('2026-');
  const [suffix, setSuffix] = useState('');
  const [template, setTemplate] = useState('{date}-{original}');

  useEffect(() => {
    if (!showRename) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowRename(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [showRename]);

  if (selectedIds.length === 0 && !canUndo) return null;

  const submitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'number') onBatchRename({ mode: 'number', baseName, start: startNum });
    else if (mode === 'replace') onBatchRename({ mode: 'replace', find: findText, withText });
    else if (mode === 'add') onBatchRename({ mode: 'add', prefix, suffix });
    else onBatchRename({ mode: 'fields', template });
    setShowRename(false);
  };

  return (
    <>
      <div
        data-testid="batch-action-bar"
        className="fixed bottom-5 left-1/2 z-40 flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-1.5 rounded-xl border border-[#E4E0D7] bg-white/95 px-3 py-2 shadow-2xl backdrop-blur-md dark:border-[#262930] dark:bg-zinc-900/95"
      >
        {selectedIds.length > 0 && (
          <>
            <span className="px-1.5 font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {selectedIds.length} {isFr ? 'sél.' : 'sel.'}
            </span>
            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-700" />

            {showTagInput ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = tagInput.trim().toLowerCase();
                  if (clean) {
                    onAddTag(clean);
                    setTagInput('');
                    setShowTagInput(false);
                  }
                }}
                className="flex items-center gap-1"
              >
                <input
                  autoFocus
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder={isFr ? 'tag...' : 'tag...'}
                  className="w-24 rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-xs outline-none dark:border-zinc-700"
                />
                <button
                  type="submit"
                  className="rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-fg"
                >
                  OK
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowTagInput(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Tag className="h-3.5 w-3.5" />
                {isFr ? 'Tag' : 'Tag'}
              </button>
            )}

            <div className="inline-flex items-center gap-1">
              <FolderInput className="h-3.5 w-3.5 text-zinc-400" />
              <select
                aria-label={isFr ? 'Déplacer vers un dossier' : 'Move to folder'}
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value === '') return;
                  onMoveFolder(e.target.value === '__unsorted__' ? null : e.target.value);
                  e.target.value = '';
                }}
                className="rounded-md border border-zinc-200 bg-transparent px-1.5 py-1 text-xs text-zinc-700 outline-none dark:border-zinc-700 dark:text-zinc-200"
              >
                <option value="">{isFr ? 'Dossier…' : 'Folder…'}</option>
                <option value="__unsorted__">{isFr ? 'Non triés' : 'Unsorted'}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => onSetRating(5)}
              title={isFr ? 'Noter 5★' : 'Rate 5★'}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Star className="h-3.5 w-3.5 text-accent" />
              5
            </button>

            <button
              type="button"
              data-testid="batch-rename-btn"
              onClick={() => setShowRename(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              {isFr ? 'Renommer' : 'Rename'}
            </button>

            {selectedIds.length >= 2 && (
              <>
                <button
                  type="button"
                  data-testid="batch-stack-btn"
                  onClick={onCreateStack}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Layers className="h-3.5 w-3.5" />
                  {isFr ? 'Empiler' : 'Stack'}
                </button>
                <button
                  type="button"
                  data-testid="batch-compare-btn"
                  onClick={onCompare}
                  className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  {isFr ? 'Comparer' : 'Compare'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onTrash}
              title={
                isFr
                  ? 'Retirer de l’interface (fichiers conservés)'
                  : 'Remove from interface (keep physical files)'
              }
              aria-label={
                isFr
                  ? 'Retirer de l’interface (fichiers conservés)'
                  : 'Remove from interface (keep physical files)'
              }
              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onClearSelection}
              aria-label={isFr ? 'Désélectionner' : 'Clear selection'}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        )}

        {canUndo && (
          <>
            {selectedIds.length > 0 && <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-700" />}
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-accent hover:bg-accent/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isFr ? 'Annuler' : 'Undo'}
            </button>
          </>
        )}
      </div>

      {/* Batch Rename Modal (4 SOOTY modes) */}
      {showRename && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRename(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={submitRename}
            className="w-full max-w-md space-y-4 rounded-xl border border-[#E4E0D7] bg-white p-5 shadow-2xl dark:border-[#262930] dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {isFr ? `Renommer par lot (${selectedIds.length})` : `Batch rename (${selectedIds.length})`}
              </h3>
              <button
                type="button"
                onClick={() => setShowRename(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
              {(
                [
                  { id: 'number', label: isFr ? 'Numéro' : 'Number' },
                  { id: 'replace', label: isFr ? 'Remplacer' : 'Replace' },
                  { id: 'add', label: isFr ? 'Affixes' : 'Affix' },
                  { id: 'fields', label: isFr ? 'Modèle' : 'Fields' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === m.id
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {mode === 'number' && (
              <div className="grid grid-cols-3 gap-3">
                <label className="col-span-2 space-y-1 text-xs">
                  <span className="text-zinc-500">{isFr ? 'Nom de base' : 'Base name'}</span>
                  <input
                    value={baseName}
                    onChange={(e) => setBaseName(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-zinc-700"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-zinc-500">{isFr ? 'Départ' : 'Start'}</span>
                  <input
                    type="number"
                    min={0}
                    value={startNum}
                    onChange={(e) => setStartNum(Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                  />
                </label>
              </div>
            )}

            {mode === 'replace' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-zinc-500">{isFr ? 'Rechercher' : 'Find'}</span>
                  <input
                    value={findText}
                    onChange={(e) => setFindText(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-zinc-700"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-zinc-500">{isFr ? 'Remplacer par' : 'With'}</span>
                  <input
                    value={withText}
                    onChange={(e) => setWithText(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-zinc-700"
                  />
                </label>
              </div>
            )}

            {mode === 'add' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-zinc-500">{isFr ? 'Préfixe' : 'Prefix'}</span>
                  <input
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-zinc-700"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-zinc-500">{isFr ? 'Suffixe' : 'Suffix'}</span>
                  <input
                    value={suffix}
                    onChange={(e) => setSuffix(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-zinc-700"
                  />
                </label>
              </div>
            )}

            {mode === 'fields' && (
              <label className="block space-y-1.5 text-xs">
                <span className="text-zinc-500">
                  {isFr ? 'Modèle ({date} {camera} {size} {tags} {original} {number})' : 'Template ({date} {camera} {size} {tags} {original} {number})'}
                </span>
                <input
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                />
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRename(false)}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
              >
                {isFr ? 'Annuler' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
              >
                {isFr ? 'Appliquer' : 'Apply'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
