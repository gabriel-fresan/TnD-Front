import { useEffect, useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import CenterFocusStrong from '@mui/icons-material/CenterFocusStrong';
import PersonOutline from '@mui/icons-material/PersonOutline';
import { AssetPreset, EMPTY_MAP, MapSel, Point, RemoteCursor, fitMap, hitTest, normMap, sendCursor, useCursors, useMapStore } from '@td/core';
import { useM3 } from '../../theme';
import { CursorLayer } from './CursorLayer';

export { readImage } from '../../components/image';

const lum = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return 0.5; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const NO_CURSORS: Record<string, RemoteCursor> = {};
const pathOf = (pts: Point[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
type Op =
  | { t: 'pan'; sx: number; sy: number; vx: number; vy: number }
  | { t: 'move'; sel: MapSel; dx: number; dy: number }
  | { t: 'resize'; sel: MapSel; x: number; y: number }
  | { t: 'rotate'; sel: MapSel; cx: number; cy: number }
  | { t: 'pen'; pts: Point[]; id: string }
  | { t: 'shape'; sel: MapSel; start: Point; a0: Point };      // arrastar um traço ou uma parede já postos

export function MapCanvas({ tableId, canTokens, canEdit }: { tableId: string; canTokens: boolean; canEdit: boolean }) {
  const { c, resolve } = useM3();
  const ref = useRef<SVGSVGElement>(null);
  const raw = useMapStore((s) => s.maps[tableId]);
  const map = raw ? normMap(raw) : EMPTY_MAP;
  const { pending, tool, armed, selected, pen } = useMapStore();
  const st = useMapStore.getState();
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const touched = useRef(false), hasContent = map.tokens.length + map.walls.length + map.images.length + map.strokes.length > 0;
  useEffect(() => { touched.current = false; }, [tableId]);
  useEffect(() => { const el = ref.current; if (!el || touched.current) return; const r = el.getBoundingClientRect(); if (r.width > 80 && r.height > 80) setView(fitMap(useMapStore.getState().maps[tableId], r.width, r.height)); }, [tableId, hasContent]);   // ao entrar, enquadra o que há no mapa
  const [op, setOp] = useState<Op | null>(null);
  const livePush = useRef(0);
  const cursors = useCursors((s) => s.byMap[tableId]) ?? NO_CURSORS;
  const [hover, setHover] = useState<Point | null>(null);
  const [space, setSpace] = useState(false);
  const bg = resolve(map.bg.color) ?? c.surfaceContainerLowest;
  const dark = lum(bg) < 0.5; const gridColor = dark ? '#ffffff' : '#000000';

  const cell = map.bg.size, snapOn = !!map.bg.snap;
  const snapTo = (p: Point, mode: 'corner' | 'center', alt = false): Point => { if (snapOn === alt) return p; const q = mode === 'center' ? 0.5 : 0; return { x: (Math.round(p.x / cell - q) + q) * cell, y: (Math.round(p.y / cell - q) + q) * cell }; };
  const world = (e: { clientX: number; clientY: number }): Point => { const r = ref.current!.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k }; };
  const allowedFor = (s: MapSel) => (s.kind === 'token' ? canTokens : canEdit);
  const itemOf = (s: MapSel) => s.kind === 'token' ? map.tokens.find((t) => t.id === s.id) : s.kind === 'image' ? map.images.find((i) => i.id === s.id) : s.kind === 'stroke' ? map.strokes.find((i) => i.id === s.id) : map.walls.find((i) => i.id === s.id);
  /** Ponto de referência (o primeiro) de um traço/parede, lido do estado mais novo. */
  const anchorOf = (s: MapSel): Point | undefined => { const m = normMap(useMapStore.getState().maps[tableId]); return s.kind === 'stroke' ? m.strokes.find((x) => x.id === s.id)?.points[0] : m.walls.find((x) => x.id === s.id)?.from; };

  // zoom com a roda (listener não-passivo) e atalhos
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect(); const mx = e.clientX - r.left, my = e.clientY - r.top;
      setView((v) => { const k = Math.min(4, Math.max(0.2, v.k * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); const wx = (mx - v.x) / v.k, wy = (my - v.y) / v.k; return { k, x: mx - wx * k, y: my - wy * k }; });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.type === 'keydown' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && canEdit !== false) { e.preventDefault(); const st = useMapStore.getState(); if (e.shiftKey) st.redo(tableId); else st.undo(tableId); return; }
      if (e.type === 'keydown' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && canEdit !== false) { e.preventDefault(); useMapStore.getState().redo(tableId); return; }
      if (e.code === 'Space') { setSpace(e.type === 'keydown'); if (e.type === 'keydown') e.preventDefault(); }
      if (e.type === 'keydown' && (e.key === 'Delete' || e.key === 'Backspace')) { const s = useMapStore.getState().selected; if (s && allowedFor(s)) useMapStore.getState().removeItem(tableId, s); }
    };
    window.addEventListener('keydown', key); window.addEventListener('keyup', key);
    return () => { el.removeEventListener('wheel', wheel); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); };
  }, [tableId, canTokens, canEdit]);

  const down = (e: React.PointerEvent) => {
    touched.current = true;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const p = world(e);
    if (e.button === 1 || space) return setOp({ t: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y });
    const tol = 8 / view.k;
    if (tool === 'select') {
      // alças do item selecionado
      if (selected && allowedFor(selected)) {
        const it = itemOf(selected);
        if (it && selected.kind === 'image') {
          const im = it as typeof map.images[number]; const cx = im.x + im.w / 2, cy = im.y + im.h / 2; const rot = ((im.rotation ?? 0) * Math.PI) / 180;
          const rotate = (q: Point) => ({ x: cx + (q.x - cx) * Math.cos(rot) - (q.y - cy) * Math.sin(rot), y: cy + (q.x - cx) * Math.sin(rot) + (q.y - cy) * Math.cos(rot) });
          const hr = rotate({ x: im.x + im.w, y: im.y + im.h }), hrot = rotate({ x: cx, y: im.y - 28 / view.k });
          if (Math.hypot(p.x - hr.x, p.y - hr.y) < 10 / view.k) return setOp({ t: 'resize', sel: selected, x: im.x, y: im.y });
          if (Math.hypot(p.x - hrot.x, p.y - hrot.y) < 10 / view.k) return setOp({ t: 'rotate', sel: selected, cx, cy });
        }
        if (it && selected.kind === 'token') {
          const tk = it as typeof map.tokens[number]; const s = tk.size ?? 24;
          if (Math.hypot(p.x - (tk.x + s / 2), p.y - (tk.y + s / 2)) < 9 / view.k) return setOp({ t: 'resize', sel: selected, x: tk.x, y: tk.y });
        }
      }
      const hit = hitTest(map, p, tol);
      if (hit && allowedFor(hit)) {
        st.select(hit); st.raise(tableId, hit);
        const it = itemOf(hit);
        if (hit.kind === 'stroke' || hit.kind === 'wall') { const a0 = anchorOf(hit); return a0 ? setOp({ t: 'shape', sel: hit, start: p, a0 }) : setOp(null); }
        return setOp({ t: 'move', sel: hit, dx: p.x - (it as { x: number }).x, dy: p.y - (it as { y: number }).y });
      }
      st.select(null);
      return setOp({ t: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y });
    }
    if (tool === 'pen') { if (canEdit) setOp({ t: 'pen', pts: [p], id: st.newId() }); return; }
    const allowed = tool === 'draw' ? canEdit : canTokens && !(tool === 'tokens' && armed && armed.kind !== 'token' && !canEdit);
    if (allowed) st.tap(tableId, tool === 'erase' ? p : snapTo(p, tool === 'draw' ? 'corner' : 'center', e.altKey), 24 / view.k, { canEdit });
  };
  const move = (e: React.PointerEvent) => {
    const p = world(e); sendCursor(tableId, p.x, p.y);
    if (tool === 'draw' && pending) setHover(snapTo(p, 'corner', e.altKey));
    if (!op) return;
    if (op.t === 'pan') return setView((v) => ({ ...v, x: op.vx + (e.clientX - op.sx), y: op.vy + (e.clientY - op.sy) }));
    if (op.t === 'shape') { const cur = anchorOf(op.sel); if (!cur) return; const target = snapTo({ x: op.a0.x + p.x - op.start.x, y: op.a0.y + p.y - op.start.y }, 'corner', e.altKey); const dx = target.x - cur.x, dy = target.y - cur.y; if (dx || dy) st.updateShape(tableId, op.sel, { dx, dy }); return; }
    if (op.t === 'move') { const q = { x: p.x - op.dx, y: p.y - op.dy }; return st.updateItem(tableId, op.sel, snapTo(q, op.sel.kind === 'token' ? 'center' : 'corner', e.altKey)); }
    if (op.t === 'resize') { const sp = snapTo(p, 'corner', e.altKey); const w = Math.max(16, sp.x - op.x), h = Math.max(16, sp.y - op.y); return st.updateItem(tableId, op.sel, op.sel.kind === 'token' ? { size: Math.max(16, Math.round(Math.max(w, h) * 2)) } : { w, h: e.shiftKey ? (itemOf(op.sel) as { h: number; w: number }).h / (itemOf(op.sel) as { w: number }).w * w : h }); }
    if (op.t === 'rotate') { let a = (Math.atan2(p.y - op.cy, p.x - op.cx) * 180) / Math.PI + 90; a = Math.round(a); if (e.shiftKey) a = Math.round(a / 15) * 15; return st.updateItem(tableId, op.sel, { rotation: a }); }
    if (op.t === 'pen') { const last = op.pts.at(-1)!; if (Math.hypot(p.x - last.x, p.y - last.y) > 2 / view.k) { const pts = [...op.pts, p]; setOp({ t: 'pen', pts, id: op.id });
      if (pts.length > 1 && performance.now() - livePush.current > 90) { livePush.current = performance.now(); st.putStroke(tableId, { id: op.id, points: pts, color: pen.color, width: pen.width }); } } }   // o traço cresce para os outros enquanto você desenha
  };
  const up = () => {
    if (op?.t === 'pen' && op.pts.length) st.putStroke(tableId, { id: op.id, points: op.pts.length === 1 ? [op.pts[0], { x: op.pts[0].x + 0.1, y: op.pts[0].y }] : op.pts, color: pen.color, width: pen.width });
    setOp(null);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-td-asset'); if (!raw) return;
    const a = JSON.parse(raw) as AssetPreset;
    if (a.kind === 'token' ? canTokens : canEdit) st.place(tableId, a, snapTo(world(e), a.kind === 'token' ? 'center' : 'corner', e.altKey));
  };
  const cursor = op?.t === 'pan' || space ? 'grabbing' : tool === 'select' ? 'default' : tool === 'tokens' ? 'copy' : tool === 'erase' ? 'not-allowed' : 'crosshair';
  const k = view.k, hs = 6 / k;
  const selItem = selected ? itemOf(selected) : undefined;

  return (
    <Box sx={{ position: 'absolute', inset: 0, cursor, touchAction: 'none', userSelect: 'none' }}>
      <svg ref={ref} width="100%" height="100%" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDragOver={(e) => e.preventDefault()} onDrop={onDrop} role="application" aria-label="mapa">
        <defs>
          {map.bg.grid === 'dots' && <pattern id="grid" width={map.bg.size} height={map.bg.size} patternUnits="userSpaceOnUse" patternTransform={`translate(${view.x},${view.y}) scale(${k})`}><circle cx="1.5" cy="1.5" r="1.2" fill={gridColor} opacity=".3" /></pattern>}
          {map.bg.grid === 'lines' && <pattern id="grid" width={map.bg.size} height={map.bg.size} patternUnits="userSpaceOnUse" patternTransform={`translate(${view.x},${view.y}) scale(${k})`}><path d={`M ${map.bg.size} 0 L 0 0 0 ${map.bg.size}`} fill="none" stroke={gridColor} strokeOpacity=".18" strokeWidth="1" /></pattern>}
        </defs>
        <rect width="100%" height="100%" fill={bg} />
        <g transform={`translate(${view.x},${view.y}) scale(${k})`}>
          {map.bg.image && (() => {
            const im = map.bg.image, sc = map.bg.imgScale ?? 1, w = im.w * sc, h = im.h * sc, rep = map.bg.repeat ?? 'none';
            if (rep === 'none') return <image href={im.uri} x={0} y={0} width={w} height={h} preserveAspectRatio="none" />;
            const BIG = 200000;      // ladrilho: um padrão SVG preenche um retângulo enorme (ou uma faixa, em x/y)
            return <><defs><pattern id="bgtile" width={w} height={h} patternUnits="userSpaceOnUse"><image href={im.uri} width={w} height={h} preserveAspectRatio="none" /></pattern></defs>
              <rect x={rep === 'y' ? 0 : -BIG} y={rep === 'x' ? 0 : -BIG} width={rep === 'y' ? w : 2 * BIG} height={rep === 'x' ? h : 2 * BIG} fill="url(#bgtile)" /></>;
          })()}
        </g>
        {map.bg.grid !== 'none' && <rect width="100%" height="100%" fill="url(#grid)" pointerEvents="none" />}
        <g transform={`translate(${view.x},${view.y}) scale(${k})`}>
          {map.images.map((i) => <image key={i.id} href={i.uri} x={i.x} y={i.y} width={i.w} height={i.h} preserveAspectRatio="none" transform={i.rotation ? `rotate(${i.rotation} ${i.x + i.w / 2} ${i.y + i.h / 2})` : undefined} />)}
          {map.strokes.map((s) => <g key={s.id}>{selected?.kind === 'stroke' && selected.id === s.id && <path d={pathOf(s.points)} fill="none" stroke={c.primary} strokeOpacity=".35" strokeWidth={s.width + 8 / k} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />}<path d={pathOf(s.points)} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" /></g>)}
          {op?.t === 'pen' && <path d={pathOf(op.pts)} fill="none" stroke={pen.color} strokeWidth={pen.width} strokeLinecap="round" strokeLinejoin="round" opacity=".8" />}
          {map.walls.map((w) => <g key={w.id}>{selected?.kind === 'wall' && selected.id === w.id && <line x1={w.from.x} y1={w.from.y} x2={w.to.x} y2={w.to.y} stroke={c.primary} strokeOpacity=".35" strokeWidth={(w.width ?? 5) + 8 / k} strokeLinecap="round" pointerEvents="none" />}<line x1={w.from.x} y1={w.from.y} x2={w.to.x} y2={w.to.y} stroke={w.color ?? c.onSurface} strokeWidth={w.width ?? 5} strokeLinecap="square" /></g>)}
          {pending && hover && <line x1={pending.x} y1={pending.y} x2={hover.x} y2={hover.y} stroke={c.primary} strokeWidth="3" strokeDasharray="6 4" />}
          {pending && <circle cx={pending.x} cy={pending.y} r={6 / k} fill={c.primary} />}
          <CursorLayer cursors={cursors} k={k} />
          {map.tokens.map((t) => { const s = t.size ?? 24; return t.uri ? (
            <g key={t.id} transform={t.rotation ? `rotate(${t.rotation} ${t.x} ${t.y})` : undefined}>
              <image href={t.uri} x={t.x - s / 2} y={t.y - s / 2} width={s} height={s} />
              {t.label && <text x={t.x} y={t.y + s / 2 + 12} textAnchor="middle" fontSize="11" fontWeight="500" fill={dark ? '#fff' : '#000'} stroke={bg} strokeWidth="3" paintOrder="stroke">{t.label}</text>}
            </g>
          ) : <g key={t.id} transform={`translate(${t.x - 12},${t.y - 12})`} style={{ color: c.primary }}><PersonOutline width={24} height={24} color="inherit" /></g>; })}
          {/* seleção e alças */}
          {selected && selItem && selected.kind === 'image' && (() => { const im = selItem as typeof map.images[number]; const cx = im.x + im.w / 2, cy = im.y + im.h / 2; return (
            <g transform={im.rotation ? `rotate(${im.rotation} ${cx} ${cy})` : undefined} pointerEvents="none">
              <rect x={im.x} y={im.y} width={im.w} height={im.h} fill="none" stroke={c.primary} strokeWidth={2 / k} />
              <line x1={cx} y1={im.y} x2={cx} y2={im.y - 28 / k} stroke={c.tertiary} strokeWidth={2 / k} />
              <circle cx={cx} cy={im.y - 28 / k} r={hs} fill={c.tertiary} stroke={bg} strokeWidth={1.5 / k} />
              <circle cx={im.x + im.w} cy={im.y + im.h} r={hs} fill={c.primary} stroke={bg} strokeWidth={1.5 / k} />
            </g>); })()}
          {selected && selItem && selected.kind === 'token' && (() => { const tk = selItem as typeof map.tokens[number]; const s = tk.size ?? 24; return (
            <g pointerEvents="none"><circle cx={tk.x} cy={tk.y} r={s / 2 + 3 / k} fill="none" stroke={c.primary} strokeWidth={2 / k} /><circle cx={tk.x + s / 2} cy={tk.y + s / 2} r={hs} fill={c.primary} stroke={bg} strokeWidth={1.5 / k} /></g>); })()}
        </g>
      </svg>
      <Box sx={{ position: 'absolute', left: { xs: 8, sm: 12 }, bottom: { xs: 100, sm: 12 }, display: 'flex', alignItems: 'center', gap: 0.25, bgcolor: c.surfaceContainerHigh, borderRadius: 3, boxShadow: 1 }}>
        <IconButton size="small" aria-label="diminuir zoom" onClick={() => setView((v) => ({ ...v, k: Math.max(0.2, v.k / 1.2) }))}><Remove fontSize="small" /></IconButton>
        <Typography variant="caption" sx={{ minWidth: 38, textAlign: 'center' }}>{Math.round(k * 100)}%</Typography>
        <IconButton size="small" aria-label="aumentar zoom" onClick={() => setView((v) => ({ ...v, k: Math.min(4, v.k * 1.2) }))}><Add fontSize="small" /></IconButton>
        <IconButton size="small" aria-label="centralizar mapa" onClick={() => { touched.current = false; const r = ref.current?.getBoundingClientRect(); if (r) setView(fitMap(useMapStore.getState().maps[tableId], r.width, r.height)); }}><CenterFocusStrong fontSize="small" /></IconButton>
      </Box>
    </Box>
  );
}
