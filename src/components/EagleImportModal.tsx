import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { AssetItem } from '../types';
import { parseEagleMetadataBatch, SAMPLE_EAGLE_JSON } from '../utils/eagleImport';

interface EagleImportModalProps {
  onClose: () => void;
  onImport: (items: AssetItem[]) => void;
}

export const EagleImportModal: React.FC<EagleImportModalProps> = ({ onClose, onImport }) => {
  const [raw, setRaw] = useState(SAMPLE_EAGLE_JSON);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { items } = parseEagleMetadataBatch(raw);
      if (items.length === 0) {
        setError('Aucun élément Eagle valide détecté.');
        return;
      }
      onImport(items);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’analyse JSON.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="eagle-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="animate-sooty-modal w-full max-w-xl rounded-xl border border-[#E4E0D7] bg-white p-6 shadow-2xl shadow-black/10 dark:border-[#262930] dark:bg-[#141619]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="eagle-modal-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Importer depuis Eagle (.library)
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Les dossiers, tags, notes et palettes sont importés sans modifier votre bibliothèque Eagle d’origine.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Contenu JSON metadata.json
            <textarea
              rows={9}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs outline-none focus:border-accent dark:border-zinc-800 dark:bg-zinc-950"
            />
          </label>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-medium text-accent-fg hover:bg-accent-hover"
            >
              <Upload className="h-3.5 w-3.5" />
              Importer sans altérer la source
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
