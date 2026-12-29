export const GITHUB_REPO = 'gnygny/optimal-acuity';
export const GITHUB_ACTIONS_URL = `https://github.com/${GITHUB_REPO}/actions`;
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const GITHUB_API_RUNS_URL = `https://api.github.com/repos/${GITHUB_REPO}/actions/runs?per_page=10`;
export const GITHUB_API_LATEST_RELEASE_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=1`;
export const AUTO_CHECK_INTERVAL_MS = 15 * 60 * 1000;
export const UPDATER_STORAGE_KEY = 'sooty_vault_updater_v1';

export type PlatformOs = 'linux' | 'windows' | 'macos' | 'other';

export interface UpdateArtifact {
  id: string;
  name: string;
  platform: PlatformOs;
  sizeBytes: number;
  downloadUrl: string;
  requiresGitHubAuth: boolean;
}

export interface UpdateVersionInfo {
  versionKey: string;
  label: string;
  runId?: number;
  runNumber?: number;
  commitSha?: string;
  tagName?: string;
  title: string;
  publishedAt: string;
  htmlUrl: string;
  source: 'release' | 'actions';
  artifacts: UpdateArtifact[];
}

export interface LatestRunAttempt {
  runId: number;
  runNumber: number;
  title: string;
  status: string;
  conclusion: string | null;
  htmlUrl: string;
  createdAt: string;
}

export type UpdateStatus = 'update_available' | 'up_to_date' | 'no_build' | 'offline';

export interface UpdateCheckResult {
  status: UpdateStatus;
  currentVersionKey: string | null;
  latest: UpdateVersionInfo | null;
  latestAttempt: LatestRunAttempt | null;
  checkedAt: number;
  error?: string;
}

export interface UpdaterPrefs {
  autoCheck: boolean;
  installedVersionKey: string | null;
  dismissedVersionKey: string | null;
  lastCheckedAt: number;
}

export const DEFAULT_UPDATER_PREFS: UpdaterPrefs = {
  autoCheck: true,
  installedVersionKey: null,
  dismissedVersionKey: null,
  lastCheckedAt: 0,
};

export function sanitizeUpdaterPrefs(raw: unknown): UpdaterPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_UPDATER_PREFS };
  const obj = raw as Partial<UpdaterPrefs>;
  return {
    autoCheck: typeof obj.autoCheck === 'boolean' ? obj.autoCheck : DEFAULT_UPDATER_PREFS.autoCheck,
    installedVersionKey:
      typeof obj.installedVersionKey === 'string' && obj.installedVersionKey.trim()
        ? obj.installedVersionKey.trim()
        : null,
    dismissedVersionKey:
      typeof obj.dismissedVersionKey === 'string' && obj.dismissedVersionKey.trim()
        ? obj.dismissedVersionKey.trim()
        : null,
    lastCheckedAt:
      typeof obj.lastCheckedAt === 'number' && Number.isFinite(obj.lastCheckedAt) && obj.lastCheckedAt > 0
        ? obj.lastCheckedAt
        : 0,
  };
}

export function detectClientPlatform(userAgent = '', platform = ''): PlatformOs {
  const combined = `${platform} ${userAgent}`.toLowerCase();
  if (combined.includes('win')) return 'windows';
  if (combined.includes('android')) return 'other';
  if (combined.includes('linux') || combined.includes('x11') || combined.includes('ubuntu') || combined.includes('fedora')) {
    return 'linux';
  }
  if (combined.includes('mac') || combined.includes('darwin')) return 'macos';
  return 'other';
}

export function classifyArtifactPlatform(name: string): PlatformOs {
  const lower = name.toLowerCase();
  if (lower.includes('win') || lower.includes('.exe') || lower.includes('.msi') || lower.includes('msvc')) {
    return 'windows';
  }
  if (lower.includes('linux') || lower.includes('appimage') || lower.includes('.deb') || lower.includes('gnu')) {
    return 'linux';
  }
  if (lower.includes('mac') || lower.includes('darwin') || lower.includes('.dmg')) {
    return 'macos';
  }
  return 'other';
}

export function isSafeGitHubUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'github.com') {
      return parsed.pathname.toLowerCase().startsWith(`/${GITHUB_REPO.toLowerCase()}`);
    }
    if (host === 'api.github.com') {
      return parsed.pathname.toLowerCase().startsWith(`/repos/${GITHUB_REPO.toLowerCase()}`);
    }
    if (host === 'objects.githubusercontent.com' || host.endsWith('.githubusercontent.com')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function parseLatestRelease(raw: unknown): UpdateVersionInfo | null {
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const parsed = parseLatestRelease(entry);
      if (parsed) return parsed;
    }
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const tagName = typeof obj.tag_name === 'string' ? obj.tag_name.trim() : '';
  const htmlUrl = typeof obj.html_url === 'string' && isSafeGitHubUrl(obj.html_url)
    ? obj.html_url
    : GITHUB_RELEASES_URL;
  if (!tagName || obj.draft === true || obj.prerelease === true) return null;

  const assetsRaw = Array.isArray(obj.assets) ? obj.assets : [];
  const artifacts: UpdateArtifact[] = [];
  for (const item of assetsRaw) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const name = typeof a.name === 'string' ? a.name : '';
    const downloadUrl = typeof a.browser_download_url === 'string' ? a.browser_download_url : '';
    if (!name || !isSafeGitHubUrl(downloadUrl)) continue;
    artifacts.push({
      id: String(a.id ?? name),
      name,
      platform: classifyArtifactPlatform(name),
      sizeBytes: typeof a.size === 'number' && Number.isFinite(a.size) ? a.size : 0,
      downloadUrl,
      requiresGitHubAuth: false,
    });
  }

  const releaseName = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : tagName;
  const publishedAt =
    typeof obj.published_at === 'string' && obj.published_at
      ? obj.published_at
      : new Date().toISOString();

  return {
    versionKey: `release-${tagName}`,
    label: tagName,
    tagName,
    title: releaseName,
    publishedAt,
    htmlUrl,
    source: 'release',
    artifacts,
  };
}

export function parseArtifactsList(raw: unknown, fallbackRunUrl: string): UpdateArtifact[] {
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;
  const list = Array.isArray(obj.artifacts) ? obj.artifacts : [];
  const out: UpdateArtifact[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    if (a.expired === true) continue;
    const name = typeof a.name === 'string' ? a.name : '';
    if (!name) continue;
    const safeUrl = isSafeGitHubUrl(fallbackRunUrl) ? fallbackRunUrl : GITHUB_ACTIONS_URL;
    out.push({
      id: String(a.id ?? name),
      name,
      platform: classifyArtifactPlatform(name),
      sizeBytes: typeof a.size_in_bytes === 'number' && Number.isFinite(a.size_in_bytes) ? a.size_in_bytes : 0,
      downloadUrl: safeUrl,
      requiresGitHubAuth: true,
    });
  }
  return out;
}

export function parseWorkflowRuns(
  raw: unknown,
  artifactsForLatest?: UpdateArtifact[]
): {
  latestSuccess: UpdateVersionInfo | null;
  latestAttempt: LatestRunAttempt | null;
} {
  if (!raw || typeof raw !== 'object') {
    return { latestSuccess: null, latestAttempt: null };
  }
  const obj = raw as Record<string, unknown>;
  const runs = Array.isArray(obj.workflow_runs) ? obj.workflow_runs : [];
  if (runs.length === 0) {
    return { latestSuccess: null, latestAttempt: null };
  }

  let latestAttempt: LatestRunAttempt | null = null;
  let latestSuccess: UpdateVersionInfo | null = null;

  for (const item of runs) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const runId = typeof r.id === 'number' ? r.id : 0;
    const runNumber = typeof r.run_number === 'number' ? r.run_number : 0;
    const status = typeof r.status === 'string' ? r.status : 'unknown';
    const conclusion = typeof r.conclusion === 'string' ? r.conclusion : null;
    const title =
      typeof r.display_title === 'string' && r.display_title.trim()
        ? r.display_title.trim()
        : typeof r.name === 'string'
          ? r.name
          : `Build #${runNumber}`;
    const createdAt = typeof r.created_at === 'string' ? r.created_at : '';
    const updatedAt = typeof r.updated_at === 'string' && r.updated_at ? r.updated_at : createdAt;
    const htmlUrl =
      typeof r.html_url === 'string' && isSafeGitHubUrl(r.html_url)
        ? r.html_url
        : GITHUB_ACTIONS_URL;
    const shaFull = typeof r.head_sha === 'string' ? r.head_sha : '';
    const commitSha = shaFull.slice(0, 7);

    if (!latestAttempt && runNumber > 0) {
      latestAttempt = {
        runId,
        runNumber,
        title,
        status,
        conclusion,
        htmlUrl,
        createdAt,
      };
    }

    if (
      !latestSuccess &&
      status === 'completed' &&
      conclusion === 'success' &&
      runId > 0 &&
      runNumber > 0
    ) {
      latestSuccess = {
        versionKey: `actions-${runNumber}-${commitSha || runId}`,
        label: `Build #${runNumber}`,
        runId,
        runNumber,
        commitSha: commitSha || undefined,
        title,
        publishedAt: updatedAt || createdAt || new Date().toISOString(),
        htmlUrl,
        source: 'actions',
        artifacts: artifactsForLatest ?? [],
      };
    }
  }

  return { latestSuccess, latestAttempt };
}

export function isNewerVersion(
  latestKey: string,
  installedKey: string | null,
  dismissedKey: string | null
): boolean {
  if (!latestKey) return false;
  if (installedKey && latestKey === installedKey) return false;
  if (dismissedKey && latestKey === dismissedKey) return false;
  return true;
}

export function pickArtifactForPlatform(
  version: UpdateVersionInfo | null,
  platform: 'linux' | 'windows'
): UpdateArtifact | null {
  if (!version) return null;
  const match = version.artifacts.find((a) => a.platform === platform);
  if (match) return match;
  return null;
}

export interface InstallInstructions {
  shell: 'bash' | 'powershell';
  filename: string;
  oneLiner: string;
  scriptContent: string;
  artifactName: string;
}

export function buildInstallInstructions(
  platform: 'linux' | 'windows',
  version: UpdateVersionInfo | null
): InstallInstructions {
  const artifact = pickArtifactForPlatform(version, platform);
  const runId = version?.runId;
  const isDirectRelease = Boolean(version?.source === 'release' && artifact && !artifact.requiresGitHubAuth);

  if (platform === 'windows') {
    const artifactName = artifact?.name ?? 'optimal-acuity-windows-x64.exe';
    if (isDirectRelease && artifact) {
      const oneLiner = `$d="$env:LOCALAPPDATA\\optimal-acuity"; New-Item -ItemType Directory -Force $d | Out-Null; $p="$d\\optimal-acuity.exe"; Invoke-WebRequest -Uri "${artifact.downloadUrl}" -OutFile $p; Unblock-File $p; Start-Process $p`;
      const scriptContent = [
        '# optimal acuity — Windows seamless updater',
        '$ErrorActionPreference = "Stop"',
        '$InstallDir = Join-Path $env:LOCALAPPDATA "optimal-acuity"',
        'New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null',
        '$Target = Join-Path $InstallDir "optimal-acuity.exe"',
        `$Url = "${artifact.downloadUrl}"`,
        'Write-Host "Downloading optimal acuity..."',
        'Invoke-WebRequest -Uri $Url -OutFile $Target',
        'Unblock-File -Path $Target',
        'Write-Host "Installed to $Target"',
        'Start-Process -FilePath $Target',
        '',
      ].join('\r\n');
      return {
        shell: 'powershell',
        filename: 'update-optimal-acuity.ps1',
        oneLiner,
        scriptContent,
        artifactName,
      };
    }

    const runArg = runId ? `${runId}` : '<RUN_ID>';
    const oneLiner = `gh run download ${runArg} -R ${GITHUB_REPO} -n ${artifactName} -D "$env:TEMP\\oa-upd"; New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\\optimal-acuity" | Out-Null; Copy-Item "$env:TEMP\\oa-upd\\*" "$env:LOCALAPPDATA\\optimal-acuity\\optimal-acuity.exe" -Force; Unblock-File "$env:LOCALAPPDATA\\optimal-acuity\\optimal-acuity.exe"; Start-Process "$env:LOCALAPPDATA\\optimal-acuity\\optimal-acuity.exe"`;
    const scriptContent = [
      '# optimal acuity — Windows seamless updater (GitHub Actions)',
      '$ErrorActionPreference = "Stop"',
      '$TmpDir = Join-Path $env:TEMP "optimal-acuity-update"',
      '$InstallDir = Join-Path $env:LOCALAPPDATA "optimal-acuity"',
      'if (Test-Path $TmpDir) { Remove-Item $TmpDir -Recurse -Force }',
      'New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null',
      runId
        ? `gh run download ${runId} -R ${GITHUB_REPO} -n "${artifactName}" -D $TmpDir`
        : `gh run download -R ${GITHUB_REPO} -n "${artifactName}" -D $TmpDir`,
      '$Bin = Get-ChildItem -Path $TmpDir -Filter "*.exe" -Recurse | Select-Object -First 1',
      'if (-not $Bin) { throw "Binary not found in downloaded artifact." }',
      '$Target = Join-Path $InstallDir "optimal-acuity.exe"',
      'Copy-Item -Path $Bin.FullName -Destination $Target -Force',
      'Unblock-File -Path $Target',
      'Remove-Item $TmpDir -Recurse -Force',
      'Write-Host "optimal acuity updated: $Target"',
      'Start-Process -FilePath $Target',
      '',
    ].join('\r\n');
    return {
      shell: 'powershell',
      filename: 'update-optimal-acuity.ps1',
      oneLiner,
      scriptContent,
      artifactName,
    };
  }

  // Linux installer (bash)
  const artifactName = artifact?.name ?? 'optimal-acuity-linux-x64';
  if (isDirectRelease && artifact) {
    const oneLiner = `mkdir -p "$HOME/.local/bin" && curl -fSL "${artifact.downloadUrl}" -o "$HOME/.local/bin/optimal-acuity" && chmod +x "$HOME/.local/bin/optimal-acuity" && "$HOME/.local/bin/optimal-acuity" &`;
    const scriptContent = [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      'INSTALL_DIR="$HOME/.local/bin"',
      'TARGET="$INSTALL_DIR/optimal-acuity"',
      'mkdir -p "$INSTALL_DIR"',
      `echo "Downloading optimal acuity..."`,
      `curl -fSL "${artifact.downloadUrl}" -o "$TARGET.tmp"`,
      'chmod +x "$TARGET.tmp"',
      'mv -f "$TARGET.tmp" "$TARGET"',
      'echo "Installed to $TARGET"',
      'nohup "$TARGET" >/dev/null 2>&1 &',
      '',
    ].join('\n');
    return {
      shell: 'bash',
      filename: 'update-optimal-acuity.sh',
      oneLiner,
      scriptContent,
      artifactName,
    };
  }

  const runArg = runId ? `${runId}` : '';
  const ghDownload = runArg
    ? `gh run download ${runArg} -R ${GITHUB_REPO} -n ${artifactName} -D "$TMP"`
    : `gh run download -R ${GITHUB_REPO} -n ${artifactName} -D "$TMP"`;
  const oneLiner = `TMP=$(mktemp -d) && ${ghDownload} && mkdir -p "$HOME/.local/bin" && install -m 755 "$TMP"/optimal-acuity* "$HOME/.local/bin/optimal-acuity" && rm -rf "$TMP" && nohup "$HOME/.local/bin/optimal-acuity" >/dev/null 2>&1 &`;
  const scriptContent = [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'INSTALL_DIR="$HOME/.local/bin"',
    'TARGET="$INSTALL_DIR/optimal-acuity"',
    'TMP="$(mktemp -d)"',
    'trap \'rm -rf "$TMP"\' EXIT',
    'mkdir -p "$INSTALL_DIR"',
    'if ! command -v gh >/dev/null 2>&1; then',
    '  echo "GitHub CLI (gh) is required to download Actions artifacts. Install it from https://cli.github.com/"',
    '  exit 1',
    'fi',
    ghDownload,
    'BIN="$(find "$TMP" -type f -name "optimal-acuity*" | head -n 1)"',
    'if [ -z "$BIN" ]; then',
    '  echo "Binary not found inside artifact."',
    '  exit 1',
    'fi',
    'install -m 755 "$BIN" "$TARGET"',
    'echo "optimal acuity updated: $TARGET"',
    'nohup "$TARGET" >/dev/null 2>&1 &',
    '',
  ].join('\n');
  return {
    shell: 'bash',
    filename: 'update-optimal-acuity.sh',
    oneLiner,
    scriptContent,
    artifactName,
  };
}

export async function checkForGitHubUpdates(options?: {
  currentVersionKey?: string | null;
  dismissedVersionKey?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<UpdateCheckResult> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const currentVersionKey = options?.currentVersionKey ?? null;
  const dismissedVersionKey = options?.dismissedVersionKey ?? null;
  const checkedAt = Date.now();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const headers = { Accept: 'application/vnd.github+json' };
    const [releaseRes, runsRes] = await Promise.all([
      fetchFn(GITHUB_API_LATEST_RELEASE_URL, { headers, signal: controller.signal }).catch(() => null),
      fetchFn(GITHUB_API_RUNS_URL, { headers, signal: controller.signal }),
    ]);

    let latestRelease: UpdateVersionInfo | null = null;
    if (releaseRes && releaseRes.ok) {
      const releaseJson: unknown = await releaseRes.json();
      latestRelease = parseLatestRelease(releaseJson);
    }

    if (!runsRes.ok) {
      if (latestRelease) {
        const hasUpdate = isNewerVersion(latestRelease.versionKey, currentVersionKey, dismissedVersionKey);
        return {
          status: hasUpdate ? 'update_available' : 'up_to_date',
          currentVersionKey,
          latest: latestRelease,
          latestAttempt: null,
          checkedAt,
        };
      }
      return {
        status: 'offline',
        currentVersionKey,
        latest: null,
        latestAttempt: null,
        checkedAt,
        error: `GitHub API HTTP ${runsRes.status}`,
      };
    }

    const runsJson: unknown = await runsRes.json();
    const initialParsed = parseWorkflowRuns(runsJson);
    let latestActions = initialParsed.latestSuccess;

    // Fetch artifacts for the latest green Actions run if no GitHub Release overrides it
    if (!latestRelease && latestActions?.runId) {
      try {
        const artRes = await fetchFn(
          `https://api.github.com/repos/${GITHUB_REPO}/actions/runs/${latestActions.runId}/artifacts`,
          { headers, signal: controller.signal }
        );
        if (artRes.ok) {
          const artJson: unknown = await artRes.json();
          const artifacts = parseArtifactsList(artJson, latestActions.htmlUrl);
          latestActions = { ...latestActions, artifacts };
        }
      } catch {
        // Keep latestActions even if artifact metadata fails
      }
    }

    const latest = latestRelease ?? latestActions;
    if (!latest) {
      return {
        status: 'no_build',
        currentVersionKey,
        latest: null,
        latestAttempt: initialParsed.latestAttempt,
        checkedAt,
      };
    }

    const hasUpdate = isNewerVersion(latest.versionKey, currentVersionKey, dismissedVersionKey);
    return {
      status: hasUpdate ? 'update_available' : 'up_to_date',
      currentVersionKey,
      latest,
      latestAttempt: initialParsed.latestAttempt,
      checkedAt,
    };
  } catch (err) {
    return {
      status: 'offline',
      currentVersionKey,
      latest: null,
      latestAttempt: null,
      checkedAt,
      error: err instanceof Error ? err.message : 'Network error',
    };
  } finally {
    clearTimeout(timer);
  }
}
