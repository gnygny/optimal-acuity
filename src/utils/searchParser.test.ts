import test from 'node:test';
import assert from 'node:assert/strict';
import {
  colorDistance,
  findDuplicateIds,
  matchingColorCoverage,
  matchesAssetQuery,
  parseByteSize,
  sanitizeUrl,
} from './searchParser';
import { parseEagleMetadataBatch, SAMPLE_EAGLE_JSON } from './eagleImport';
import {
  decryptVaultPayload,
  encryptVaultPayload,
  validateEnvelopeShape,
} from './cryptoVault';
import { buildLocalAiPlan } from './aiPlanner';
import { SEED_ASSETS } from '../data/seedLibrary';

const folderNames = {
  'f-editorial': 'Éditorial & Print',
  'f-photo': 'Photographie & RAW',
  'f-audio3d': 'Audio & 3D',
  'f-docs': 'Notes & Références',
};

test('parseByteSize handles KB/MB/GB and French units', () => {
  assert.equal(parseByteSize('5mb'), 5 * 1024 * 1024);
  assert.equal(parseByteSize('5mo'), 5 * 1024 * 1024);
  assert.equal(parseByteSize('2kb'), 2048);
  assert.equal(parseByteSize('invalid'), null);
});

test('matchesAssetQuery filters by rating, size, and negated tag', () => {
  const result = SEED_ASSETS.filter(
    (a) => !a.trashed && matchesAssetQuery(a, 'rating:>=4 size:<5mb -tag:brouillon', folderNames)
  );
  assert.ok(result.length >= 4);
  assert.ok(result.every((a) => a.rating >= 4));
  assert.ok(result.every((a) => a.sizeBytes < 5 * 1024 * 1024));
  assert.ok(result.every((a) => !a.tags.includes('brouillon')));
});

test('matchesAssetQuery supports OR expressions and OCR text', () => {
  const orRes = SEED_ASSETS.filter((a) => matchesAssetQuery(a, 'type:raw OR ext:glb', folderNames));
  assert.equal(orRes.length, 2);

  const ocrRes = SEED_ASSETS.filter((a) => matchesAssetQuery(a, 'ocr:"paris"', folderNames));
  assert.ok(ocrRes.some((a) => a.id === 'a-celadon-poster'));
});

test('color distance and minimum coverage matching behave accurately', () => {
  assert.equal(colorDistance('#2B5F56', '#2B5F56'), 0);
  const poster = SEED_ASSETS.find((a) => a.id === 'a-celadon-poster')!;
  const cov = matchingColorCoverage(poster, '#95A696');
  assert.ok(cov >= 50);
  assert.equal(
    matchesAssetQuery(poster, '', folderNames, { hex: '#95A696', minCoverage: 40 }),
    true
  );
  assert.equal(
    matchesAssetQuery(poster, '', folderNames, { hex: '#FF0000', minCoverage: 30 }),
    false
  );
});

test('findDuplicateIds flags identical SHA-256 assets', () => {
  const dups = findDuplicateIds(SEED_ASSETS);
  assert.ok(dups.has('a-dusk-sea'));
  assert.ok(dups.has('a-dusk-sea-dup'));
  assert.ok(!dups.has('a-celadon-poster'));
});

test('sanitizeUrl rejects dangerous schemes', () => {
  assert.equal(sanitizeUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeUrl('data:text/html,<script>'), undefined);
  assert.equal(sanitizeUrl('https://sooty.app/fr/'), 'https://sooty.app/fr/');
});

test('Eagle importer parses valid metadata without dropping valid fields', () => {
  const { items, skipped } = parseEagleMetadataBatch(SAMPLE_EAGLE_JSON);
  assert.equal(skipped, 0);
  assert.equal(items.length, 2);
  assert.equal(items[0].rating, 5);
  assert.ok(items[0].tags.includes('architecture'));
  assert.equal(items[1].kind, 'design');
});

test('AI planner generates safe preview plan without mutating assets', () => {
  const before = SEED_ASSETS.map((a) => [...a.tags]);
  const plan = buildLocalAiPlan('Ajoute le tag « bord-de-mer » aux photos de mer', SEED_ASSETS);
  assert.equal(plan.status, 'pending');
  assert.equal(plan.tagValue, 'bord-de-mer');
  assert.ok(plan.targetIds.includes('a-dusk-sea'));
  assert.deepEqual(
    SEED_ASSETS.map((a) => a.tags),
    before
  );
});

test('Zero-knowledge vault encrypts, validates, decrypts, and rejects wrong passphrase or tampering', async () => {
  const secretData = { note: 'Secret studio vault', count: 14 };
  const envelope = await encryptVaultPayload(secretData, 'correct-horse-battery');
  assert.equal(validateEnvelopeShape(envelope), true);
  assert.ok(!envelope.ciphertextBase64.includes('Secret studio vault'));

  const recovered = await decryptVaultPayload<typeof secretData>(envelope, 'correct-horse-battery');
  assert.deepEqual(recovered, secretData);

  await assert.rejects(() => decryptVaultPayload(envelope, 'wrong-passphrase-123'));

  const tampered = {
    ...envelope,
    ciphertextBase64: envelope.ciphertextBase64.slice(0, -2) + 'AA',
  };
  await assert.rejects(() => decryptVaultPayload(tampered, 'correct-horse-battery'));
});
