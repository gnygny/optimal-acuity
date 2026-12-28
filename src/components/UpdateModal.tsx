import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Terminal,
  X,
} from 'lucide-react';
import type { LocaleCode } from '../types';
import {
  GITHUB_ACTIONS_URL,
  buildInstallInstructions,
  detectClientPlatform,
  isSafeGitHubUrl,
  pickArtifactForPlatform,
  type UpdateCheckResult,
  type UpdaterPrefs,
} from '../utils/updater';
import { formatBytes } from '../utils/searchParser';

interface UpdateBannerProps {
  result: UpdateCheckResult;
  locale: LocaleCode;
  onOpenModal: () => void;
  onLater: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({
  result,
  locale,
  onOpenModal,
  onLater,
}) => {
  if (result.status !== 'update_available' || !result.latest) return null;
  const isFr = locale === 'fr';

  return (
    <div
      role="status"
      data-testid="update-banner"
      className="animate-sooty-toast app-drawer-bg fixed bottom-5 left-5 right-5 z-50 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 px-4 py-3 shadow-lg sm:left-auto sm:max-w-md"
    >
      <div className="flex min-w-0 items-start gap-3">
        <ArrowUpCircle className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {isFr
              ? `Nouvelle version disponible (${result.latest.label})`
              : `New version available (${result.latest.label})`}
          </p>
          <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {result.latest.title}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onLater}
          className="rounded-md px-2.5 py-1.5 text-xs text-zinc-600 transition-colors hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {isFr ? 'Plus tard' : 'Later'}
        </button>
        <button
          type="button"
          onClick={onOpenModal}
          className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg transition-colors hover:bg-accent-hover"
        >
          {isFr ? 'Mettre à jour' : 'Upgrade'}
        </button>
      </div>
    </div>
  );
};

interface UpdateModalProps {
  result: UpdateCheckResult;
  locale: LocaleCode;
  onClose: () => void;
  onMarkInstalled: (versionKey: string) => void;
  onSkipVersion: (versionKey: string) => void;
  onNotify: (msg: string) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  result,
  locale,
  onClose,
  onMarkInstalled,
  onSkipVersion,
  onNotify,
}) => {
  const isFr = locale === 'fr';
  const defaultOs = useMemo(() => {
    const detected = detectClientPlatform(
      typeof navigator !== 'undefined' ? navigator.userAgent : '',
      typeof navigator !== 'undefined' ? navigator.platform : ''
    );
    return detected === 'windows' ? 'windows' : 'linux';
  }, []);

  const [os, setOs] = useState<'linux' | 'windows'>(defaultOs);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const version = result.latest;
  const instructions = useMemo(() => buildInstallInstructions(os, version), [os, version]);
  const platformArtifact = useMemo(() => pickArtifactForPlatform(version, os), [version, os]);
  const safeTargetUrl =
    platformArtifact && isSafeGitHubUrl(platformArtifact.downloadUrl)
      ? platformArtifact.downloadUrl
      : version && isSafeGitHubUrl(version.htmlUrl)
        ? version.htmlUrl
        : GITHUB_ACTIONS_URL;

  const isDirectDownload = Boolean(
    version?.source === 'release' && platformArtifact && !platformArtifact.requiresGitHubAuth
  );

  const handleCopyCommand = () => {
    navigator.clipboard
      ?.writeText(instructions.oneLiner)
      .then(() => {
        setCopiedCmd(true);
        onNotify(
          isFr
            ? `Commande ${os === 'windows' ? 'PowerShell' : 'Linux'} copiée.`
            : `${os === 'windows' ? 'PowerShell' : 'Linux'} install command copied.`
        );
        setTimeout(() => setCopiedCmd(false), 1800);
      })
      .catch(() => {
        onNotify(isFr ? 'Impossible de copier automatiquement.' : 'Could not copy automatically.');
      });
  };

  const handleDownloadScript = () => {
    const blob = new Blob([instructions.scriptContent], {
      type: os === 'windows' ? 'text/plain;charset=utf-8' : 'application/x-sh;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = instructions.filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(
      isFr
        ? `Script ${instructions.filename} téléchargé.`
        : `Downloaded ${instructions.filename}.`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isFr ? 'Mise à jour optimal acuity' : 'optimal acuity upgrade'}
    >
      <button
        type="button"
        aria-label={isFr ? 'Fermer' : 'Close'}
        className="fixed inset-0 bg-black/45"
        onClick={onClose}
      />
      <div className="animate-sooty-modal relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-[#E4E0D7] bg-[#FAF9F6] shadow-2xl dark:border-[#262930] dark:bg-[#141619]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E0D7]/80 px-6 py-4 dark:border-[#262930]/80">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {version
                ? isFr
                  ? `Mise à jour disponible · ${version.label}`
                  : `Upgrade available · ${version.label}`
                : isFr
                  ? 'Installer la dernière version'
                  : 'Install latest build'}
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
              {version
                ? `${version.title}${version.commitSha ? ` (${version.commitSha})` : ''}`
                : isFr
                  ? 'Suivi direct des builds GitHub Actions (Linux & Windows)'
                  : 'Tracked directly from GitHub Actions (Linux & Windows)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFr ? 'Fermer la fenêtre' : 'Close modal'}
            className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 py-5">
          {/* OS Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {isFr ? 'Système cible' : 'Target platform'}
            </span>
            <div
              role="group"
              aria-label={isFr ? 'Choisir le système' : 'Select OS'}
              className="inline-flex rounded-md border border-[#E4E0D7] bg-zinc-100/80 p-0.5 dark:border-[#262930] dark:bg-zinc-900/80"
            >
              {(['linux', 'windows'] as const).map((target) => {
                const active = os === target;
                return (
                  <button
                    key={target}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setOs(target);
                      setCopiedCmd(false);
                    }}
                    className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-accent text-accent-fg shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {target === 'linux' ? 'Linux (x64)' : 'Windows (x64)'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* One-line seamless installer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                <Terminal className="h-3.5 w-3.5 text-accent" />
                {isFr
                  ? `Installation rapide (${os === 'windows' ? 'PowerShell' : 'Terminal Bash'})`
                  : `Quick install (${os === 'windows' ? 'PowerShell' : 'Bash terminal'})`}
              </span>
              {platformArtifact && platformArtifact.sizeBytes > 0 && (
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                  {instructions.artifactName} · {formatBytes(platformArtifact.sizeBytes)}
                </span>
              )}
            </div>
            <div className="relative rounded-lg border border-[#E4E0D7] bg-zinc-950 p-3 pr-11 text-[11px] font-mono leading-relaxed text-zinc-100 dark:border-zinc-800">
              <code className="block break-all">{instructions.oneLiner}</code>
              <button
                type="button"
                onClick={handleCopyCommand}
                aria-label={isFr ? 'Copier la commande' : 'Copy command'}
                className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-zinc-800 text-zinc-200 transition-colors hover:bg-accent hover:text-accent-fg"
              >
                {copiedCmd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              {isDirectDownload
                ? isFr
                  ? os === 'windows'
                    ? 'Télécharge, débloque et installe automatiquement dans %LOCALAPPDATA%\\optimal-acuity puis lance l’application.'
                    : 'Télécharge, rend exécutable et installe dans ~/.local/bin/optimal-acuity puis lance l’application.'
                  : os === 'windows'
                    ? 'Downloads, unblocks, installs to %LOCALAPPDATA%\\optimal-acuity, and launches automatically.'
                    : 'Downloads, marks executable, installs to ~/.local/bin/optimal-acuity, and launches automatically.'
                : isFr
                  ? 'Utilise GitHub CLI (gh) pour récupérer l’artefact Actions sans étape manuelle, ou téléchargez l’archive depuis GitHub.'
                  : 'Uses GitHub CLI (gh) to pull the Actions artifact seamlessly, or open GitHub to download directly.'}
            </p>
          </div>

          {/* Direct actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadScript}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-accent-fg transition-colors hover:bg-accent-hover"
            >
              <Download className="h-3.5 w-3.5" />
              {isFr ? `Télécharger ${instructions.filename}` : `Download ${instructions.filename}`}
            </button>
            <a
              href={safeTargetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white/80 px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-white dark:border-[#262930] dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {isDirectDownload
                ? isFr
                  ? 'Télécharger le binaire'
                  : 'Download binary'
                : isFr
                  ? 'Ouvrir les artefacts GitHub'
                  : 'Open GitHub artifacts'}
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E0D7]/80 px-6 py-3.5 dark:border-[#262930]/80">
          <div className="flex items-center gap-2">
            {version && (
              <button
                type="button"
                onClick={() => {
                  onSkipVersion(version.versionKey);
                  onClose();
                }}
                className="rounded-md px-2.5 py-1.5 text-xs text-zinc-500 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                {isFr ? 'Ignorer cette version' : 'Skip this version'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3 py-1.5 text-xs text-zinc-600 transition-colors hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {isFr ? 'Plus tard' : 'Later'}
            </button>
            {version && (
              <button
                type="button"
                onClick={() => {
                  onMarkInstalled(version.versionKey);
                  onClose();
                }}
                className="rounded-md border border-accent/40 bg-accent/12 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/20"
              >
                {isFr ? 'Marquer comme installée' : 'Mark as installed'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface UpdatesSettingsCardProps {
  result: UpdateCheckResult | null;
  checking: boolean;
  prefs: UpdaterPrefs;
  locale: LocaleCode;
  onCheckNow: () => void;
  onToggleAutoCheck: (next: boolean) => void;
  onOpenModal: () => void;
}

export const UpdatesSettingsCard: React.FC<UpdatesSettingsCardProps> = ({
  result,
  checking,
  prefs,
  locale,
  onCheckNow,
  onToggleAutoCheck,
  onOpenModal,
}) => {
  const isFr = locale === 'fr';

  const statusText = (() => {
    if (checking) return isFr ? 'Vérification de GitHub Actions…' : 'Checking GitHub Actions…';
    if (!result) return isFr ? 'Aucune vérification récente' : 'Not checked yet';
    if (result.status === 'update_available' && result.latest) {
      return isFr
        ? `Nouvelle version prête : ${result.latest.label}`
        : `New build ready: ${result.latest.label}`;
    }
    if (result.status === 'up_to_date' && result.latest) {
      return isFr
        ? `À jour (${result.latest.label})`
        : `Up to date (${result.latest.label})`;
    }
    if (result.status === 'no_build') {
      if (result.latestAttempt) {
        const stateLabel =
          result.latestAttempt.conclusion === 'failure'
            ? isFr
              ? 'échoué'
              : 'failed'
            : result.latestAttempt.status === 'in_progress'
              ? isFr
                ? 'en cours'
                : 'in progress'
              : result.latestAttempt.conclusion ?? result.latestAttempt.status;
        return isFr
          ? `Aucun build vert disponible (dernier run #${result.latestAttempt.runNumber} : ${stateLabel})`
          : `No passing build yet (latest run #${result.latestAttempt.runNumber}: ${stateLabel})`;
      }
      return isFr ? 'Aucun build réussi trouvé sur GitHub Actions.' : 'No passing build found on GitHub Actions.';
    }
    return isFr
      ? `Impossible de joindre GitHub (${result.error ?? 'hors ligne'})`
      : `Could not reach GitHub (${result.error ?? 'offline'})`;
  })();

  const formattedChecked = prefs.lastCheckedAt
    ? new Date(prefs.lastCheckedAt).toLocaleTimeString(isFr ? 'fr-FR' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="app-card-bg divide-y divide-zinc-200/80 rounded-lg border border-zinc-200/80 dark:divide-zinc-800/80 dark:border-zinc-800/80">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="space-y-1">
          <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Mises à jour (GitHub Actions)' : 'Updates (GitHub Actions)'}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {statusText}
            {formattedChecked ? ` · ${isFr ? 'vérifié à' : 'checked at'} ${formattedChecked}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={checking}
            onClick={onCheckNow}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            {isFr ? 'Vérifier maintenant' : 'Check now'}
          </button>
          <button
            type="button"
            onClick={onOpenModal}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              result?.status === 'update_available'
                ? 'bg-accent text-accent-fg hover:bg-accent-hover'
                : 'border border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            {isFr ? 'Installer (Linux / Windows)' : 'Install (Linux / Windows)'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={prefs.autoCheck}
            onChange={(e) => onToggleAutoCheck(e.target.checked)}
            className="h-4 w-4 rounded accent-accent"
          />
          <span>
            {isFr
              ? 'Vérifier automatiquement les nouvelles versions au démarrage'
              : 'Automatically check for new versions on startup'}
          </span>
        </label>

        <a
          href={GITHUB_ACTIONS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          <span>github.com/gnygny/optimal-acuity/actions</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
};
