import React, { useRef, useState } from 'react';
import { Check, Download, Save, Upload } from 'lucide-react';
import type { LocaleCode } from '../types';
import {
  buildSettingsBackupEnvelope,
  parseSettingsBackupJson,
  type AppSettingsSnapshot,
} from '../utils/settingsBackup';

interface SaveSettingsCardProps {
  snapshot: AppSettingsSnapshot;
  isDirty: boolean;
  lastSavedAt: number | null;
  locale: LocaleCode;
  onSave: () => void;
  onImport: (snapshot: AppSettingsSnapshot, savedAt: number) => void;
}

export const SaveSettingsCard: React.FC<SaveSettingsCardProps> = ({
  snapshot,
  isDirty,
  lastSavedAt,
  locale,
  onSave,
  onImport,
}) => {
  const isFr = locale === 'fr';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const handleSaveClick = () => {
    setImportError(null);
    onSave();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const handleExport = () => {
    setImportError(null);
    const envelope = buildSettingsBackupEnvelope(snapshot);
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optimal-acuity-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseSettingsBackupJson(text);
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      onImport(parsed.envelope.settings, parsed.envelope.savedAt);
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1800);
    } catch {
      setImportError(isFr ? 'Impossible de lire ce fichier.' : 'Unable to read this file.');
    }
  };

  const savedTimeLabel = lastSavedAt
    ? new Intl.DateTimeFormat(isFr ? 'fr-FR' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(lastSavedAt))
    : null;

  return (
    <div
      data-testid="save-settings-card"
      className="app-card-bg flex flex-col gap-4 rounded-xl border border-[#E4E0D7]/90 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#262930]/90"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Sauvegarde des réglages' : 'Save settings'}
          </h2>
          <span
            data-testid="settings-save-status"
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
              isDirty
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                isDirty ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
            {isDirty
              ? isFr
                ? 'Modifications non enregistrées'
                : 'Unsaved changes'
              : savedTimeLabel
                ? isFr
                  ? `Enregistrés à ${savedTimeLabel}`
                  : `Saved at ${savedTimeLabel}`
                : isFr
                  ? 'Enregistrés'
                  : 'Saved'}
          </span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {isFr
            ? 'Sauvegardez vos préférences localement ou exportez / restaurez un fichier JSON.'
            : 'Save your preferences locally or export / restore them as a JSON file.'}
        </p>
        {importError && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {importError}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          aria-label={isFr ? 'Importer un fichier de réglages JSON' : 'Import JSON settings file'}
          className="sr-only"
          onChange={(e) => void handleFileChange(e)}
        />
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Download className="h-3.5 w-3.5" />
          {isFr ? 'Exporter' : 'Export'}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Upload className="h-3.5 w-3.5" />
          {isFr ? 'Importer' : 'Import'}
        </button>
        <button
          type="button"
          onClick={handleSaveClick}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-fg shadow-sm transition-colors hover:bg-accent-hover"
        >
          {justSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
          {justSaved
            ? isFr
              ? 'Enregistré'
              : 'Saved'
            : isFr
              ? 'Enregistrer les réglages'
              : 'Save settings'}
        </button>
      </div>
    </div>
  );
};
