import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crop,
  ExternalLink,
  History,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { AssetItem, FolderItem, PluginItem } from '../types';
import { formatBytes, sanitizeUrl } from '../utils/searchParser';
import type { Translations } from '../utils/i18n';
import { AudioPlayerView, VideoPlayerView, type MediaCommand } from './MediaPlayer';
import { buildMediaSpecs } from '../utils/mediaMetadata';

interface AssetInspectorProps {
  asset: AssetItem;
  folders: FolderItem[];
  plugins: PluginItem[];
  t: Translations;
  autoPlayMedia?: boolean;
  mediaCommand?: MediaCommand | null;
  onPlayingChange?: (assetId: string, playing: boolean) => void;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<AssetItem>) => void;
  onTrashToggle: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onFindSimilar: (asset: AssetItem) => void;
  onFilterByColor: (hex: string) => void;
  onRunPlugin: (pluginId: string, assetId: string) => void;
}

const GLYPHS = ['A', 'g', 'Q', '8', '&', '?', 'r', 'é'];

const Model3DCanvas: React.FC<{ mode: 'material' | 'clay' | 'normals' }> = ({ mode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef({ x: 0.35, y: 0.5 });
  const dragRef = useRef<{ active: boolean; lx: number; ly: number }>({ active: false, lx: 0, ly: 0 });

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!dragRef.current.active) {
        angleRef.current.y += 0.008;
      }

      const ax = angleRef.current.x;
      const ay = angleRef.current.y;
      const cx = w / 2;
      const cy = h / 2;
      const radius = 84;

      // Build amphora lathe rings
      const rings = 10;
      const segs = 16;
      const verts: { x: number; y: number; z: number }[][] = [];
      for (let r = 0; r <= rings; r++) {
        const u = r / rings;
        const y0 = (u - 0.5) * 1.8;
        const profile = 0.25 + 0.58 * Math.sin(u * Math.PI) * (0.85 + 0.2 * Math.sin(u * Math.PI * 2));
        const ring: { x: number; y: number; z: number }[] = [];
        for (let s = 0; s < segs; s++) {
          const theta = (s / segs) * Math.PI * 2;
          const x0 = Math.cos(theta) * profile;
          const z0 = Math.sin(theta) * profile;
          // Rotate Y then X
          const x1 = x0 * Math.cos(ay) + z0 * Math.sin(ay);
          const z1 = -x0 * Math.sin(ay) + z0 * Math.cos(ay);
          const y2 = y0 * Math.cos(ax) - z1 * Math.sin(ax);
          const z2 = y0 * Math.sin(ax) + z1 * Math.cos(ax);
          ring.push({ x: x1, y: y2, z: z2 });
        }
        verts.push(ring);
      }

      const stroke =
        mode === 'normals'
          ? '#7DD3FC'
          : mode === 'clay'
            ? '#D6D3D1'
            : getComputedStyle(document.documentElement).getPropertyValue('--theme-accent').trim() || '#5FA899';

      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < segs; s++) {
          const sNext = (s + 1) % segs;
          const p0 = verts[r][s];
          const p1 = verts[r][sNext];
          const p2 = verts[r + 1][sNext];
          const p3 = verts[r + 1][s];
          const avgZ = (p0.z + p1.z + p2.z + p3.z) / 4;
          const light = Math.max(0.18, Math.min(1, 0.55 + avgZ * 0.6));

          ctx.beginPath();
          ctx.moveTo(cx + p0.x * radius, cy + p0.y * radius);
          ctx.lineTo(cx + p1.x * radius, cy + p1.y * radius);
          ctx.lineTo(cx + p2.x * radius, cy + p2.y * radius);
          ctx.lineTo(cx + p3.x * radius, cy + p3.y * radius);
          ctx.closePath();

          if (mode === 'normals') {
            const rr = Math.round(110 + p0.x * 120);
            const gg = Math.round(125 + p0.y * 100);
            const bb = Math.round(180 + avgZ * 70);
            ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
          } else if (mode === 'clay') {
            const lum = Math.round(120 + light * 105);
            ctx.fillStyle = `rgb(${lum},${lum - 3},${lum - 8})`;
          } else {
            const rr = Math.round(35 + light * 55);
            const gg = Math.round(70 + light * 95);
            const bb = Math.round(62 + light * 80);
            ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
          }
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 0.7;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={240}
      data-testid="model3d-canvas"
      className="mx-auto w-full max-w-[380px] cursor-grab rounded-lg bg-zinc-950 active:cursor-grabbing"
      onPointerDown={(e) => {
        dragRef.current = { active: true, lx: e.clientX, ly: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        angleRef.current.y += (e.clientX - dragRef.current.lx) * 0.015;
        angleRef.current.x += (e.clientY - dragRef.current.ly) * 0.015;
        dragRef.current.lx = e.clientX;
        dragRef.current.ly = e.clientY;
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    />
  );
};

const HistogramCanvas: React.FC<{ imageUrl?: string }> = ({ imageUrl }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const drawBars = (binsR: number[], binsG: number[], binsB: number[]) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const max = Math.max(1, ...binsR, ...binsG, ...binsB);
      const barW = w / binsR.length;
      const plot = (bins: number[], color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let i = 0; i < bins.length; i++) {
          ctx.lineTo(i * barW, h - (bins[i] / max) * (h - 4));
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };
      plot(binsR, 'rgba(220, 38, 38, 0.35)');
      plot(binsG, 'rgba(22, 163, 74, 0.35)');
      plot(binsB, 'rgba(37, 99, 235, 0.35)');
    };

    if (!imageUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tmp = document.createElement('canvas');
      tmp.width = 64;
      tmp.height = 64;
      const tctx = tmp.getContext('2d');
      if (!tctx) return;
      tctx.drawImage(img, 0, 0, 64, 64);
      try {
        const data = tctx.getImageData(0, 0, 64, 64).data;
        const bins = 32;
        const r = new Array<number>(bins).fill(0);
        const g = new Array<number>(bins).fill(0);
        const b = new Array<number>(bins).fill(0);
        for (let i = 0; i < data.length; i += 4) {
          r[Math.floor((data[i] / 256) * bins)]++;
          g[Math.floor((data[i + 1] / 256) * bins)]++;
          b[Math.floor((data[i + 2] / 256) * bins)]++;
        }
        drawBars(r, g, b);
      } catch {
        // Fallback flat quiet bars if tainted
      }
    };
    img.src = imageUrl;
  }, [imageUrl]);

  return (
    <canvas
      ref={canvasRef}
      width={260}
      height={54}
      aria-label="RGB histogram"
      className="h-14 w-full rounded-md border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950"
    />
  );
};

export const AssetInspector: React.FC<AssetInspectorProps> = ({
  asset,
  folders,
  plugins,
  t,
  autoPlayMedia = false,
  mediaCommand = null,
  onPlayingChange,
  onClose,
  onUpdate,
  onTrashToggle,
  onDeleteForever,
  onFindSimilar,
  onFilterByColor,
  onRunPlugin,
}) => {
  const [newTag, setNewTag] = useState('');
  const [notesDraft, setNotesDraft] = useState(asset.notes);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [fontSample, setFontSample] = useState('Votre inspiration, toujours en ordre.');
  const [fontWeight, setFontWeight] = useState(600);
  const [modelMode, setModelMode] = useState<'material' | 'clay' | 'normals'>('material');
  const [ebookSize, setEbookSize] = useState(16);
  const [ebookSerif, setEbookSerif] = useState(true);
  const [ebookTheme, setEbookTheme] = useState<'paper' | 'sepia' | 'obsidian'>('paper');
  const [ebookQuery, setEbookQuery] = useState('');
  const [showCrop, setShowCrop] = useState(false);
  const [pdfQuery, setPdfQuery] = useState('contour');
  const [isEditingMd, setIsEditingMd] = useState(false);
  const [mdDraft, setMdDraft] = useState(asset.markdownContent ?? '');
  const [activeColorHex, setActiveColorHex] = useState<string | null>(null);

  useEffect(() => {
    setNotesDraft(asset.notes);
    setMdDraft(asset.markdownContent ?? '');
    setConfirmDelete(false);
    setIsEditingMd(false);
    setPinMode(false);
    setActiveColorHex(null);
  }, [asset.id, asset.notes, asset.markdownContent]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (
        e.key.toLowerCase() === 'e' &&
        asset.kind === 'markdown' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        setIsEditingMd((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [asset.kind, onClose]);

  const copyText = (val: string, key: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1400);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTag.trim().toLowerCase();
    if (!clean) return;
    if (!asset.tags.includes(clean)) {
      onUpdate(asset.id, { tags: [...asset.tags, clean], lastUsedAt: Date.now() });
    }
    setNewTag('');
  };

  const handleRemoveTag = (tag: string) => {
    onUpdate(asset.id, { tags: asset.tags.filter((x) => x !== tag) });
  };

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    const label = `Zone ${asset.annotations.length + 1} (${x}%, ${y}%)`;
    onUpdate(asset.id, {
      annotations: [...asset.annotations, { id: `ann-${Date.now()}`, x, y, label }],
    });
    setPinMode(false);
  };

  const saveMarkdownVersion = () => {
    const versions = asset.markdownVersions ?? [];
    const nextVersion = {
      id: `v${versions.length + 1}-${Date.now()}`,
      timestamp: Date.now(),
      label: `v${versions.length + 1} · Modifié`,
      content: mdDraft,
    };
    onUpdate(asset.id, {
      markdownContent: mdDraft,
      markdownVersions: [...versions, nextVersion],
      customFields: { ...asset.customFields, revisions: `${versions.length + 1} versions` },
    });
    setIsEditingMd(false);
  };

  const safeHref = sanitizeUrl(asset.sourceUrl);
  const installedPlugins = plugins.filter((p) => p.installed && p.commandLabel);

  return (
    <aside
      aria-label={`Inspector for ${asset.name}`}
      className="animate-sooty-drawer app-drawer-bg fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-[#E4E0D7]/80 shadow-2xl shadow-black/5 dark:border-[#262930]/80 dark:shadow-black/40"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {asset.name}
          </h2>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{asset.ext.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>{formatBytes(asset.sizeBytes)}</span>
            {asset.width && asset.height && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {asset.width}×{asset.height}
                </span>
              </>
            )}
            {asset.originalName && asset.originalName !== asset.name && (
              <button
                type="button"
                onClick={() => onUpdate(asset.id, { name: asset.originalName! })}
                className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-accent hover:underline"
                title={asset.originalName}
              >
                <RotateCcw className="h-3 w-3" />
                Orig.
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* Format-specific preview */}
        {(asset.kind === 'image' || asset.kind === 'raw' || asset.kind === 'design') && asset.previewUrl && (
          <div className="space-y-2.5">
            <div
              onClick={handleImageClick}
              className={`relative overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 ${
                pinMode ? 'cursor-crosshair' : ''
              }`}
            >
              <img
                src={asset.previewUrl}
                alt={asset.name}
                referrerPolicy="no-referrer"
                style={
                  asset.crop
                    ? {
                        clipPath: `inset(${asset.crop.y}% ${Math.max(
                          0,
                          100 - asset.crop.x - asset.crop.w
                        )}% ${Math.max(0, 100 - asset.crop.y - asset.crop.h)}% ${asset.crop.x}%)`,
                      }
                    : undefined
                }
                className="max-h-64 w-full object-contain transition-all"
              />
              {asset.annotations.map((ann) => (
                <div
                  key={ann.id}
                  style={{ left: `${ann.x}%`, top: `${ann.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-fg shadow-sm"
                  title={ann.label}
                >
                  {ann.label}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPinMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    pinMode
                      ? 'bg-accent text-accent-fg'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                  {pinMode ? t.regionHint : 'Annoter'}
                </button>
                <button
                  type="button"
                  data-testid="inspector-crop-toggle"
                  onClick={() => setShowCrop((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    showCrop || asset.crop
                      ? 'bg-accent/15 text-accent'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Crop className="h-3.5 w-3.5" />
                  {asset.crop ? 'Recadré' : 'Recadrer'}
                </button>
              </div>
              <span className="text-zinc-400 tabular-nums">{asset.annotations.length} note(s)</span>
            </div>
            {showCrop && (
              <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1">
                    {(
                      [
                        { id: 'free', label: 'Libre', crop: { x: 8, y: 8, w: 84, h: 84, aspect: 'free' } },
                        { id: '1:1', label: '1:1', crop: { x: 15, y: 10, w: 70, h: 80, aspect: '1:1' } },
                        { id: '4:3', label: '4:3', crop: { x: 10, y: 12, w: 80, h: 76, aspect: '4:3' } },
                        { id: '16:9', label: '16:9', crop: { x: 5, y: 20, w: 90, h: 60, aspect: '16:9' } },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onUpdate(asset.id, { crop: preset.crop })}
                        className={`rounded border px-2 py-1 text-[11px] font-medium ${
                          asset.crop?.aspect === preset.id
                            ? 'border-accent bg-accent text-accent-fg'
                            : 'border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  {asset.crop && (
                    <button
                      type="button"
                      onClick={() => onUpdate(asset.id, { crop: null })}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restaurer
                    </button>
                  )}
                </div>
                <label className="flex items-center gap-2 text-[11px] text-zinc-500">
                  <span className="w-16">Marge</span>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    value={asset.crop?.x ?? 0}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      onUpdate(asset.id, {
                        crop: {
                          x: m,
                          y: m,
                          w: Math.max(20, 100 - m * 2),
                          h: Math.max(20, 100 - m * 2),
                          aspect: 'free',
                        },
                      });
                    }}
                    className="flex-1 accent-[var(--theme-accent)]"
                  />
                  <span className="w-8 text-right font-mono tabular-nums">{asset.crop?.x ?? 0}%</span>
                </label>
              </div>
            )}
            <HistogramCanvas imageUrl={asset.previewUrl} />
          </div>
        )}

        {asset.kind === 'video' && (
          <VideoPlayerView
            asset={asset}
            autoPlay={autoPlayMedia}
            mediaCommand={mediaCommand}
            onPlayingChange={onPlayingChange}
          />
        )}

        {asset.kind === 'audio' && (
          <AudioPlayerView
            asset={asset}
            autoPlay={autoPlayMedia}
            mediaCommand={mediaCommand}
            onPlayingChange={onPlayingChange}
          />
        )}

        {asset.kind === 'model3d' && (
          <div className="space-y-2.5">
            <Model3DCanvas mode={modelMode} />
            <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
              {(['material', 'clay', 'normals'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModelMode(m)}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                    modelMode === m
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        {asset.kind === 'font' && (
          <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <input
              type="text"
              value={fontSample}
              onChange={(e) => setFontSample(e.target.value)}
              aria-label="Font preview text"
              style={{ fontWeight, fontFamily: 'var(--font-display)' }}
              className="w-full bg-transparent text-2xl text-zinc-900 outline-none dark:text-zinc-100"
            />
            <label className="flex items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>Graisse {fontWeight}</span>
              <input
                type="range"
                min={200}
                max={800}
                step={100}
                value={fontWeight}
                onChange={(e) => setFontWeight(Number(e.target.value))}
                className="w-40 accent-accent"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {GLYPHS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => copyText(g, `glyph-${g}`)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-zinc-200 bg-white text-sm text-zinc-800 hover:border-accent dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  title={`Copier ${g}`}
                >
                  {copiedKey === `glyph-${g}` ? <Check className="h-3.5 w-3.5 text-accent" /> : g}
                </button>
              ))}
            </div>
          </div>
        )}

        {asset.kind === 'spreadsheet' && asset.csvRows && (
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <div className="border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              D406 =SUM(D2:D405)
            </div>
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-900/60 dark:text-zinc-400">
                <tr>
                  {asset.csvRows[0].map((h, i) => (
                    <th key={i} className="px-2.5 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {asset.csvRows.slice(1).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-2.5 py-1.5 ${cIdx >= 2 ? 'text-right font-mono' : ''}`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {asset.kind === 'pdf' && asset.pdfPages && (
          <div className="space-y-3 rounded-lg border border-zinc-200 bg-[#F7F6F2] p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <input
              type="text"
              value={pdfQuery}
              onChange={(e) => setPdfQuery(e.target.value)}
              placeholder="Rechercher dans le PDF…"
              aria-label="Search inside PDF"
              className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-accent dark:border-zinc-800 dark:bg-zinc-900"
            />
            {asset.pdfPages.map((pg, idx) => (
              <div key={idx} className="space-y-1 text-xs leading-relaxed">
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">{pg.title}</div>
                <p className="text-zinc-600 dark:text-zinc-400">
                  {pdfQuery.trim()
                    ? pg.body.split(new RegExp(`(${pdfQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig')).map((part, pIdx) =>
                        part.toLowerCase() === pdfQuery.toLowerCase() ? (
                          <mark key={pIdx} className="bg-accent/20 px-0.5 text-zinc-900 dark:bg-accent/30 dark:text-white">
                            {part}
                          </mark>
                        ) : (
                          part
                        )
                      )
                    : pg.body}
                </p>
              </div>
            ))}
          </div>
        )}

        {asset.kind === 'markdown' && (
          <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Markdown · {asset.markdownVersions?.length ?? 1} versions
              </span>
              <button
                type="button"
                onClick={() => (isEditingMd ? saveMarkdownVersion() : setIsEditingMd(true))}
                className="rounded-md bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
              >
                {isEditingMd ? 'Enregistrer' : 'Modifier (E)'}
              </button>
            </div>
            {isEditingMd ? (
              <textarea
                rows={5}
                value={mdDraft}
                onChange={(e) => setMdDraft(e.target.value)}
                className="w-full rounded-md border border-zinc-200 bg-white p-2 font-mono text-xs outline-none focus:border-accent dark:border-zinc-800 dark:bg-zinc-900"
              />
            ) : (
              <pre className="whitespace-pre-wrap font-mono text-xs text-zinc-800 dark:text-zinc-200">
                {asset.markdownContent}
              </pre>
            )}
            {asset.markdownVersions && asset.markdownVersions.length > 0 && (
              <div className="space-y-1 border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                  <History className="h-3.5 w-3.5" /> Historique des versions
                </div>
                {asset.markdownVersions.slice().reverse().map((v) => (
                  <div key={v.id} className="flex items-center justify-between text-xs">
                    <span className="text-zinc-600 dark:text-zinc-400">{v.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMdDraft(v.content);
                        onUpdate(asset.id, { markdownContent: v.content });
                      }}
                      className="text-accent hover:underline"
                    >
                      Restaurer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {asset.kind === 'ebook' && asset.ebookChapter && (
          <div
            className={`space-y-3 rounded-lg border p-4 transition-colors ${
              ebookTheme === 'obsidian'
                ? 'border-zinc-800 bg-zinc-950 text-zinc-100'
                : ebookTheme === 'sepia'
                ? 'border-[#DFCFAF] bg-[#F2E7CF] text-[#3B2E1E]'
                : 'border-zinc-200 bg-[#FAF9F6] text-zinc-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEbookSize((s) => Math.max(12, s - 2))}
                  className="rounded border border-current/20 px-2 py-0.5"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setEbookSize((s) => Math.min(22, s + 2))}
                  className="rounded border border-current/20 px-2 py-0.5"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => setEbookSerif((v) => !v)}
                  className="rounded border border-current/20 px-2 py-0.5"
                >
                  {ebookSerif ? 'Serif' : 'Sans'}
                </button>
              </div>
              <div className="flex items-center gap-1">
                {(['paper', 'sepia', 'obsidian'] as const).map((th) => (
                  <button
                    key={th}
                    type="button"
                    aria-label={th}
                    onClick={() => setEbookTheme(th)}
                    className={`h-4 w-4 rounded-full border ${
                      ebookTheme === th ? 'ring-1 ring-accent' : 'border-current/25'
                    } ${
                      th === 'paper'
                        ? 'bg-[#FAF9F6]'
                        : th === 'sepia'
                        ? 'bg-[#F2E7CF]'
                        : 'bg-zinc-950'
                    }`}
                  />
                ))}
              </div>
            </div>
            <input
              value={ebookQuery}
              onChange={(e) => setEbookQuery(e.target.value)}
              placeholder="Rechercher dans le chapitre…"
              className="w-full rounded-md border border-current/20 bg-transparent px-2.5 py-1 text-xs outline-none"
            />
            <div className={ebookSerif ? 'font-serif' : 'font-sans'} style={{ fontSize: `${ebookSize}px` }}>
              <div className="font-semibold">{asset.ebookChapter.chapter}</div>
              <div className="mt-2 space-y-2 leading-relaxed opacity-90">
                {asset.ebookChapter.paragraphs.map((p, idx) => {
                  const q = ebookQuery.trim();
                  if (!q || !p.toLowerCase().includes(q.toLowerCase())) {
                    return <p key={idx}>{p}</p>;
                  }
                  const parts = p.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
                  return (
                    <p key={idx}>
                      {parts.map((part, i) =>
                        part.toLowerCase() === q.toLowerCase() ? (
                          <mark key={i} className="rounded bg-amber-300/70 px-0.5 text-zinc-900">
                            {part}
                          </mark>
                        ) : (
                          part
                        )
                      )}
                    </p>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Rating + Folder */}
        <div className="flex items-center justify-between gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800/80">
          <div className="flex items-center gap-1" role="group" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Set rating ${star}`}
                onClick={() => onUpdate(asset.id, { rating: asset.rating === star ? 0 : star })}
                className="p-0.5 text-zinc-300 transition-colors hover:text-accent dark:text-zinc-700"
              >
                <Star
                  className={`h-4 w-4 ${
                    star <= asset.rating
                      ? 'fill-accent text-accent'
                      : ''
                  }`}
                />
              </button>
            ))}
          </div>
          <select
            aria-label="Move to folder"
            value={asset.folderId ?? ''}
            onChange={(e) => onUpdate(asset.id, { folderId: e.target.value || null })}
            className="rounded-md border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs text-zinc-800 outline-none focus:border-accent dark:border-zinc-800 dark:text-zinc-200"
          >
            <option value="">{t.unsorted}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        {/* Media Full Technical Specifications (replaces Palette dominante for audio & video) */}
        {(asset.kind === 'audio' || asset.kind === 'video') ? (() => {
          const isFr = t.unsorted === 'Non triés';
          const folderName = folders.find((f) => f.id === asset.folderId)?.name ?? t.unsorted;
          const specs = buildMediaSpecs(asset, isFr ? 'fr' : 'en', folderName);
          return (
            <section
              aria-label={asset.kind === 'audio' ? (isFr ? 'Informations audio' : 'Audio information') : (isFr ? 'Informations vidéo' : 'Video information')}
              className="space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {asset.kind === 'audio'
                    ? (isFr ? 'Informations audio' : 'Audio information')
                    : (isFr ? 'Informations vidéo' : 'Video information')}
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {specs.length} {isFr ? 'champs' : 'fields'}
                </span>
              </div>
              <dl className="divide-y divide-zinc-200/70 rounded-lg border border-zinc-200/80 bg-zinc-50/70 text-xs dark:divide-zinc-800/80 dark:border-zinc-800/80 dark:bg-zinc-900/45">
                {specs.map((spec) => (
                  <div
                    key={spec.key}
                    className="grid grid-cols-[120px_1fr] items-baseline gap-3 px-3 py-2"
                  >
                    <dt className="text-zinc-500 dark:text-zinc-400">{spec.label}</dt>
                    <dd className="break-words text-right font-mono text-[11px] tabular-nums text-zinc-900 dark:text-zinc-100">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })() : asset.colors.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Palette dominante</div>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {activeColorHex
                  ? (() => {
                      const match = asset.colors.find((c) => c.hex === activeColorHex);
                      return match ? `${match.hex} · ${match.coverage}%` : activeColorHex;
                    })()
                  : `${asset.colors[0].hex} · ${asset.colors[0].coverage}%`}
              </span>
            </div>
            <div
              className="group/palette flex flex-row items-center gap-0 py-0.5"
              role="group"
              aria-label="Palette dominante"
              onMouseLeave={() => setActiveColorHex(null)}
            >
              <div className="flex flex-row items-center -space-x-2.5 transition-all duration-200 ease-out group-hover/palette:space-x-1">
                {asset.colors.map((sw, idx) => (
                  <button
                    key={`${sw.hex}-${idx}`}
                    type="button"
                    onClick={() => onFilterByColor(sw.hex)}
                    onMouseEnter={() => setActiveColorHex(sw.hex)}
                    onFocus={() => setActiveColorHex(sw.hex)}
                    onBlur={() => setActiveColorHex(null)}
                    style={{
                      backgroundColor: sw.hex,
                      zIndex: asset.colors.length - idx,
                    }}
                    aria-label={`Filtrer par ${sw.hex} (${sw.coverage}%)`}
                    title={`${sw.hex} · ${sw.coverage}%`}
                    className="relative h-8 w-8 shrink-0 rounded-full ring-2 ring-[#FFFFFF] shadow-sm transition-all duration-200 ease-out hover:z-20 hover:-translate-y-0.5 hover:scale-110 focus:z-20 focus:outline-none focus-visible:ring-accent dark:ring-[#141619]"
                  />
                ))}
              </div>
              <div className="ml-3 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                {asset.colors.length} teinte{asset.colors.length > 1 ? 's' : ''}
              </div>
            </div>
          </div>
        )}

        {/* Tags */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.tags}</div>
          <div className="flex flex-wrap gap-1.5">
            {asset.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded bg-zinc-100 px-2 py-1 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => handleRemoveTag(tag)}
                  className="text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <form onSubmit={handleAddTag} className="flex gap-2">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder={t.addTagPlaceholder}
              className="flex-1 rounded-md border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-accent dark:border-zinc-800"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.notes}</div>
          <textarea
            rows={3}
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            onBlur={() => {
              if (notesDraft !== asset.notes) onUpdate(asset.id, { notes: notesDraft });
            }}
            className="w-full rounded-md border border-zinc-200 bg-transparent p-2.5 text-xs leading-relaxed outline-none focus:border-accent dark:border-zinc-800"
          />
        </div>

        {/* Metadata */}
        <dl className="grid grid-cols-[100px_1fr] gap-y-2 border-t border-zinc-100 pt-4 text-xs dark:border-zinc-800/80">
          {asset.exif && (
            <>
              <dt className="text-zinc-500 dark:text-zinc-400">Appareil</dt>
              <dd className="font-mono text-zinc-800 dark:text-zinc-200">
                {asset.exif.camera} · ISO {asset.exif.iso} · {asset.exif.shutter} · {asset.exif.aperture}
              </dd>
            </>
          )}
          <dt className="text-zinc-500 dark:text-zinc-400">SHA-256</dt>
          <dd className="flex items-center gap-2 font-mono text-zinc-600 dark:text-zinc-400">
            <span className="truncate">{asset.sha256.slice(0, 18)}…</span>
            <button
              type="button"
              onClick={() => copyText(asset.sha256, 'sha')}
              aria-label="Copy SHA-256"
              className="text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {copiedKey === 'sha' ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </dd>
          {safeHref && (
            <>
              <dt className="text-zinc-500 dark:text-zinc-400">{t.sourceUrl}</dt>
              <dd className="truncate">
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                >
                  {safeHref.replace(/^https?:\/\//, '')}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </dd>
            </>
          )}
          {asset.kind !== 'audio' && asset.kind !== 'video' &&
            Object.entries(asset.customFields)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <React.Fragment key={k}>
                  <dt className="capitalize text-zinc-500 dark:text-zinc-400">{k}</dt>
                  <dd className="text-zinc-800 dark:text-zinc-200">{v}</dd>
                </React.Fragment>
              ))}
        </dl>

        {/* Actions: Similar & Plugins */}
        <div className="space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => onFindSimilar(asset)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t.findSimilar}
          </button>
          {installedPlugins.length > 0 && (
            <div className="grid grid-cols-1 gap-1.5 pt-1">
              {installedPlugins.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onRunPlugin(pl.id, asset.id)}
                  className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <span>{pl.commandLabel}</span>
                  <span className="font-mono text-[10px] text-zinc-400">Plug-in</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Remove / Trash Actions */}
      <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
        {asset.trashed ? (
          <button
            type="button"
            onClick={() => onTrashToggle(asset.id)}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.restore}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onTrashToggle(asset.id)}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t.moveToTrash}
          </button>
        )}
        <button
          type="button"
          onClick={() => (confirmDelete ? onDeleteForever(asset.id) : setConfirmDelete(true))}
          className="rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
        >
          {confirmDelete
            ? t.restore === 'Restaurer'
              ? 'Confirmer · fichier conservé'
              : 'Confirm · keep file'
            : t.restore === 'Restaurer'
              ? 'Supprimer de l’interface'
              : 'Remove from app'}
        </button>
      </div>
    </aside>
  );
};
