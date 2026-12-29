import React from 'react';
import { Keyboard, X } from 'lucide-react';
import type { LocaleCode } from '../types';

interface ShortcutsModalProps {
  locale: LocaleCode;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ locale, onClose }) => {
  const isFr = locale === 'fr';
  const rows = [
    { keys: '⌘K / Ctrl+K', desc: isFr ? 'Ouvrir le Mur rapide' : 'Open Quick Library Wall' },
    { keys: '⌘F / Ctrl+F', desc: isFr ? 'Rechercher (syntaxe avancée)' : 'Focus search (advanced syntax)' },
    { keys: 'E', desc: isFr ? 'Éditer Markdown dans l’inspecteur' : 'Edit Markdown in inspector' },
    { keys: '← / →', desc: isFr ? 'Fichier précédent / suivant (aperçu)' : 'Previous / next item (quick look)' },
    { keys: 'Esc', desc: isFr ? 'Fermer l’aperçu ou le tiroir actif' : 'Close modal, preview, or drawer' },
    { keys: '?', desc: isFr ? 'Afficher les raccourcis clavier' : 'Show keyboard shortcuts' },
    { keys: 'Alt+Shift+S', desc: isFr ? 'Extension : Collecter la page' : 'Extension: Collect page images' },
    { keys: 'Alt+Shift+D', desc: isFr ? 'Extension : Capturer un bloc' : 'Extension: Capture block' },
    { keys: 'Alt+Shift+F', desc: isFr ? 'Extension : Capture pleine page' : 'Extension: Capture full page' },
    { keys: 'Alt+Shift+G', desc: isFr ? 'Extension : Enregistrer le site' : 'Extension: Save website' },
  ];

  const searchExamples = [
    '(affiche OR photo) -draft',
    'format:jpg,png shape:landscape',
    'size:1mb..10mb rating:>=4',
    'duration:20s..1m',
    'focal:24..70 taken:2026-03',
    'has:ocr has:author words:>5000',
    'storage:linked modified:>1y',
    '标签:poster 评分:>=4',
    'name:/^IMG_\\d+/',
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="shortcuts-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl space-y-5 rounded-xl border border-[#E4E0D7] bg-white p-5 shadow-2xl dark:border-[#262930] dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-[#E4E0D7] pb-3 dark:border-[#262930]">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Raccourcis clavier & syntaxe de recherche' : 'Keyboard shortcuts & search syntax'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFr ? 'Fermer' : 'Close'}
            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-1.5 sm:grid-cols-2">
          {rows.map((r) => (
            <div
              key={r.keys}
              className="flex items-center justify-between gap-3 rounded-lg bg-zinc-50 px-2.5 py-2 text-xs dark:bg-zinc-800/60"
            >
              <span className="text-zinc-700 dark:text-zinc-300">{r.desc}</span>
              <kbd className="shrink-0 rounded border border-zinc-300 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                {r.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {isFr ? 'Exemples de filtres avancés' : 'Advanced search examples'}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {searchExamples.map((ex) => (
              <code
                key={ex}
                className="rounded-md border border-[#E4E0D7] bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-700 dark:border-[#262930] dark:bg-zinc-800/60 dark:text-zinc-200"
              >
                {ex}
              </code>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
