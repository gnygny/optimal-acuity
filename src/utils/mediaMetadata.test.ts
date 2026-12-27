import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetItem } from '../types';
import {
  buildMediaSpecs,
  classifyResolutionTier,
  computeAspectRatioLabel,
  formatBitrate,
  parseAudioChannels,
  parseFrameRate,
} from './mediaMetadata';

const sampleAudio: AssetItem = {
  id: 'a-1',
  name: 'rain-on-tin.wav',
  ext: 'wav',
  kind: 'audio',
  sizeBytes: 8_920_000,
  durationSec: 29,
  bpm: 124,
  musicalKey: 'la mineur',
  rating: 4,
  tags: ['audio', 'ambiance', 'pluie'],
  folderId: 'f-audio',
  trashed: false,
  createdAt: Date.UTC(2026, 5, 1),
  lastUsedAt: Date.UTC(2026, 5, 10),
  notes: 'Enregistrement de terrain stéréo 24-bit / 48 kHz.',
  sha256: 'abc123',
  colors: [{ hex: '#2B5F56', coverage: 100 }],
  annotations: [],
  customFields: { sampleRate: '48 kHz / 24-bit' },
};

const sampleVideo: AssetItem = {
  id: 'v-1',
  name: 'cliff-tide-timelapse.mp4',
  ext: 'mp4',
  kind: 'video',
  sizeBytes: 18_450_000,
  width: 3840,
  height: 2160,
  durationSec: 42,
  rating: 5,
  tags: ['vidéo', '4k'],
  folderId: 'f-photo',
  trashed: false,
  createdAt: Date.UTC(2026, 5, 2),
  lastUsedAt: Date.UTC(2026, 5, 11),
  notes: 'Timelapse 4K 60 ips — marée descendante.',
  sha256: 'def456',
  colors: [{ hex: '#2E4354', coverage: 100 }],
  annotations: [],
  customFields: { codec: 'H.265 · 4K · 60 fps' },
};

test('formatBitrate computes Mbps and kbps accurately', () => {
  assert.equal(formatBitrate(8_920_000, 29), '2.46 Mbps');
  assert.equal(formatBitrate(500_000, 40), '100 kbps');
  assert.equal(formatBitrate(1000, 0), null);
});

test('computeAspectRatioLabel and classifyResolutionTier handle 4K 16:9', () => {
  assert.equal(computeAspectRatioLabel(3840, 2160), '16:9 (1.78:1)');
  assert.equal(computeAspectRatioLabel(1080, 1080), '1:1 (1.00:1)');
  assert.equal(classifyResolutionTier(3840, 2160), '4K UHD');
  assert.equal(classifyResolutionTier(1920, 1080), 'Full HD 1080p');
});

test('parseFrameRate and parseAudioChannels parse localized notes and customFields', () => {
  assert.equal(parseFrameRate(sampleVideo), 60);
  assert.equal(parseAudioChannels(sampleAudio, true), '2 canaux (Stéréo)');
  assert.equal(parseAudioChannels(sampleAudio, false), '2 channels (Stereo)');
});

test('buildMediaSpecs returns rich specs for audio and video without color palette entries', () => {
  const audioSpecs = buildMediaSpecs(sampleAudio, 'fr', 'Audio & 3D');
  const audioKeys = new Set(audioSpecs.map((s) => s.key));
  assert.ok(audioKeys.has('container'));
  assert.ok(audioKeys.has('duration'));
  assert.ok(audioKeys.has('bitrate'));
  assert.ok(audioKeys.has('sampleRate'));
  assert.ok(audioKeys.has('channels'));
  assert.ok(audioKeys.has('bpm'));
  assert.ok(audioKeys.has('musicalKey'));
  assert.ok(audioKeys.has('mime'));
  assert.ok(!audioKeys.has('palette'));

  const videoSpecs = buildMediaSpecs(sampleVideo, 'fr', 'Photo');
  const videoKeys = new Set(videoSpecs.map((s) => s.key));
  assert.ok(videoKeys.has('container'));
  assert.ok(videoKeys.has('codec'));
  assert.ok(videoKeys.has('resolution'));
  assert.ok(videoKeys.has('ratio'));
  assert.ok(videoKeys.has('megapixels'));
  assert.ok(videoKeys.has('fps'));
  assert.ok(videoKeys.has('frames'));
  assert.ok(videoKeys.has('bitrate'));
  assert.equal(videoSpecs.find((s) => s.key === 'frames')?.value, (2520).toLocaleString('fr-FR'));
});
