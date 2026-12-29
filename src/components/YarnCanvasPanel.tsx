import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Grid,
  Lock,
  Minus,
  MousePointer2,
  Palette,
  PenTool,
  Plus,
  StickyNote,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { AssetItem, CanvasBoard, CanvasNode, CanvasStroke, LocaleCode } from '../types';
import { AssetThumbnail } from './AssetThumbnail';

interface YarnCanvasPanelProps {
  board: CanvasBoard;
  assets: AssetItem[];
  locale: LocaleCode;
  onUpdateBoard: (board: CanvasBoard) => void;
  onSelectAsset: (assetId: string) => void;
}

type ToolMode = 'select' | 'brush' | 'arrow';

const SWATCH_COLORS = ['#2B5F56', '#2B4257', '#B35D4B', '#E3B478', '#7C5C8A', '#383B3D'];

export const YarnCanvasPanel: React.FC<YarnCanvasPanelProps> = ({
  board,
  assets,
  locale,
  onUpdateBoard,
  onSelectAsset,
}) => {
  const isFr = locale === 'fr';
  const [tool, setTool] = useState<ToolMode>('select');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [brushColor, setBrushColor] = useState('#2B5F56');
  const [activeStroke, setActiveStroke] = useState<CanvasStroke | null>(null);

  const dragRef = useRef<{
    kind: 'node' | 'pan';
    nodeId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const assetMap = useMemo(() => {
    const m = new Map<string, AssetItem>();
    for (const a of assets) m.set(a.id, a);
    return m;
  }, [assets]);

  const activeAssets = useMemo(() => assets.filter((a) => !a.trashed), [assets]);

  const toCanvasPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const addAssetNode = (asset: AssetItem) => {
    const idx = board.nodes.length;
    const node: CanvasNode = {
      id: `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: 'asset',
      assetId: asset.id,
      x: 80 + (idx % 4) * 230,
      y: 80 + Math.floor(idx / 4) * 210,
      width: 200,
      height: 170,
      locked: false,
    };
    onUpdateBoard({ ...board, nodes: [...board.nodes, node], updatedAt: Date.now() });
    setSelectedNodeId(node.id);
    setShowPicker(false);
  };

  const addNoteNode = () => {
    const node: CanvasNode = {
      id: `note-${Date.now()}`,
      type: 'note',
      x: 160 + (board.nodes.length % 3) * 60,
      y: 120 + (board.nodes.length % 3) * 40,
      width: 210,
      height: 130,
      text: isFr ? 'Note de direction artistique…' : 'Creative direction note…',
      color: '#F6EFC9',
      locked: false,
    };
    onUpdateBoard({ ...board, nodes: [...board.nodes, node], updatedAt: Date.now() });
    setSelectedNodeId(node.id);
  };

  const addColorCard = () => {
    const hex = SWATCH_COLORS[board.nodes.length % SWATCH_COLORS.length];
    const node: CanvasNode = {
      id: `color-${Date.now()}`,
      type: 'color',
      x: 240 + (board.nodes.length % 4) * 40,
      y: 260,
      width: 140,
      height: 110,
      color: hex,
      text: hex,
      locked: false,
    };
    onUpdateBoard({ ...board, nodes: [...board.nodes, node], updatedAt: Date.now() });
    setSelectedNodeId(node.id);
  };

  const tidyGrid = () => {
    const nextNodes = board.nodes.map((node, i) => ({
      ...node,
      x: 64 + (i % 4) * 240,
      y: 64 + Math.floor(i / 4) * 220,
    }));
    onUpdateBoard({ ...board, nodes: nextNodes, updatedAt: Date.now() });
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const toggleLockSelected = () => {
    if (!selectedNodeId) return;
    const nextNodes = board.nodes.map((n) =>
      n.id === selectedNodeId ? { ...n, locked: !n.locked } : n
    );
    onUpdateBoard({ ...board, nodes: nextNodes, updatedAt: Date.now() });
  };

  const deleteSelected = () => {
    if (!selectedNodeId) return;
    const nextNodes = board.nodes.filter((n) => n.id !== selectedNodeId);
    onUpdateBoard({ ...board, nodes: nextNodes, updatedAt: Date.now() });
    setSelectedNodeId(null);
  };

  const clearStrokes = () => {
    onUpdateBoard({ ...board, strokes: [], updatedAt: Date.now() });
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool === 'brush' || tool === 'arrow') {
      const pt = toCanvasPoint(e.clientX, e.clientY);
      setActiveStroke({
        id: `str-${Date.now()}`,
        kind: tool,
        color: brushColor,
        width: 2.5,
        points: [pt],
      });
      return;
    }
    setSelectedNodeId(null);
    dragRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeStroke) {
      const pt = toCanvasPoint(e.clientX, e.clientY);
      if (activeStroke.kind === 'arrow') {
        setActiveStroke({ ...activeStroke, points: [activeStroke.points[0], pt] });
      } else {
        setActiveStroke({ ...activeStroke, points: [...activeStroke.points, pt] });
      }
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === 'pan') {
      setPan({ x: drag.origX + (e.clientX - drag.startX), y: drag.origY + (e.clientY - drag.startY) });
    } else if (drag.kind === 'node' && drag.nodeId) {
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      const nextNodes = board.nodes.map((n) =>
        n.id === drag.nodeId ? { ...n, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy) } : n
      );
      onUpdateBoard({ ...board, nodes: nextNodes, updatedAt: Date.now() });
    }
  };

  const handleStagePointerUp = () => {
    if (activeStroke && activeStroke.points.length >= 2) {
      onUpdateBoard({
        ...board,
        strokes: [...board.strokes, activeStroke],
        updatedAt: Date.now(),
      });
    }
    setActiveStroke(null);
    dragRef.current = null;
  };

  const startNodeDrag = (e: React.PointerEvent, node: CanvasNode) => {
    if (tool !== 'select') return;
    e.stopPropagation();
    setSelectedNodeId(node.id);
    if (node.locked) return;
    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
  };

  const allStrokes = activeStroke ? [...board.strokes, activeStroke] : board.strokes;
  const selectedNode = board.nodes.find((n) => n.id === selectedNodeId);

  return (
    <div
      data-testid="yarn-canvas-panel"
      className="relative flex h-[calc(100vh-4rem)] flex-col overflow-hidden"
    >
      {/* Top Canvas Header */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E0D7] bg-white/80 px-5 py-3 backdrop-blur-md dark:border-[#262930] dark:bg-zinc-950/75">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {isFr ? 'Canvas Yarn' : 'Yarn Canvas'}
          </h1>
          <span className="font-mono text-[11px] tabular-nums text-[#6B675E] dark:text-zinc-400">
            {board.nodes.length} {isFr ? 'éléments' : 'items'} · {board.strokes.length}{' '}
            {isFr ? 'tracés' : 'strokes'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="canvas-add-asset-btn"
            onClick={() => setShowPicker((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            {isFr ? 'Ajouter un fichier' : 'Add asset'}
          </button>
          <button
            type="button"
            onClick={addNoteNode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <StickyNote className="h-3.5 w-3.5" />
            {isFr ? 'Note' : 'Note'}
          </button>
          <button
            type="button"
            onClick={addColorCard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Palette className="h-3.5 w-3.5" />
            {isFr ? 'Nuancier' : 'Swatch'}
          </button>
          <button
            type="button"
            onClick={tidyGrid}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D7] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#262930] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Grid className="h-3.5 w-3.5" />
            {isFr ? 'Aligner' : 'Tidy'}
          </button>
        </div>
      </div>

      {/* Asset Picker Drawer */}
      {showPicker && (
        <div className="absolute right-4 top-16 z-30 w-72 rounded-xl border border-[#E4E0D7] bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-[#262930] dark:bg-zinc-900/95">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
              {isFr ? 'Choisir un asset' : 'Pick an asset'}
            </span>
            <button
              type="button"
              onClick={() => setShowPicker(false)}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              ×
            </button>
          </div>
          <div className="max-h-64 space-y-1.5 overflow-y-auto">
            {activeAssets.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => addAssetNode(a)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <span className="font-mono text-[10px] uppercase text-zinc-400">{a.ext}</span>
                <span className="truncate text-zinc-800 dark:text-zinc-200">{a.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Infinite Canvas Stage */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerLeave={handleStagePointerUp}
        className={`relative flex-1 overflow-hidden bg-[#F5F2EB]/60 dark:bg-[#0D0F12]/80 ${
          tool === 'select' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(120,120,120,0.22) 1px, transparent 1px)',
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        <div
          className="absolute inset-0 origin-top-left"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          {/* SVG Strokes / Arrows */}
          <svg className="pointer-events-none absolute inset-0 h-[3000px] w-[3000px] overflow-visible">
            <defs>
              <marker id="yarn-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill={brushColor} />
              </marker>
            </defs>
            {allStrokes.map((st) => {
              if (st.points.length < 2) return null;
              if (st.kind === 'arrow') {
                const a = st.points[0];
                const b = st.points[st.points.length - 1];
                return (
                  <line
                    key={st.id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={st.color}
                    strokeWidth={st.width}
                    strokeLinecap="round"
                    markerEnd="url(#yarn-arrow)"
                  />
                );
              }
              const d = st.points
                .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                .join(' ');
              return (
                <path
                  key={st.id}
                  d={d}
                  fill="none"
                  stroke={st.color}
                  strokeWidth={st.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}
          </svg>

          {/* Canvas Nodes */}
          {board.nodes.map((node) => {
            const selected = node.id === selectedNodeId;
            const asset = node.assetId ? assetMap.get(node.assetId) : undefined;
            return (
              <div
                key={node.id}
                onPointerDown={(e) => startNodeDrag(e, node)}
                onDoubleClick={() => {
                  if (node.type === 'asset' && asset) onSelectAsset(asset.id);
                }}
                style={{ left: node.x, top: node.y, width: node.width }}
                className={`absolute rounded-xl border bg-white/95 shadow-sm transition-shadow dark:bg-zinc-900/95 ${
                  selected
                    ? 'border-accent ring-2 ring-accent/30 shadow-lg'
                    : 'border-[#E4E0D7] dark:border-[#262930]'
                } ${node.locked ? 'cursor-not-allowed' : 'cursor-move'}`}
              >
                {node.locked && (
                  <span className="absolute right-1.5 top-1.5 z-10 rounded bg-black/50 p-1 text-white">
                    <Lock className="h-3 w-3" />
                  </span>
                )}

                {node.type === 'asset' && asset && (
                  <div className="overflow-hidden rounded-xl">
                    <div className="h-36 w-full overflow-hidden">
                      <AssetThumbnail asset={asset} isPlaying={false} />
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-zinc-200/70 px-2.5 py-1.5 dark:border-zinc-800">
                      <span className="truncate text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                        {asset.name}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-zinc-400">
                        {asset.ext}
                      </span>
                    </div>
                  </div>
                )}

                {node.type === 'note' && (
                  <textarea
                    value={node.text ?? ''}
                    onChange={(e) => {
                      const nextNodes = board.nodes.map((n) =>
                        n.id === node.id ? { ...n, text: e.target.value } : n
                      );
                      onUpdateBoard({ ...board, nodes: nextNodes, updatedAt: Date.now() });
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    rows={4}
                    className="w-full resize-none rounded-xl bg-[#F6EFC9]/90 p-3 text-xs text-zinc-900 outline-none dark:bg-amber-200/90 dark:text-zinc-900"
                  />
                )}

                {node.type === 'color' && (
                  <div className="overflow-hidden rounded-xl">
                    <div className="h-16 w-full" style={{ backgroundColor: node.color || '#2B5F56' }} />
                    <div className="px-2.5 py-1.5 font-mono text-[11px] font-medium text-zinc-700 dark:text-zinc-200">
                      {node.color}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Floating Toolbar (Yarn v1.8) */}
        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-[#E4E0D7] bg-white/95 p-1.5 shadow-lg backdrop-blur-md dark:border-[#262930] dark:bg-zinc-900/95">
          {(
            [
              { id: 'select', icon: MousePointer2, label: isFr ? 'Sélection' : 'Select' },
              { id: 'brush', icon: PenTool, label: isFr ? 'Pinceau' : 'Brush' },
              { id: 'arrow', icon: ArrowRight, label: isFr ? 'Flèche' : 'Arrow' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                onClick={() => setTool(item.id)}
                className={`rounded-lg p-2 transition-colors ${
                  tool === item.id
                    ? 'bg-accent text-accent-fg'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}

          <div className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
          <div className="flex items-center gap-1 px-1">
            {SWATCH_COLORS.slice(0, 4).map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={hex}
                onClick={() => setBrushColor(hex)}
                className={`h-4 w-4 rounded-full border ${
                  brushColor === hex ? 'scale-110 border-zinc-900 dark:border-white' : 'border-transparent'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          {selectedNode && (
            <>
              <div className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
              <button
                type="button"
                onClick={toggleLockSelected}
                aria-label={selectedNode.locked ? 'Unlock' : 'Lock'}
                className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {selectedNode.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                aria-label={isFr ? 'Supprimer du canvas' : 'Remove from canvas'}
                className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}

          {board.strokes.length > 0 && (
            <>
              <div className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
              <button
                type="button"
                onClick={clearStrokes}
                className="rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                {isFr ? 'Effacer tracés' : 'Clear ink'}
              </button>
            </>
          )}
        </div>

        {/* Bottom-Right Zoom & Minimap Readout */}
        <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1 rounded-lg border border-[#E4E0D7] bg-white/90 px-2 py-1 font-mono text-[11px] tabular-nums text-zinc-600 backdrop-blur-md dark:border-[#262930] dark:bg-zinc-900/90 dark:text-zinc-300">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="p-1 hover:text-zinc-900 dark:hover:text-white"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="min-w-[3.25rem] text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="p-1 hover:text-zinc-900 dark:hover:text-white"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
