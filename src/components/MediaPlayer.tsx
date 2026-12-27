import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Repeat, Volume2, VolumeX } from 'lucide-react';
import type { AssetItem } from '../types';
import { clampProgress, formatMediaTime } from '../utils/mediaTime';
import { AudioSpectrum, type SpectrumMode } from './AudioSpectrum';

export interface MediaCommand {
  seq: number;
  action: 'play' | 'stop';
}

interface MediaPlayerProps {
  asset: AssetItem;
  autoPlay?: boolean;
  mediaCommand?: MediaCommand | null;
  onPlayingChange?: (assetId: string, playing: boolean) => void;
}

export const AudioPlayerView: React.FC<MediaPlayerProps> = ({
  asset,
  autoPlay = false,
  mediaCommand = null,
  onPlayingChange,
}) => {
  const realUrl = asset.mediaUrl;
  const fallbackDuration = asset.durationSec ?? 29;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaCtxRef = useRef<{ el: HTMLAudioElement; ctx: AudioContext } | null>(null);
  const dropTimerRef = useRef<number | null>(null);
  const lastSeqRef = useRef<number>(mediaCommand?.seq ?? 0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(fallbackDuration);
  const [volume, setVolume] = useState(0.65);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [spectrumMode, setSpectrumMode] = useState<SpectrumMode>('hybrid');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ensureMediaAnalyser = () => {
    const el = audioRef.current;
    if (!el) return;
    if (mediaCtxRef.current && mediaCtxRef.current.el === el) {
      if (mediaCtxRef.current.ctx.state === 'suspended') {
        void mediaCtxRef.current.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(el);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      mediaCtxRef.current = { el, ctx };
      analyserRef.current = analyser;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Fallback: keep native <audio> playback working without FFT tap
    }
  };

  const stopSynth = () => {
    if (dropTimerRef.current !== null) {
      window.clearInterval(dropTimerRef.current);
      dropTimerRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
      gainRef.current = null;
      analyserRef.current = null;
    }
  };

  const startSynth = () => {
    stopSynth();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      setErrorMsg('Web Audio API indisponible dans ce navigateur.');
      return;
    }
    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : volume * 0.35;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    gainRef.current = masterGain;
    analyserRef.current = analyser;

    // Gentle filtered noise bed (rain on tin roof)
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const out = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      out[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = out[i];
      out[i] *= 1.85;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 980;
    bandpass.Q.value = 0.85;

    // Gentle LFO sweeps the rain tone so the spectrum evolves organically
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.22;
    lfoGain.gain.value = 460;
    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);
    lfo.start();

    noise.connect(bandpass);
    bandpass.connect(masterGain);
    noise.start();

    // Subtle warm sub-harmonic ambient bed for rich low-end FFT presence
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.value = 110;
    subGain.gain.value = 0.16;
    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start();

    // Soft rhythmic droplet & harmonic pings scaled by BPM
    const bpm = asset.bpm ?? 124;
    const intervalMs = Math.max(180, Math.round((60_000 / bpm) * 0.5 / speed));
    dropTimerRef.current = window.setInterval(() => {
      if (!ctxRef.current || !gainRef.current || ctxRef.current.state !== 'running') return;
      if (Math.random() > 0.38) return;
      const osc = ctxRef.current.createOscillator();
      const g = ctxRef.current.createGain();
      const scaleHz = [220, 329.63, 440, 523.25, 659.25, 880, 1174.66, 1760];
      const freq = scaleHz[Math.floor(Math.random() * scaleHz.length)] * (0.98 + Math.random() * 0.04);
      osc.type = Math.random() > 0.5 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, ctxRef.current.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, ctxRef.current.currentTime + 0.18);
      g.gain.setValueAtTime(0.11, ctxRef.current.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctxRef.current.currentTime + 0.24);
      osc.connect(g);
      g.connect(gainRef.current);
      osc.start();
      osc.stop(ctxRef.current.currentTime + 0.25);
    }, intervalMs);
  };

  // Sync volume/mute for both real audio and Web Audio synth
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
      audioRef.current.playbackRate = speed;
      audioRef.current.loop = loop;
    }
    if (gainRef.current) {
      gainRef.current.gain.value = muted ? 0 : volume * 0.35;
    }
  }, [volume, muted, speed, loop]);

  // Report playing state to parent card/table controls
  useEffect(() => {
    onPlayingChange?.(asset.id, isPlaying);
  }, [asset.id, isPlaying, onPlayingChange]);

  // Reset on asset switch and clean up on unmount
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(asset.durationSec ?? 29);
    setErrorMsg(null);
    stopSynth();
    if (autoPlay) {
      setIsPlaying(true);
      if (!realUrl) {
        try {
          startSynth();
        } catch {
          // autoplay may be blocked by browser policy until user gesture
        }
      }
    }
    return () => {
      stopSynth();
      if (mediaCtxRef.current) {
        void mediaCtxRef.current.ctx.close().catch(() => {});
        mediaCtxRef.current = null;
        analyserRef.current = null;
      }
      onPlayingChange?.(asset.id, false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.id, realUrl]);

  // Handle explicit Play / Stop toggles from card or table buttons
  useEffect(() => {
    if (!mediaCommand || mediaCommand.seq === lastSeqRef.current) return;
    lastSeqRef.current = mediaCommand.seq;
    setErrorMsg(null);
    if (mediaCommand.action === 'stop') {
      stopSynth();
      if (realUrl && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setCurrentTime(0);
      setIsPlaying(false);
    } else {
      if (realUrl && audioRef.current) {
        ensureMediaAnalyser();
        void audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setErrorMsg('Lecture impossible. Vérifiez le format audio ou cliquez à nouveau.');
          });
      } else {
        try {
          startSynth();
        } catch {
          // autoplay may be blocked until gesture
        }
        setIsPlaying(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaCommand]);

  // Drive playback clock for synthesized sample audio
  useEffect(() => {
    if (realUrl || !isPlaying) return;
    const tick = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.1 * speed;
        if (next >= duration) {
          if (loop) return 0;
          setIsPlaying(false);
          stopSynth();
          return duration;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(tick);
  }, [realUrl, isPlaying, speed, duration, loop]);

  const togglePlay = async () => {
    setErrorMsg(null);
    if (realUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        ensureMediaAnalyser();
        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          setErrorMsg('Lecture impossible. Vérifiez le format audio ou cliquez à nouveau.');
        }
      }
      return;
    }

    if (isPlaying) {
      setIsPlaying(false);
      stopSynth();
    } else {
      startSynth();
      setIsPlaying(true);
    }
  };

  const handleSeek = (ratio: number) => {
    const next = clampProgress(ratio * duration, duration);
    setCurrentTime(next);
    if (realUrl && audioRef.current) {
      audioRef.current.currentTime = next;
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-[#E4E0D7] bg-[#F6F5F1] p-4 dark:border-[#262930] dark:bg-[#0F1012]">
      {realUrl && (
        <audio
          ref={audioRef}
          src={realUrl}
          preload="metadata"
          autoPlay={autoPlay}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            if (!loop) setIsPlaying(false);
          }}
          onError={() => {
            setIsPlaying(false);
            setErrorMsg('Fichier audio illisible ou expiré après rechargement.');
          }}
        />
      )}

      <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#6B675E] dark:text-zinc-400">
        <span>
          {asset.bpm ? `${asset.bpm} BPM` : asset.ext.toUpperCase()}
          {asset.musicalKey ? ` · ${asset.musicalKey}` : ''}
        </span>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded bg-black/[0.04] p-0.5 text-[10px] dark:bg-white/[0.06]" role="group" aria-label="Spectrum display mode">
            {([
              { id: 'hybrid', label: 'Mix' },
              { id: 'spectrum', label: 'FFT' },
              { id: 'waveform', label: 'Onde' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={spectrumMode === m.id}
                onClick={() => setSpectrumMode(m.id)}
                className={`rounded px-1.5 py-0.5 font-sans font-medium transition-colors ${
                  spectrumMode === m.id
                    ? 'bg-white text-[#1C1B18] shadow-xs dark:bg-[#262930] dark:text-zinc-100'
                    : 'text-[#6B675E] hover:text-[#1C1B18] dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <span data-testid="audio-timecode">
            {formatMediaTime(currentTime)} / {formatMediaTime(duration)}
          </span>
        </div>
      </div>

      {/* Evolved Interactive Live FFT Spectrum & Mirrored Waveform Scrubber */}
      <AudioSpectrum
        assetId={asset.id}
        duration={duration}
        currentTime={currentTime}
        isPlaying={isPlaying}
        analyserRef={analyserRef}
        mode={spectrumMode}
        onSeekRatio={handleSeek}
      />

      {/* Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-accent-fg transition-colors hover:bg-accent-hover"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Lire'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLoop((v) => !v)}
            aria-label="Toggle audio loop"
            aria-pressed={loop}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors ${
              loop
                ? 'border-accent bg-accent/10 text-accent dark:bg-accent/15'
                : 'border-[#E4E0D7] text-[#6B675E] hover:bg-white dark:border-[#262930] dark:text-zinc-400'
            }`}
            title="Boucle"
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>

          <select
            aria-label="Audio playback speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="h-9 rounded-md border border-[#E4E0D7] bg-white px-2 text-xs font-mono tabular-nums text-[#1C1B18] outline-none dark:border-[#262930] dark:bg-[#141619] dark:text-zinc-200"
          >
            {[0.75, 1, 1.25, 1.5, 2].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMuted((v) => !v)}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="rounded p-1.5 text-[#6B675E] hover:bg-white dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            {muted || volume === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVolume(v);
              if (v > 0 && muted) setMuted(false);
            }}
            aria-label="Audio volume"
            className="w-16 accent-accent"
          />
        </div>
      </div>

      {!realUrl && (
        <p className="text-[11px] text-[#6B675E] dark:text-zinc-500">
          Synthèse Web Audio locale active pour l’échantillon. Importez vos fichiers MP3/WAV/FLAC pour une lecture directe.
        </p>
      )}
      {errorMsg && <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>}
    </div>
  );
};

export const VideoPlayerView: React.FC<MediaPlayerProps> = ({
  asset,
  autoPlay = false,
  mediaCommand = null,
  onPlayingChange,
}) => {
  const realUrl = asset.mediaUrl;
  const fallbackDuration = asset.durationSec ?? 42;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSeqRef = useRef<number>(mediaCommand?.seq ?? 0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(fallbackDuration);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Report playing state to parent card/table controls
  useEffect(() => {
    onPlayingChange?.(asset.id, isPlaying);
  }, [asset.id, isPlaying, onPlayingChange]);

  useEffect(() => {
    setCurrentTime(0);
    setDuration(asset.durationSec ?? 42);
    setErrorMsg(null);
    setIsPlaying(autoPlay);
    return () => {
      onPlayingChange?.(asset.id, false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.id, realUrl]);

  // Handle explicit Play / Stop toggles from card or table buttons
  useEffect(() => {
    if (!mediaCommand || mediaCommand.seq === lastSeqRef.current) return;
    lastSeqRef.current = mediaCommand.seq;
    setErrorMsg(null);
    if (mediaCommand.action === 'stop') {
      if (realUrl && videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }
      setCurrentTime(0);
      setIsPlaying(false);
    } else {
      if (realUrl && videoRef.current) {
        void videoRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setErrorMsg('Lecture vidéo impossible pour ce format dans le navigateur.');
          });
      } else {
        setIsPlaying(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaCommand]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
      videoRef.current.loop = loop;
      videoRef.current.playbackRate = speed;
    }
  }, [muted, loop, speed]);

  // Smooth clock for sample timelapse preview
  useEffect(() => {
    if (realUrl || !isPlaying) return;
    const tick = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.1 * speed;
        if (next >= duration) {
          if (loop) return 0;
          setIsPlaying(false);
          return duration;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(tick);
  }, [realUrl, isPlaying, speed, duration, loop]);

  const togglePlay = async () => {
    setErrorMsg(null);
    if (realUrl && videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        try {
          await videoRef.current.play();
          setIsPlaying(true);
        } catch {
          setErrorMsg('Lecture vidéo impossible pour ce format dans le navigateur.');
        }
      }
      return;
    }
    setIsPlaying((v) => !v);
  };

  const handleSeek = (val: number) => {
    const clamped = clampProgress(val, duration);
    setCurrentTime(clamped);
    if (realUrl && videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const handleFullscreen = () => {
    const el = videoRef.current ?? containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => {});
    }
  };

  // Gentle motion transform for sample timelapse video
  const phase = duration > 0 ? currentTime / duration : 0;
  const panX = Math.sin(phase * Math.PI * 2) * 3;
  const scale = 1.04 + phase * 0.1;

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="relative overflow-hidden rounded-lg border border-[#E4E0D7] bg-zinc-950 dark:border-[#262930]">
        {realUrl ? (
          <video
            ref={videoRef}
            src={realUrl}
            preload="metadata"
            playsInline
            autoPlay={autoPlay}
            muted={muted}
            loop={loop}
            onClick={() => void togglePlay()}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuration(d);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              if (!loop) setIsPlaying(false);
            }}
            onError={() => {
              setIsPlaying(false);
              setErrorMsg('Fichier vidéo illisible ou expiré après rechargement.');
            }}
            className="h-52 w-full cursor-pointer object-contain bg-black"
          />
        ) : (
          <div
            onClick={() => void togglePlay()}
            className="relative h-52 w-full cursor-pointer overflow-hidden"
          >
            {asset.previewUrl ? (
              <img
                src={asset.previewUrl}
                alt={asset.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-150 ease-linear"
                style={{
                  transform: `scale(${scale.toFixed(3)}) translate3d(${panX.toFixed(2)}%, 0, 0)`,
                  filter: `brightness(${(0.84 + Math.sin(phase * Math.PI) * 0.24).toFixed(3)})`,
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-400">
                Aperçu vidéo indisponible
              </div>
            )}
          </div>
        )}

        {/* Center translucent Play button when paused */}
        {!isPlaying && (
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label="Play video"
            className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform hover:scale-105 hover:bg-black/75"
          >
            <Play className="ml-0.5 h-5 w-5" />
          </button>
        )}

        <div
          data-testid="video-timecode"
          className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[11px] text-white tabular-nums"
        >
          {formatMediaTime(currentTime)} / {formatMediaTime(duration)}
        </div>
      </div>

      {/* Scrubber */}
      <input
        type="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={currentTime}
        onChange={(e) => handleSeek(Number(e.target.value))}
        aria-label="Video timeline scrubber"
        className="w-full accent-accent"
      />

      {/* Transport Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Lire'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLoop((v) => !v)}
            aria-label="Toggle video loop"
            aria-pressed={loop}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md border ${
              loop
                ? 'border-accent bg-accent/10 text-accent dark:bg-accent/15'
                : 'border-[#E4E0D7] text-[#6B675E] dark:border-[#262930] dark:text-zinc-400'
            }`}
            title="Boucle"
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>

          <select
            aria-label="Video playback speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="h-8 rounded-md border border-[#E4E0D7] bg-white px-2 text-xs font-mono tabular-nums text-[#1C1B18] outline-none dark:border-[#262930] dark:bg-[#141619] dark:text-zinc-200"
          >
            {[0.5, 1, 1.5, 2].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMuted((v) => !v)}
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#6B675E] hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Fullscreen video"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#6B675E] hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!realUrl && (
        <p className="text-[11px] text-[#6B675E] dark:text-zinc-500">
          Aperçu animé de l’échantillon. Importez vos fichiers MP4/MOV/WebM pour une lecture vidéo native.
        </p>
      )}
      {errorMsg && <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>}
    </div>
  );
};
