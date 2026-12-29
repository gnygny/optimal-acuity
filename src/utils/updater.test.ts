import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GITHUB_REPO,
  buildInstallInstructions,
  checkForGitHubUpdates,
  classifyArtifactPlatform,
  detectClientPlatform,
  isNewerVersion,
  isSafeGitHubUrl,
  parseLatestRelease,
  parseWorkflowRuns,
  sanitizeUpdaterPrefs,
} from './updater.ts';

test('detectClientPlatform identifies Windows, Linux, macOS, and Android safely', () => {
  assert.equal(detectClientPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32'), 'windows');
  assert.equal(detectClientPlatform('Mozilla/5.0 (X11; Linux x86_64)', 'Linux x86_64'), 'linux');
  assert.equal(detectClientPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', 'MacIntel'), 'macos');
  assert.equal(detectClientPlatform('Mozilla/5.0 (Linux; Android 14)', 'Linux armv8l'), 'other');
});

test('classifyArtifactPlatform maps binary artifact names to OS targets', () => {
  assert.equal(classifyArtifactPlatform('optimal-acuity-windows-x64.exe'), 'windows');
  assert.equal(classifyArtifactPlatform('optimal-acuity-linux-x64'), 'linux');
  assert.equal(classifyArtifactPlatform('optimal-acuity-x86_64.AppImage'), 'linux');
  assert.equal(classifyArtifactPlatform('optimal-acuity-setup.msi'), 'windows');
  assert.equal(classifyArtifactPlatform('optimal-acuity.dmg'), 'macos');
});

test('isSafeGitHubUrl allows only HTTPS URLs on gnygny/optimal-acuity or githubusercontent', () => {
  assert.equal(isSafeGitHubUrl(`https://github.com/${GITHUB_REPO}/actions`), true);
  assert.equal(isSafeGitHubUrl(`https://github.com/${GITHUB_REPO}/actions/runs/12345`), true);
  assert.equal(isSafeGitHubUrl('https://objects.githubusercontent.com/release/bin'), true);
  assert.equal(isSafeGitHubUrl(`http://github.com/${GITHUB_REPO}/actions`), false);
  assert.equal(isSafeGitHubUrl('https://evil.example.com/gnygny/optimal-acuity'), false);
  assert.equal(isSafeGitHubUrl('javascript:alert(1)'), false);
});

test('parseWorkflowRuns selects latest completed success run and tracks latest attempt', () => {
  const payload = {
    workflow_runs: [
      {
        id: 202,
        run_number: 5,
        status: 'in_progress',
        conclusion: null,
        display_title: 'WIP build',
        head_sha: 'aaaaaaa111',
        created_at: '2026-12-28T10:00:00Z',
        html_url: `https://github.com/${GITHUB_REPO}/actions/runs/202`,
      },
      {
        id: 101,
        run_number: 4,
        status: 'completed',
        conclusion: 'success',
        display_title: 'Release green build',
        head_sha: 'bbbbbbb222',
        created_at: '2026-12-27T09:00:00Z',
        updated_at: '2026-12-27T09:04:00Z',
        html_url: `https://github.com/${GITHUB_REPO}/actions/runs/101`,
      },
    ],
  };

  const parsed = parseWorkflowRuns(payload);
  assert.equal(parsed.latestAttempt?.runNumber, 5);
  assert.equal(parsed.latestAttempt?.status, 'in_progress');
  assert.equal(parsed.latestSuccess?.runNumber, 4);
  assert.equal(parsed.latestSuccess?.versionKey, 'actions-4-bbbbbbb');
  assert.equal(parsed.latestSuccess?.commitSha, 'bbbbbbb');
});

test('parseLatestRelease skips drafts and parses valid assets', () => {
  assert.equal(parseLatestRelease({ tag_name: 'v0.2.0', draft: true }), null);
  const rel = parseLatestRelease({
    tag_name: 'v0.2.0',
    name: 'Optimal Acuity 0.2.0',
    html_url: `https://github.com/${GITHUB_REPO}/releases/tag/v0.2.0`,
    published_at: '2026-12-28T12:00:00Z',
    assets: [
      {
        id: 1,
        name: 'optimal-acuity-linux-x64',
        size: 123456,
        browser_download_url: `https://github.com/${GITHUB_REPO}/releases/download/v0.2.0/optimal-acuity-linux-x64`,
      },
      {
        id: 2,
        name: 'evil.exe',
        size: 100,
        browser_download_url: 'https://evil.example.com/evil.exe',
      },
    ],
  });
  assert.equal(rel?.versionKey, 'release-v0.2.0');
  assert.equal(rel?.artifacts.length, 1);
  assert.equal(rel?.artifacts[0].platform, 'linux');
  assert.equal(rel?.artifacts[0].requiresGitHubAuth, false);
});

test('isNewerVersion respects installed and dismissed version keys', () => {
  assert.equal(isNewerVersion('actions-4-abc', null, null), true);
  assert.equal(isNewerVersion('actions-4-abc', 'actions-4-abc', null), false);
  assert.equal(isNewerVersion('actions-4-abc', 'actions-3-def', 'actions-4-abc'), false);
  assert.equal(isNewerVersion('actions-5-xyz', 'actions-4-abc', 'actions-4-abc'), true);
});

test('buildInstallInstructions outputs fluid Linux bash and Windows powershell commands', () => {
  const version = {
    versionKey: 'release-v1.0.0',
    label: 'v1.0.0',
    title: 'v1.0.0',
    publishedAt: '2026-12-28T00:00:00Z',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.0`,
    source: 'release' as const,
    artifacts: [
      {
        id: '1',
        name: 'optimal-acuity-linux-x64',
        platform: 'linux' as const,
        sizeBytes: 5000,
        downloadUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.0/optimal-acuity-linux-x64`,
        requiresGitHubAuth: false,
      },
      {
        id: '2',
        name: 'optimal-acuity-windows-x64.exe',
        platform: 'windows' as const,
        sizeBytes: 6000,
        downloadUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.0/optimal-acuity-windows-x64.exe`,
        requiresGitHubAuth: false,
      },
    ],
  };

  const linux = buildInstallInstructions('linux', version);
  assert.equal(linux.shell, 'bash');
  assert.match(linux.oneLiner, /chmod \+x/);
  assert.match(linux.oneLiner, /\.local\/bin\/optimal-acuity/);

  const win = buildInstallInstructions('windows', version);
  assert.equal(win.shell, 'powershell');
  assert.match(win.oneLiner, /LOCALAPPDATA/);
  assert.match(win.oneLiner, /Unblock-File/);
});

test('checkForGitHubUpdates handles successful actions run and sanitizeUpdaterPrefs clamps invalid values', async () => {
  const prefs = sanitizeUpdaterPrefs({ autoCheck: false, installedVersionKey: '  ', lastCheckedAt: -5 });
  assert.equal(prefs.autoCheck, false);
  assert.equal(prefs.installedVersionKey, null);
  assert.equal(prefs.lastCheckedAt, 0);

  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('/releases')) {
      return new Response('[]', { status: 200 });
    }
    if (url.includes('/artifacts')) {
      return new Response(
        JSON.stringify({
          artifacts: [
            { id: 10, name: 'optimal-acuity-linux-x64', size_in_bytes: 99999, expired: false },
            { id: 11, name: 'optimal-acuity-windows-x64.exe', size_in_bytes: 88888, expired: false },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        workflow_runs: [
          {
            id: 777,
            run_number: 3,
            status: 'completed',
            conclusion: 'success',
            display_title: 'Fix rustfmt',
            head_sha: '1234567abcdef',
            created_at: '2026-12-28T01:00:00Z',
            updated_at: '2026-12-28T01:05:00Z',
            html_url: `https://github.com/${GITHUB_REPO}/actions/runs/777`,
          },
        ],
      }),
      { status: 200 }
    );
  };

  const result = await checkForGitHubUpdates({
    currentVersionKey: 'actions-2-old',
    fetchImpl: mockFetch,
  });
  assert.equal(result.status, 'update_available');
  assert.equal(result.latest?.runNumber, 3);
  assert.equal(result.latest?.artifacts.length, 2);
});
