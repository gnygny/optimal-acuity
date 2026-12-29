import React, { useState } from 'react';
import { Globe, X } from 'lucide-react';
import type { AssetItem, FolderItem, LocaleCode } from '../types';
import { buildWebsiteAsset } from '../utils/sootyFeatures';

interface SaveUrlModalProps {
  folders: FolderItem[];
  locale: LocaleCode;
  onSave: (asset: AssetItem) => void;
  onClose: () => void;
}

export const SaveUrlModal: React.FC<SaveUrlModalProps> = ({
  folders,
  locale,
  onSave,
  onClose,
}) => {
  const isFr = locale === 'fr';
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [tagsRaw, setTagsRaw] = useState('web, reference');
  const [folderId, setFolderId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const asset = buildWebsiteAsset(url, {
      title,
      note,
      tags,
      folderId: folderId || null,
    });
    if (!asset) {
      setError(
        isFr
          ? 'Veuillez saisir une URL http:// ou https:// valide.'
          : 'Please enter a valid http:// or https:// URL.'
      );
      return;
    }
    onSave(asset);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="save-url-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-xl border border-[#E4E0D7] bg-white p-5 shadow-2xl dark:border-[#262930] dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFr ? 'Enregistrer une page web ou un post' : 'Save website or post URL'}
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

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-zinc-600 dark:text-zinc-300">URL</span>
          <input
            autoFocus
            required
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setError(null);
            }}
            placeholder="https://example.com/inspiration"
            className="w-full rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-xs outline-none focus:border-accent dark:border-zinc-700"
          />
        </label>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-zinc-600 dark:text-zinc-300">
            {isFr ? 'Titre (optionnel)' : 'Title (optional)'}
          </span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isFr ? 'Ex. Atelier nord — Catalogue' : 'e.g. Studio Nord — Catalog'}
            className="w-full rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-xs outline-none focus:border-accent dark:border-zinc-700"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-300">Tags</span>
            <input
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-xs outline-none focus:border-accent dark:border-zinc-700"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-300">
              {isFr ? 'Dossier' : 'Folder'}
            </span>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-transparent px-2.5 py-2 text-xs outline-none focus:border-accent dark:border-zinc-700"
            >
              <option value="">{isFr ? 'Non triés' : 'Unsorted'}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-zinc-600 dark:text-zinc-300">
            {isFr ? 'Note' : 'Note'}
          </span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-xs outline-none focus:border-accent dark:border-zinc-700"
          />
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
          >
            {isFr ? 'Annuler' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            {isFr ? 'Enregistrer' : 'Save link'}
          </button>
        </div>
      </form>
    </div>
  );
};
