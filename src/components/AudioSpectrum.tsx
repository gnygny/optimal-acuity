import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildEnvelopeBars,
  computePeakMetrics,
  pointerXToRatio,
  sampleLogFrequencyBins,
} from '../utils/audioSpectrum';
import { formatMediaTime } from '../utils/mediaTime';

export type SpectrumMode = 'hybrid' | 'spectrum' | 'waveform';

interface AudioSpectrumProps {
  assetId: string;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  mode: SpectrumMode;
  onSeekRatio: (ratio: number) => void;
}

const BIN_COUNT = 64;

export const AudioSpectrum: React.FC<AudioSpectrumProps> = ({
  assetId,
  duration,
  currentTime,
  isPlaying,
  analyserRef,
  mode,
  onSeekRatio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const peaksRef = useRef<Float32Array>(new Float32Array(BIN_COUNT));
  const smoothRef = useRef<Float32Array>(new Float32Array(BIN_COUNT));
  const draggingRef = useRef(false);
  const pointerSeekTsRef = useRef(0);
  const simPhaseRef = useRef(0);

  // Keep latest reactive values in refs so the 60fps loop never tears down on ticks or hover
  const stateRef = useRef({
    currentTime,
    duration,
    isPlaying,
    mode,
    hoverRatio: null as number | null,
    envelope: [] as number[],
  });

  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [metrics, setMetrics] = useState<{ peakHz: number; dbFs: number }>({
    peakHz: 0,
    dbFs: -60,
  });

  const envelope = useMemo(() => buildEnvelopeBars(assetId, BIN_COUNT), [assetId]);

  stateRef.current.currentTime = currentTime;
  stateRef.current.duration = duration;
  stateRef.current.isPlaying = isPlaying;
  stateRef.current.mode = mode;
  stateRef.current.hoverRatio = hoverRatio;
  stateRef.current.envelope = envelope;

  const ratioFromEvent = (clientX: number): number => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return pointerXToRatio(clientX, rect.left, rect.width);
  };

  useEffect(() => {
    let raf = 0;
    let frameCount = 0;
    let fftBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));

    const draw = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        raf = requestAnimationFrame(draw);
        return;
      }

      const {
        currentTime: curT,
        duration: dur,
        isPlaying: playing,
        mode: viewMode,
        hoverRatio: hovR,
        envelope: env,
      } = stateRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(200, Math.floor(container.clientWidth));
      const cssH = 136;

      if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
        canvas.width = cssW * dpr;
        canvas.height = cssH * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        raf = requestAnimationFrame(draw);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      const isDark = document.documentElement.classList.contains('dark');
      const rootStyle = getComputedStyle(document.documentElement);
      const playedColor = rootStyle.getPropertyValue('--theme-accent').trim() || (isDark ? '#6CB3A4' : '#2B5F56');
      const playedBright = rootStyle.getPropertyValue('--theme-accent-hover').trim() || (isDark ? '#89CFC0' : '#3C7F73');
      const accentRgb = rootStyle.getPropertyValue('--theme-accent-rgb').trim() || (isDark ? '108, 179, 164' : '43, 95, 86');
      const playedSoft = isDark ? `rgba(${accentRgb}, 0.24)` : `rgba(${accentRgb}, 0.16)`;
      const futureColor = isDark ? 'rgba(113, 113, 122, 0.42)' : 'rgba(168, 162, 152, 0.50)';
      const peakCapColor = isDark ? '#E3B478' : '#C27A3A';
      const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(28,27,24,0.06)';
      const playheadColor = isDark ? '#F4F4F5' : '#1C1B18';

      // Horizontal archival dB reference hairlines
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      for (const frac of [0.22, 0.5, 0.78]) {
        const y = Math.round(cssH * frac) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();
      }

      // Subtle vertical quarter tick marks along bottom edge
      for (const frac of [0.25, 0.5, 0.75]) {
        const tx = Math.round(cssW * frac) + 0.5;
        ctx.beginPath();
        ctx.moveTo(tx, cssH - 6);
        ctx.lineTo(tx, cssH);
        ctx.stroke();
      }

      const progress = dur > 0 ? Math.max(0, Math.min(1, curT / dur)) : 0;
      const playheadX = progress * cssW;

      // Read live FFT bins from Web Audio AnalyserNode
      const analyser = analyserRef.current;
      let displayBins = new Float32Array(BIN_COUNT);
      let hasLiveSignal = false;

      if (analyser && playing) {
        if (fftBuf.length !== analyser.frequencyBinCount) {
          fftBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteFrequencyData(fftBuf);
        let sum = 0;
        for (let i = 0; i < fftBuf.length; i++) sum += fftBuf[i];
        if (sum > 20) {
          hasLiveSignal = true;
          const rawBins = sampleLogFrequencyBins(fftBuf, BIN_COUNT, analyser.context.sampleRate);
          // Apply gentle perceptual contrast & harmonic modulation so peaks pop cleanly
          simPhaseRef.current += 0.09;
          for (let i = 0; i < BIN_COUNT; i++) {
            const u = i / (BIN_COUNT - 1);
            // Subtle high-frequency tilt compensation (-3dB/oct floor correction)
            const tilt = 0.78 + u * 0.42;
            const shaped = Math.pow(Math.min(1, rawBins[i] * tilt), 1.45);
            // Combine with gentle envelope motion so ambient textures stay expressive
            const ripple = 0.86 + 0.14 * Math.sin(u * 14 - simPhaseRef.current * 1.4);
            displayBins[i] = Math.min(0.96, shaped * ripple);
          }
          if (frameCount % 8 === 0) {
            setMetrics(computePeakMetrics(fftBuf, analyser.context.sampleRate));
          }
        }
      }

      if (playing && !hasLiveSignal) {
        // Expressive harmonic envelope fallback if AudioContext is suspended
        simPhaseRef.current += 0.09;
        for (let i = 0; i < BIN_COUNT; i++) {
          const u = i / BIN_COUNT;
          const wave =
            0.42 +
            0.34 * Math.sin(u * 13 - simPhaseRef.current * 1.55) +
            0.24 * Math.cos(u * 29 + simPhaseRef.current * 2.2);
          displayBins[i] = Math.max(0.05, Math.min(0.94, (env[i] ?? 0.5) * wave));
        }
      }

      // Smooth attack/decay + falling peak-hold caps
      for (let i = 0; i < BIN_COUNT; i++) {
        const target = playing ? displayBins[i] : (env[i] ?? 0.3) * 0.24;
        const rate = target > smoothRef.current[i] ? 0.38 : 0.16;
        smoothRef.current[i] = smoothRef.current[i] * (1 - rate) + target * rate;
        if (smoothRef.current[i] >= peaksRef.current[i]) {
          peaksRef.current[i] = smoothRef.current[i];
        } else {
          peaksRef.current[i] = Math.max(smoothRef.current[i], peaksRef.current[i] - 0.008);
        }
      }

      const gap = 2;
      const barW = Math.max(1.5, (cssW - gap * (BIN_COUNT - 1)) / BIN_COUNT);
      const midY = cssH / 2;

      // Layer 1: Mirrored archival waveform envelope
      if (viewMode === 'waveform' || viewMode === 'hybrid') {
        for (let i = 0; i < BIN_COUNT; i++) {
          const x = i * (barW + gap);
          const isPlayed = x + barW * 0.5 <= playheadX;
          const eVal = env[i] ?? 0.3;
          const amp = eVal * (viewMode === 'waveform' ? cssH * 0.42 : cssH * 0.32);
          ctx.fillStyle =
            viewMode === 'hybrid'
              ? isPlayed
                ? playedSoft
                : isDark
                ? 'rgba(113,113,122,0.22)'
                : 'rgba(168,162,152,0.28)'
              : isPlayed
              ? playedColor
              : futureColor;

          ctx.beginPath();
          ctx.roundRect(x, midY - amp, barW, amp * 2, Math.min(2, barW / 2));
          ctx.fill();
        }
      }

      // Layer 2: Evolved bottom-anchored FFT spectrum + glowing spline crest + amber peak-hold caps
      if (viewMode === 'spectrum' || viewMode === 'hybrid') {
        const specH = cssH - 26;
        const baseY = cssH - 7;

        // Smooth spectral area gradient
        const grad = ctx.createLinearGradient(0, baseY - specH, 0, baseY);
        grad.addColorStop(0, isDark ? 'rgba(108, 179, 164, 0.38)' : 'rgba(43, 95, 86, 0.32)');
        grad.addColorStop(1, isDark ? 'rgba(108, 179, 164, 0.02)' : 'rgba(43, 95, 86, 0.02)');

        ctx.beginPath();
        ctx.moveTo(0, baseY);
        for (let i = 0; i < BIN_COUNT; i++) {
          const x = i * (barW + gap) + barW / 2;
          const y = baseY - smoothRef.current[i] * specH;
          if (i === 0) {
            ctx.lineTo(x, y);
          } else {
            const prevX = (i - 1) * (barW + gap) + barW / 2;
            const prevY = baseY - smoothRef.current[i - 1] * specH;
            ctx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
          }
        }
        ctx.lineTo(cssW, baseY);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp continuous crest line tracing spectral energy
        ctx.beginPath();
        for (let i = 0; i < BIN_COUNT; i++) {
          const x = i * (barW + gap) + barW / 2;
          const y = baseY - smoothRef.current[i] * specH;
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            const prevX = (i - 1) * (barW + gap) + barW / 2;
            const prevY = baseY - smoothRef.current[i - 1] * specH;
            ctx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
          }
        }
        ctx.strokeStyle = playing ? playedBright : isDark ? 'rgba(108,179,164,0.45)' : 'rgba(43,95,86,0.4)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Individual frequency bars & falling amber peak-hold caps
        for (let i = 0; i < BIN_COUNT; i++) {
          const x = i * (barW + gap);
          const isPlayed = x + barW * 0.5 <= playheadX;
          const h = Math.max(2, smoothRef.current[i] * specH);
          const y = baseY - h;

          if (isPlayed) {
            const bg = ctx.createLinearGradient(0, y, 0, baseY);
            bg.addColorStop(0, playedBright);
            bg.addColorStop(1, playedColor);
            ctx.fillStyle = bg;
          } else {
            ctx.fillStyle = futureColor;
          }
          ctx.beginPath();
          ctx.roundRect(x, y, barW, h, Math.min(2, barW / 2));
          ctx.fill();

          if (peaksRef.current[i] > 0.06 && playing) {
            const capY = Math.max(5, baseY - peaksRef.current[i] * specH - 3);
            ctx.fillStyle = peakCapColor;
            ctx.fillRect(x, capY, barW, 2);
          }
        }
      }

      // Layer 3: Hover guide hairline
      if (hovR !== null) {
        const hx = Math.round(hovR * cssW) + 0.5;
        ctx.strokeStyle = isDark ? 'rgba(227, 180, 120, 0.78)' : 'rgba(194, 122, 58, 0.7)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.lineTo(hx, cssH);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Layer 4: Crisp active playhead + bead
      const px = Math.round(playheadX) + 0.5;
      ctx.strokeStyle = playheadColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, 6);
      ctx.lineTo(px, cssH - 2);
      ctx.stroke();

      ctx.fillStyle = playedColor;
      ctx.beginPath();
      ctx.arc(px, 6, 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      frameCount += 1;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [assetId, analyserRef]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const step = e.shiftKey ? 5 : 2;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeekRatio(Math.min(1, (currentTime + step) / duration));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeekRatio(Math.max(0, (currentTime - step) / duration));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeekRatio(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeekRatio(1);
    }
  };

  const hoverTime = hoverRatio !== null ? hoverRatio * duration : null;

  return (
    <div className="space-y-1.5">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Audio spectrum seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        data-testid="audio-spectrum"
        onKeyDown={handleKeyDown}
        onPointerDown={(e) => {
          draggingRef.current = true;
          pointerSeekTsRef.current = Date.now();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic or non-capturable pointer events still seek normally
          }
          onSeekRatio(ratioFromEvent(e.clientX));
        }}
        onPointerMove={(e) => {
          const r = ratioFromEvent(e.clientX);
          setHoverRatio(r);
          if (draggingRef.current) {
            onSeekRatio(r);
          }
        }}
        onPointerUp={(e) => {
          if (draggingRef.current) {
            draggingRef.current = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // ignore if already released
            }
          }
        }}
        onClick={(e) => {
          // Ensure programmatic clicks always jump even without pointerdown
          if (Date.now() - pointerSeekTsRef.current > 200) {
            onSeekRatio(ratioFromEvent(e.clientX));
          }
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
          setHoverRatio(null);
        }}
        className="relative h-[136px] w-full cursor-pointer select-none overflow-hidden rounded-md border border-[#E4E0D7] bg-white/85 outline-none transition-colors hover:border-accent/60 focus-visible:ring-2 focus-visible:ring-accent dark:border-[#262930] dark:bg-[#141619]"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Hover Timecode Pill */}
        {hoverRatio !== null && hoverTime !== null && (
          <div
            style={{
              left: `clamp(26px, ${hoverRatio * 100}%, calc(100% - 26px))`,
            }}
            className="pointer-events-none absolute top-1.5 -translate-x-1/2 rounded bg-[#1C1B18]/90 px-1.5 py-0.5 font-mono text-[10px] text-white tabular-nums shadow-sm dark:bg-zinc-100 dark:text-[#0F1012]"
          >
            {formatMediaTime(hoverTime)}
          </div>
        )}
      </div>

      {/* Frequency Axis & Live Peak Telemetry */}
      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#6B675E] dark:text-zinc-500">
        <span>30 Hz</span>
        <span data-testid="audio-spectrum-metrics">
          {isPlaying && metrics.peakHz > 0
            ? `Pic ${metrics.peakHz >= 1000 ? `${(metrics.peakHz / 1000).toFixed(1)} kHz` : `${metrics.peakHz} Hz`} · ${metrics.dbFs} dBFS`
            : 'Cliquer ou glisser sur le spectre'}
        </span>
        <span>16 kHz</span>
      </div>
    </div>
  );
};
