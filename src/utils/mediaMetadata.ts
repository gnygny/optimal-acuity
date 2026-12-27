import type { AssetItem } from '../types';
import { formatBytes } from './searchParser';
import { formatMediaTime } from './mediaTime';

export interface MediaSpecEntry {
  key: string;
  label: string;
  value: string;
}

const AUDIO_CONTAINER_MAP: Record<string, string> = {
  wav: 'WAV (RIFF / PCM)',
  wave: 'WAV (RIFF / PCM)',
  flac: 'FLAC (Lossless)',
  mp3: 'MP3 (MPEG-1 Layer III)',
  m4a: 'M4A (MPEG-4 Audio)',
  aac: 'AAC (ADTS)',
  ogg: 'OGG Vorbis / Opus',
  opus: 'Opus',
  aiff: 'AIFF (Uncompressed)',
  aif: 'AIFF (Uncompressed)',
  wma: 'WMA',
};

const VIDEO_CONTAINER_MAP: Record<string, string> = {
  mp4: 'MP4 (ISO BMFF)',
  m4v: 'M4V (MPEG-4 Video)',
  mov: 'MOV (QuickTime)',
  webm: 'WebM (VP9 / AV1)',
  mkv: 'MKV (Matroska)',
  avi: 'AVI (RIFF)',
  ogv: 'OGV (Ogg Theora)',
};

const AUDIO_MIME_MAP: Record<string, string> = {
  wav: 'audio/wav',
  wave: 'audio/wav',
  flac: 'audio/flac',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  aiff: 'audio/aiff',
  aif: 'audio/aiff',
};

const VIDEO_MIME_MAP: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  ogv: 'video/ogg',
};

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatBitrate(sizeBytes: number, durationSec?: number): string | null {
  if (!durationSec || durationSec <= 0 || sizeBytes <= 0) return null;
  const bitsPerSec = (sizeBytes * 8) / durationSec;
  if (bitsPerSec >= 1_000_000) {
    return `${(bitsPerSec / 1_000_000).toFixed(2)} Mbps`;
  }
  return `${Math.round(bitsPerSec / 1_000)} kbps`;
}

export function computeAspectRatioLabel(width?: number, height?: number): string | null {
  if (!width || !height || width <= 0 || height <= 0) return null;
  const d = gcd(width, height);
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  const decimal = (width / height).toFixed(2);
  return `${rw}:${rh} (${decimal}:1)`;
}

export function classifyResolutionTier(width?: number, height?: number): string | null {
  if (!width || !height) return null;
  const maxDim = Math.max(width, height);
  if (maxDim >= 7680) return '8K UHD';
  if (maxDim >= 3840) return '4K UHD';
  if (maxDim >= 2560) return 'QHD 1440p';
  if (maxDim >= 1920) return 'Full HD 1080p';
  if (maxDim >= 1280) return 'HD 720p';
  return 'SD';
}

export function parseFrameRate(asset: AssetItem): number | null {
  const candidates = [asset.customFields.fps, asset.customFields.codec, asset.notes];
  for (const text of candidates) {
    if (!text) continue;
    const match = text.match(/(\d+(?:[.,]\d+)?)\s*(?:fps|ips|i\/s)/i);
    if (match) {
      const value = Number(match[1].replace(',', '.'));
      if (Number.isFinite(value) && value > 0 && value <= 480) return value;
    }
  }
  return null;
}

export function parseAudioChannels(asset: AssetItem, isFr: boolean): string | null {
  if (asset.customFields.channels) return asset.customFields.channels;
  const haystack = `${asset.notes} ${Object.values(asset.customFields).join(' ')}`.toLowerCase();
  if (/5\.1|surround/.test(haystack)) return isFr ? '6 canaux (5.1)' : '6 channels (5.1)';
  if (/st[eé]r[eé]o|stereo|2ch/.test(haystack)) return isFr ? '2 canaux (Stéréo)' : '2 channels (Stereo)';
  if (/\bmono\b|1ch/.test(haystack)) return isFr ? '1 canal (Mono)' : '1 channel (Mono)';
  return null;
}

export function parseSampleRate(asset: AssetItem): string | null {
  if (asset.customFields.sampleRate) return asset.customFields.sampleRate;
  const match = asset.notes.match(/(\d+(?:[.,]\d+)?\s*kHz(?:\s*\/\s*\d+-bit)?|\d+-bit\s*\/\s*\d+(?:[.,]\d+)?\s*kHz)/i);
  return match ? match[1] : null;
}

function formatDateValue(timestamp: number, localeTag: string): string {
  try {
    return new Intl.DateTimeFormat(localeTag, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

/**
 * Builds exhaustive technical metadata entries for audio and video assets
 * so the inspector surfaces maximum information instead of a color palette.
 */
export function buildMediaSpecs(
  asset: AssetItem,
  locale: string,
  folderName: string
): MediaSpecEntry[] {
  const isFr = locale === 'fr';
  const localeTag = isFr ? 'fr-FR' : 'en-US';
  const ext = asset.ext.toLowerCase();
  const entries: MediaSpecEntry[] = [];

  const push = (key: string, label: string, value: string | null | undefined) => {
    if (value && value.trim().length > 0) {
      entries.push({ key, label, value });
    }
  };

  if (asset.kind === 'audio') {
    push('container', isFr ? 'Conteneur' : 'Container', AUDIO_CONTAINER_MAP[ext] ?? ext.toUpperCase());
    push(
      'mime',
      'MIME',
      asset.customFields.mime || AUDIO_MIME_MAP[ext] || `audio/${ext}`
    );
    push(
      'duration',
      isFr ? 'Durée' : 'Duration',
      asset.durationSec
        ? `${formatMediaTime(asset.durationSec)} (${asset.durationSec.toFixed(1)} s)`
        : isFr
          ? 'Inconnue'
          : 'Unknown'
    );
    push(
      'size',
      isFr ? 'Taille' : 'File size',
      `${formatBytes(asset.sizeBytes)} (${asset.sizeBytes.toLocaleString(localeTag)} o)`
    );
    push(
      'bitrate',
      isFr ? 'Débit estimé' : 'Est. bitrate',
      formatBitrate(asset.sizeBytes, asset.durationSec)
    );
    push(
      'sampleRate',
      isFr ? 'Échantillonnage' : 'Sample rate',
      parseSampleRate(asset)
    );
    push(
      'channels',
      isFr ? 'Canaux' : 'Channels',
      parseAudioChannels(asset, isFr)
    );
    push('bpm', 'Tempo', asset.bpm ? `${asset.bpm} BPM` : undefined);
    push('bpmVerified', isFr ? 'BPM vérifié' : 'Verified BPM', asset.customFields.bpmVerified);
    push('musicalKey', isFr ? 'Tonalité' : 'Key', asset.musicalKey);
  } else if (asset.kind === 'video') {
    push('container', isFr ? 'Conteneur' : 'Container', VIDEO_CONTAINER_MAP[ext] ?? ext.toUpperCase());
    push('codec', 'Codec', asset.customFields.codec);
    push(
      'mime',
      'MIME',
      asset.customFields.mime || VIDEO_MIME_MAP[ext] || `video/${ext}`
    );
    if (asset.width && asset.height) {
      const tier = classifyResolutionTier(asset.width, asset.height);
      push(
        'resolution',
        isFr ? 'Résolution' : 'Resolution',
        tier ? `${asset.width} × ${asset.height} px (${tier})` : `${asset.width} × ${asset.height} px`
      );
      push('ratio', isFr ? 'Ratio d’aspect' : 'Aspect ratio', computeAspectRatioLabel(asset.width, asset.height));
      const mp = (asset.width * asset.height) / 1_000_000;
      push('megapixels', isFr ? 'Définition' : 'Frame pixels', `${mp.toFixed(2)} MP`);
    }
    const fps = parseFrameRate(asset);
    push('fps', isFr ? 'Cadence' : 'Frame rate', fps ? `${fps} fps` : undefined);
    push(
      'duration',
      isFr ? 'Durée' : 'Duration',
      asset.durationSec
        ? `${formatMediaTime(asset.durationSec)} (${asset.durationSec.toFixed(1)} s)`
        : isFr
          ? 'Inconnue'
          : 'Unknown'
    );
    if (fps && asset.durationSec) {
      const totalFrames = Math.round(fps * asset.durationSec);
      push(
        'frames',
        isFr ? 'Images (est.)' : 'Est. frames',
        `${totalFrames.toLocaleString(localeTag)}`
      );
    }
    push(
      'size',
      isFr ? 'Taille' : 'File size',
      `${formatBytes(asset.sizeBytes)} (${asset.sizeBytes.toLocaleString(localeTag)} o)`
    );
    push(
      'bitrate',
      isFr ? 'Débit estimé' : 'Est. bitrate',
      formatBitrate(asset.sizeBytes, asset.durationSec)
    );
    push('channels', isFr ? 'Piste audio' : 'Audio track', parseAudioChannels(asset, isFr));
  }

  push('folder', isFr ? 'Dossier' : 'Folder', folderName);
  push(
    'rating',
    isFr ? 'Note' : 'Rating',
    asset.rating > 0 ? `${asset.rating} / 5` : isFr ? 'Non noté' : 'Unrated'
  );
  push('tagsCount', 'Tags', String(asset.tags.length));
  push('createdAt', isFr ? 'Ajouté le' : 'Created', formatDateValue(asset.createdAt, localeTag));
  push('lastUsedAt', isFr ? 'Dernier accès' : 'Last used', formatDateValue(asset.lastUsedAt, localeTag));

  // Include any remaining custom metadata fields not already surfaced above
  const consumedKeys = new Set([
    'mime',
    'sampleRate',
    'channels',
    'codec',
    'fps',
    'bpmVerified',
  ]);
  for (const [k, v] of Object.entries(asset.customFields)) {
    if (!consumedKeys.has(k) && v) {
      push(`custom-${k}`, k, v);
    }
  }

  return entries;
}
