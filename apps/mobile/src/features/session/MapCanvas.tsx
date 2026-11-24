import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, Defs, G, Image as SvgImage, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import { IconButton } from 'react-native-paper';
import { EMPTY_MAP, MapSel, Point, RemoteCursor, TokenGen, hitTest, fitMap, normMap, sendCursor, useCursors, useMapStore } from '@td/core';
import { useM3 } from '../../theme';
import { CursorLayer } from './CursorLayer';

const lum = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return 0.5; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const NO_CURSORS: Record<string, RemoteCursor> = {};
const pathOf = (pts: Point[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
const Gen = ({ g, x, y, size }: { g: TokenGen; x: number; y: number; size: number }) => (
  <G transform={`translate(${x},${y}) scale(${size / 96})`}>
    {g.shape === 'circle' ? <Circle cx={48} cy={48} r={42} fill={g.color} stroke="#fff" strokeWidth={5} /> : <Rect x={8} y={14} width={80} height={68} rx={10} fill={g.color} stroke="#fff" strokeWidth={5} />}
    <SvgText x={48} y={58} textAnchor="middle" fontSize={30} fontWeight="bold" fill="#fff">{g.text}</SvgText>
  </G>
);
type Op = { t: 'pan'; sx: number; sy: number; vx: number; vy: number } | { t: 'move'; sel: MapSel; dx: number; dy: number } | { t: 'resize'; sel: MapSel; x: number; y: number }
  | { t: 'rotate'; sel: MapSel; cx: number; cy: number } | { t: 'pen'; id: string } | { t: 'shape'; sel: MapSel; start: Point; a0: Point } | { t: 'pinch'; d0: number; k0: number; mx: number; my: number; x0: number; y0: number };
type Touch = { pageX: number; pageY: number; locationX?: number; locationY?: number };
type Ev = { nativeEvent: { locationX: number; locationY: number; pageX: number; pageY: number; touches: Touch[] } };
const MIN_K = 0.25, MAX_K = 5;
const zoomAbout = (v: { x: number; y: number; k: number }, f: number, cx: number, cy: number) => { const k = Math.min(MAX_K, Math.max(MIN_K, v.k * f)); const wx = (cx - v.x) / v.k, wy = (cy - v.y) / v.k; return { k, x: cx - wx * k, y: cy - wy * k }; };

export function MapCanvas({ tableId, canTokens, canEdit, height = 380, controlsBottom = 8 }: { tableId: string; canTokens: boolean; canEdit: boolean; height?: number; /** distância do zoom até a base (fica acima da barra rápida e da gaveta) */ controlsBottom?: number }) {
  const { c, resolve } = useM3();
  const raw = useMapStore((s) => s.maps[tableId]); const map = raw ? normMap(raw) : EMPTY_MAP;
  const { pending, tool, armed, selected, pen } = useMapStore(); const st = useMapStore.getState();
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [size, setSize] = useState({ w: 360, h: height });
  const touched = useRef(false), hasContent = map.tokens.length + map.walls.length + map.images.length + map.strokes.length > 0;
  useEffect(() => { touched.current = false; }, [tableId]);
  useEffect(() => { if (!touched.current && size.w > 80 && size.h > 80) setView(fitMap(useMapStore.getState().maps[tableId], size.w, size.h)); }, [tableId, size.w, size.h, hasContent]);   // ao entrar, enquadra o que há no mapa
  const [pts, setPts] = useState<Point[]>([]);
  const op = useRef<Op | null>(null);
  const livePush = useRef(0);
  const cursors = useCursors((s) => s.byMap[tableId]) ?? NO_CURSORS;
  const bg = resolve(map.bg.color) ?? c.surfaceContainerLowest; const dark = lum(bg) < 0.5; const grid = dark ? '#ffffff' : '#000000';
  const world = (lx: number, ly: number): Point => ({ x: (lx - view.x) / view.k, y: (ly - view.y) / view.k });
  const allowedFor = (s: MapSel) => (s.kind === 'token' ? canTokens : canEdit);
  const itemOf = (s: MapSel) => s.kind === 'token' ? map.tokens.find((t) => t.id === s.id) : s.kind === 'image' ? map.images.find((i) => i.id === s.id) : s.kind === 'stroke' ? map.strokes.find((i) => i.id === s.id) : map.walls.find((i) => i.id === s.id);
  const anchorOf = (s: MapSel): Point | undefined => { const m = normMap(useMapStore.getState().maps[tableId]); return s.kind === 'stroke' ? m.strokes.find((x) => x.id === s.id)?.points[0] : m.walls.find((x) => x.id === s.id)?.from; };
  const dist2 = (t: Touch[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
  const mid = (t: Touch[]) => ({ x: ((t[0].locationX ?? t[0].pageX) + (t[1].locationX ?? t[1].pageX)) / 2, y: ((t[0].locationY ?? t[0].pageY) + (t[1].locationY ?? t[1].pageY)) / 2 });
  const startPinch = (t: Touch[]) => { const m = mid(t); op.current = { t: 'pinch', d0: Math.max(1, dist2(t)), k0: view.k, mx: m.x, my: m.y, x0: view.x, y0: view.y }; };
  const root = useRef<React.ComponentRef<typeof View>>(null);
  // roda do mouse (web): zoom em torno do cursor
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = root.current as unknown as HTMLElement | null; if (!el?.addEventListener) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); setView((v) => zoomAbout(v, e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top)); };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, []);

  const onGrant = (e: Ev) => {
    const ne = e.nativeEvent;
    if (ne.touches?.length >= 2) { startPinch(ne.touches); return; }
    const p = world(ne.locationX, ne.locationY), tol = 14 / view.k;
    if (tool === 'select') {
      if (selected && allowedFor(selected)) {
        const it = itemOf(selected);
        if (it && selected.kind === 'image') {
          const im = it as (typeof map.images)[number]; const cx = im.x + im.w / 2, cy = im.y + im.h / 2, rot = ((im.rotation ?? 0) * Math.PI) / 180;
          const rt = (q: Point) => ({ x: cx + (q.x - cx) * Math.cos(rot) - (q.y - cy) * Math.sin(rot), y: cy + (q.x - cx) * Math.sin(rot) + (q.y - cy) * Math.cos(rot) });
          const hr = rt({ x: im.x + im.w, y: im.y + im.h }), ho = rt({ x: cx, y: im.y - 32 / view.k });
          if (Math.hypot(p.x - hr.x, p.y - hr.y) < 20 / view.k) { op.current = { t: 'resize', sel: selected, x: im.x, y: im.y }; return; }
          if (Math.hypot(p.x - ho.x, p.y - ho.y) < 20 / view.k) { op.current = { t: 'rotate', sel: selected, cx, cy }; return; }
        }
        if (it && selected.kind === 'token') { const tk = it as (typeof map.tokens)[number]; const s = tk.size ?? 24; if (Math.hypot(p.x - (tk.x + s / 2), p.y - (tk.y + s / 2)) < 18 / view.k) { op.current = { t: 'resize', sel: selected, x: tk.x, y: tk.y }; return; } }
      }
      const hit = hitTest(map, p, tol);
      if (hit && allowedFor(hit)) {
        st.select(hit); st.raise(tableId, hit);
        if (hit.kind === 'stroke' || hit.kind === 'wall') { const a0 = anchorOf(hit); op.current = a0 ? { t: 'shape', sel: hit, start: p, a0 } : null; return; }   // arrastar move; cor e espessura no painel
        const it = itemOf(hit) as { x: number; y: number };
        op.current = { t: 'move', sel: hit, dx: p.x - it.x, dy: p.y - it.y }; return;
      }
      st.select(null); op.current = { t: 'pan', sx: ne.pageX, sy: ne.pageY, vx: view.x, vy: view.y }; return;
    }
    if (tool === 'pen') { if (canEdit) { op.current = { t: 'pen', id: st.newId() }; setPts([p]); } return; }
    const ok = tool === 'draw' ? canEdit : canTokens && !(tool === 'tokens' && armed && armed.kind !== 'token' && !canEdit);
    if (ok) st.tap(tableId, p, 28 / view.k, { canEdit });
  };
  const onMove = (e: Ev) => {
    const ne = e.nativeEvent, o = op.current; if (!o) return;
    touched.current = true;
    if (ne.touches?.length >= 2) {   // pinça (também quando o segundo dedo chega no meio do gesto): o ponto sob os dedos fica fixo
      if (o.t !== 'pinch') { startPinch(ne.touches); return; }
      const m = mid(ne.touches), k = Math.min(MAX_K, Math.max(MIN_K, o.k0 * (dist2(ne.touches) / o.d0))), f = k / o.k0;
      return setView({ k, x: m.x - (o.mx - o.x0) * f, y: m.y - (o.my - o.y0) * f });
    }
    if (o.t === 'pinch') { op.current = null; return; }   // soltou um dedo: espera novo toque
    const p = world(ne.locationX, ne.locationY); sendCursor(tableId, p.x, p.y);
    if (o.t === 'pan') return setView((v) => ({ ...v, x: o.vx + (ne.pageX - o.sx), y: o.vy + (ne.pageY - o.sy) }));
    if (o.t === 'shape') { const cur = anchorOf(o.sel); if (!cur) return; const dx = o.a0.x + p.x - o.start.x - cur.x, dy = o.a0.y + p.y - o.start.y - cur.y; if (dx || dy) st.updateShape(tableId, o.sel, { dx, dy }); return; }
    if (o.t === 'move') return st.updateItem(tableId, o.sel, { x: p.x - o.dx, y: p.y - o.dy });
    if (o.t === 'resize') { const w = Math.max(16, p.x - o.x), h = Math.max(16, p.y - o.y); return st.updateItem(tableId, o.sel, o.sel.kind === 'token' ? { size: Math.max(16, Math.round(Math.max(w, h) * 2)) } : { w, h }); }
    if (o.t === 'rotate') { let a = Math.round(((Math.atan2(p.y - o.cy, p.x - o.cx) * 180) / Math.PI + 90) / 5) * 5; if (a > 180) a -= 360; return st.updateItem(tableId, o.sel, { rotation: a }); }
    if (o.t === 'pen') setPts((l) => {
      const last = l.at(-1)!; if (Math.hypot(p.x - last.x, p.y - last.y) <= 2 / view.k) return l;
      const next = [...l, p];
      if (Date.now() - livePush.current > 90) { livePush.current = Date.now(); st.putStroke(tableId, { id: o.id, points: next, color: pen.color, width: pen.width }); }   // o traço cresce para os outros
      return next;
    });
  };
  const onRelease = () => {
    if (op.current?.t === 'pen' && pts.length) st.putStroke(tableId, { id: (op.current as { id: string }).id, points: pts.length === 1 ? [pts[0], { x: pts[0].x + 0.1, y: pts[0].y }] : pts, color: pen.color, width: pen.width });
    setPts([]); op.current = null;
  };

  const k = view.k, hs = 8 / k;
  const x0 = -view.x / k, y0 = -view.y / k, x1 = (size.w - view.x) / k, y1 = (size.h - view.y) / k, gs = map.bg.size;
  let gridPath = '';
  if (map.bg.grid !== 'none') {
    const sx = Math.floor(x0 / gs) * gs, sy = Math.floor(y0 / gs) * gs, cols = Math.ceil((x1 - sx) / gs), rows = Math.ceil((y1 - sy) / gs);
    if (cols * rows < 4000 || map.bg.grid === 'lines') {
      if (map.bg.grid === 'lines') { for (let i = 0; i <= cols && i < 200; i++) gridPath += `M${sx + i * gs} ${y0}V${y1}`; for (let j = 0; j <= rows && j < 200; j++) gridPath += `M${x0} ${sy + j * gs}H${x1}`; }
      else for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) gridPath += `M${sx + i * gs} ${sy + j * gs}h0.01`;
    }
  }
  const sel = selected ? itemOf(selected) : undefined;
  return (
    <View ref={root} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, backgroundColor: bg, overflow: 'hidden' }}
      onStartShouldSetResponder={() => true} onResponderGrant={onGrant as never} onResponderMove={onMove as never} onResponderRelease={onRelease} onResponderTerminate={onRelease}>
      <Svg width="100%" height="100%" pointerEvents="none">
        <G transform={`translate(${view.x},${view.y}) scale(${k})`}>
          {map.bg.image && (() => {
            const im = map.bg.image, sc = map.bg.imgScale ?? 1, w = im.w * sc, h = im.h * sc, rp = map.bg.repeat ?? 'none';
            if (rp === 'none') return <SvgImage href={{ uri: im.uri }} x={0} y={0} width={w} height={h} preserveAspectRatio="none" />;
            const BIG = 100000;   // ladrilho: um padrão preenche um retângulo enorme (ou uma faixa, em horizontal/vertical)
            return <><Defs><Pattern id="bgtile" width={w} height={h} patternUnits="userSpaceOnUse"><SvgImage href={{ uri: im.uri }} width={w} height={h} preserveAspectRatio="none" /></Pattern></Defs>
              <Rect x={rp === 'y' ? 0 : -BIG} y={rp === 'x' ? 0 : -BIG} width={rp === 'y' ? w : 2 * BIG} height={rp === 'x' ? h : 2 * BIG} fill="url(#bgtile)" /></>;
          })()}
          {!!gridPath && <Path d={gridPath} stroke={grid} strokeOpacity={map.bg.grid === 'lines' ? 0.18 : 0.35} strokeWidth={map.bg.grid === 'lines' ? 1 / k : 2.4 / k} strokeLinecap="round" fill="none" />}
          {map.images.map((i) => <G key={i.id} transform={i.rotation ? `rotate(${i.rotation} ${i.x + i.w / 2} ${i.y + i.h / 2})` : undefined}>{i.gen ? <Gen g={i.gen} x={i.x} y={i.y} size={i.w} /> : <SvgImage href={{ uri: i.uri }} x={i.x} y={i.y} width={i.w} height={i.h} preserveAspectRatio="none" />}</G>)}
          {map.strokes.map((s) => <G key={s.id}>{selected?.kind === 'stroke' && selected.id === s.id && <Path d={pathOf(s.points)} fill="none" stroke={c.primary} strokeOpacity={0.35} strokeWidth={s.width + 10 / k} strokeLinecap="round" strokeLinejoin="round" />}<Path d={pathOf(s.points)} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" /></G>)}
          {pts.length > 0 && <Path d={pathOf(pts)} fill="none" stroke={pen.color} strokeWidth={pen.width} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />}
          {map.walls.map((w) => <G key={w.id}>{selected?.kind === 'wall' && selected.id === w.id && <Line x1={w.from.x} y1={w.from.y} x2={w.to.x} y2={w.to.y} stroke={c.primary} strokeOpacity={0.35} strokeWidth={(w.width ?? 5) + 10 / k} strokeLinecap="round" />}<Line x1={w.from.x} y1={w.from.y} x2={w.to.x} y2={w.to.y} stroke={w.color ?? c.onSurface} strokeWidth={w.width ?? 5} /></G>)}
          {pending && <Circle cx={pending.x} cy={pending.y} r={6 / k} fill={c.primary} />}
          <CursorLayer cursors={cursors} k={k} />
          {map.tokens.map((t) => { const s = t.size ?? 24; return (
            <G key={t.id} transform={t.rotation ? `rotate(${t.rotation} ${t.x} ${t.y})` : undefined}>
              {t.gen ? <Gen g={t.gen} x={t.x - s / 2} y={t.y - s / 2} size={s} /> : t.uri ? <SvgImage href={{ uri: t.uri }} x={t.x - s / 2} y={t.y - s / 2} width={s} height={s} /> : <Circle cx={t.x} cy={t.y} r={10} stroke={c.primary} strokeWidth={2} fill="none" />}
              {t.label && <SvgText x={t.x} y={t.y + s / 2 + 12} textAnchor="middle" fontSize={11} fill={dark ? '#fff' : '#000'}>{t.label}</SvgText>}
            </G>); })}
          {selected && sel && selected.kind === 'image' && (() => { const im = sel as (typeof map.images)[number]; const cx = im.x + im.w / 2; return (
            <G transform={im.rotation ? `rotate(${im.rotation} ${cx} ${im.y + im.h / 2})` : undefined}>
              <Rect x={im.x} y={im.y} width={im.w} height={im.h} fill="none" stroke={c.primary} strokeWidth={2 / k} />
              <Line x1={cx} y1={im.y} x2={cx} y2={im.y - 32 / k} stroke={c.tertiary} strokeWidth={2 / k} />
              <Circle cx={cx} cy={im.y - 32 / k} r={hs} fill={c.tertiary} /><Circle cx={im.x + im.w} cy={im.y + im.h} r={hs} fill={c.primary} />
            </G>); })()}
          {selected && sel && selected.kind === 'token' && (() => { const tk = sel as (typeof map.tokens)[number]; const s = tk.size ?? 24; return (<G><Circle cx={tk.x} cy={tk.y} r={s / 2 + 3 / k} fill="none" stroke={c.primary} strokeWidth={2 / k} /><Circle cx={tk.x + s / 2} cy={tk.y + s / 2} r={hs} fill={c.primary} /></G>); })()}
        </G>
      </Svg>
      <View style={{ position: 'absolute', left: 8, bottom: controlsBottom, flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceContainerHigh, borderRadius: 16 }}>
        <IconButton icon="minus" size={18} accessibilityLabel="diminuir zoom" onPress={() => setView((v) => zoomAbout(v, 1 / 1.25, size.w / 2, size.h / 2))} style={{ margin: 0 }} />
        <IconButton icon="plus" size={18} accessibilityLabel="aumentar zoom" onPress={() => setView((v) => zoomAbout(v, 1.25, size.w / 2, size.h / 2))} style={{ margin: 0 }} />
        <IconButton icon="crosshairs-gps" size={18} accessibilityLabel="centralizar mapa" onPress={() => { touched.current = false; setView(fitMap(useMapStore.getState().maps[tableId], size.w, size.h)); }} style={{ margin: 0 }} />
      </View>
    </View>
  );
}
