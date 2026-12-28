/**
 * Pure math helpers for the interactive audio waveform & live FFT spectrum.
 */

export function pointerXToRatio(clientX: number, rectLeft: number, rectWidth: number): number {
  if (!Number.isFinite(rectWidth) || rectWidth <= 0) return 0;
  const raw = (clientX - rectLeft) / rectWidth;
  return Math.max(0, Math.min(1, raw));
}

export function buildEnvelopeBars(seed: string, count = 72): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const phaseA = (hash & 0xff) / 255 * Math.PI * 2;
  const phaseB = ((hash >> 8) & 0xff) / 255 * Math.PI * 2;

  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    const swell = 0.42 + 0.58 * Math.sin(u * Math.PI);
    const macro = Math.abs(Math.sin(u * 9.5 + phaseA) * 0.52 + Math.cos(u * 23.0 + phaseB) * 0.28);
    const micro = Math.abs(Math.sin(u * 51.0 + phaseA * 1.7)) * 0.24;
    const amp = Math.min(0.98, Math.max(0.14, (0.2 + macro + micro) * swell));
    bars.push(Number(amp.toFixed(3)));
  }
  return bars;
}

export function binToFrequencyHz(binIndex: number, totalBins: number, sampleRate = 48000): number {
  if (totalBins <= 0) return 0;
  // Map display bins logarithmically across 30 Hz – 16 kHz (perceptual audio range)
  const minHz = 30;
  const maxHz = Math.min(16000, sampleRate / 2);
  const ratio = Math.max(0, Math.min(1, binIndex / Math.max(1, totalBins - 1)));
  return Math.round(minHz * Math.pow(maxHz / minHz, ratio));
}

export function sampleLogFrequencyBins(
  fftBytes: Uint8Array,
  outputBins: number,
  sampleRate = 48000
): Float32Array {
  const out = new Float32Array(outputBins);
  if (fftBytes.length === 0 || outputBins <= 0) return out;
  const nyquist = sampleRate / 2;
  const minHz = 30;
  const maxHz = Math.min(16000, nyquist);

  for (let i = 0; i < outputBins; i++) {
    const f0 = minHz * Math.pow(maxHz / minHz, i / outputBins);
    const f1 = minHz * Math.pow(maxHz / minHz, (i + 1) / outputBins);
    const b0 = Math.max(0, Math.min(fftBytes.length - 1, Math.floor((f0 / nyquist) * fftBytes.length)));
    const b1 = Math.max(b0 + 1, Math.min(fftBytes.length, Math.ceil((f1 / nyquist) * fftBytes.length)));
    let sum = 0;
    let peak = 0;
    for (let b = b0; b < b1; b++) {
      const v = fftBytes[b] / 255;
      sum += v;
      if (v > peak) peak = v;
    }
    const avg = sum / Math.max(1, b1 - b0);
    // Blend peak & mean for responsive yet smooth visual energy
    out[i] = Math.min(1, avg * 0.45 + peak * 0.55);
  }
  return out;
}

export function computePeakMetrics(
  fftBytes: Uint8Array,
  sampleRate = 48000
): { peakHz: number; dbFs: number } {
  if (fftBytes.length === 0) return { peakHz: 0, dbFs: -60 };
  let maxVal = 0;
  let maxIdx = 0;
  let sumSq = 0;
  for (let i = 0; i < fftBytes.length; i++) {
    const norm = fftBytes[i] / 255;
    sumSq += norm * norm;
    if (norm > maxVal) {
      maxVal = norm;
      maxIdx = i;
    }
  }
  const rms = Math.sqrt(sumSq / fftBytes.length);
  const dbFs = rms <= 0.001 ? -60 : Math.max(-60, Math.round(20 * Math.log10(rms)));
  const nyquist = sampleRate / 2;
  const peakHz = maxVal < 0.03 ? 0 : Math.round((maxIdx / fftBytes.length) * nyquist);
  return { peakHz, dbFs };
}

export interface CardSpectrumData {
  bars: number[];
  peakHolds: number[];
  curvePath: string;
  areaPath: string;
  baselineY: number;
  viewWidth: number;
  viewHeight: number;
}

/**
 * Generates deterministic, perceptually shaped frequency spectrum geometry
 * for audio item cards (strong sub/mid energy, articulated harmonics, air roll-off).
 */
export function buildCardSpectrumData(
  seed: string,
  barCount = 52,
  viewWidth = 312,
  viewHeight = 104
): CardSpectrumData {
  const safeCount = Math.max(8, Math.floor(barCount));
  const baselineY = Math.round(viewHeight * 0.72);
  const maxBarH = baselineY - 12;

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const p1 = ((hash & 0xff) / 255) * Math.PI * 2;
  const p2 = (((hash >> 8) & 0xff) / 255) * Math.PI * 2;
  const p3 = (((hash >> 16) & 0xff) / 255) * Math.PI * 2;

  const bars: number[] = [];
  const peakHolds: number[] = [];

  for (let i = 0; i < safeCount; i++) {
    const u = i / Math.max(1, safeCount - 1);
    // Natural spectral tilt: rich low-mids tapering smoothly toward 16 kHz
    const tilt = 0.72 + 0.36 * Math.exp(-Math.pow((u - 0.24) / 0.26, 2)) - 0.34 * Math.pow(u, 1.35);
    const fundamental = 0.32 + 0.44 * Math.abs(Math.sin(u * 8.2 + p1) * 0.65 + Math.cos(u * 17.5 + p2) * 0.35);
    const formant = 0.22 * Math.exp(-Math.pow((u - (0.52 + 0.12 * Math.sin(p3))) / 0.14, 2));
    const ripple = 0.16 * Math.abs(Math.sin(u * 39 + p2 * 1.4));
    const amp = Math.max(0.1, Math.min(0.96, (fundamental + formant + ripple) * tilt));
    bars.push(Number(amp.toFixed(3)));

    const capLift = 0.05 + 0.06 * Math.abs(Math.cos(u * 27 + p3));
    peakHolds.push(Number(Math.min(0.99, amp + capLift).toFixed(3)));
  }

  // Smooth points along the bar crests using midpoint quadratic Bezier segments
  const stepX = viewWidth / safeCount;
  const pts = bars.map((val, i) => ({
    x: (i + 0.5) * stepX,
    y: baselineY - val * maxBarH,
  }));

  let curvePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    curvePath += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  curvePath += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  const areaPath = `${curvePath} L ${viewWidth.toFixed(1)} ${baselineY.toFixed(1)} L 0 ${baselineY.toFixed(1)} Z`;

  return {
    bars,
    peakHolds,
    curvePath,
    areaPath,
    baselineY,
    viewWidth,
    viewHeight,
  };
}

