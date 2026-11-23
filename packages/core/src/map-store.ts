import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storageProxy } from './storage';
import type { AssetPreset, ID, MapBg, MapData, MapImage, MapSel, Point, Stroke, Token, Tool } from './types';

const uid = () => Math.random().toString(36).slice(2, 10);
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const DEFAULT_BG: MapBg = { grid: 'dots', size: 24 };
/** Rótulo livre para mais um token "Goblin": "Goblin" se não houver nenhum, senão "Goblin 2", "Goblin 3"… */
export function nextTokenLabel(tokens: { label?: string }[], name: string) {
  const base = name.replace(/\s+\d+$/, '').trim(); if (!base) return name;
  let max = 0;
  for (const t of tokens) {
    const l = (t.label ?? '').trim();
    if (l === base) max = Math.max(max, 1);
    else if (l.startsWith(`${base} `)) { const n = Number(l.slice(base.length + 1)); if (Number.isInteger(n) && n > 0) max = Math.max(max, n); }
  }
  return max ? `${base} ${max + 1}` : base;
}
const empty = (): MapData => ({ tokens: [], walls: [], images: [], strokes: [], bg: { ...DEFAULT_BG } });
export const EMPTY_MAP: MapData = empty();
/** Completa campos que faltam (dados salvos por versões antigas). */
export const normMap = (m?: Partial<MapData>): MapData => ({ ...empty(), ...m, bg: { ...DEFAULT_BG, ...(m?.bg ?? {}) } });

export function segDist(p: Point, a: Point, b: Point) {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (l2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
  return dist(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}
const strokeDist = (p: Point, s: Stroke) => s.points.length === 1 ? dist(p, s.points[0]) : Math.min(...s.points.slice(1).map((q, i) => segDist(p, s.points[i], q)));
/** Ponto no referencial do retângulo girado (para testar toque em imagens rotacionadas). */
export function toLocal(p: Point, i: { x: number; y: number; w: number; h: number; rotation?: number }): Point {
  if (!i.rotation) return p;
  const cx = i.x + i.w / 2, cy = i.y + i.h / 2, a = (-i.rotation * Math.PI) / 180;
  const dx = p.x - cx, dy = p.y - cy;
  return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
}
/** O que está sob o ponto (tokens > paredes > traços > imagens, na ordem em que são desenhados), do topo para baixo. `tol` em unidades do mapa. */
export function hitTest(map: MapData, p: Point, tol = 6): MapSel | null {
  for (const t of [...map.tokens].reverse()) if (dist(p, t) <= (t.size ?? 24) / 2 + tol / 2) return { kind: 'token', id: t.id };
  for (const w of [...map.walls].reverse()) if (segDist(p, w.from, w.to) <= Math.max((w.width ?? 5) / 2, 3) + tol / 2) return { kind: 'wall', id: w.id };
  for (const s of [...map.strokes].reverse()) if (strokeDist(p, s) <= Math.max(s.width / 2, 3) + tol / 2) return { kind: 'stroke', id: s.id };
  for (const i of [...map.images].reverse()) { const q = toLocal(p, i); if (q.x >= i.x && q.x <= i.x + i.w && q.y >= i.y && q.y <= i.y + i.h) return { kind: 'image', id: i.id }; }
  return null;
}

interface MapState {
  maps: Record<ID, MapData>; tool: Tool; pending: Point | null; armed: AssetPreset | null;
  selected: MapSel | null; pen: { color: string; width: number };
  setTool: (t: Tool) => void;
  select: (s: MapSel | null) => void;
  setPen: (p: Partial<{ color: string; width: number }>) => void;
  /** Seleciona um recurso da barra rápida; o próximo toque/arraste no mapa o coloca. */
  arm: (a: AssetPreset | null) => void;
  /** Coloca o recurso no ponto; sai do modo de adicionar e deixa o item novo selecionado. Devolve o id. */
  place: (tableId: ID, a: AssetPreset, p: Point) => ID;
  /** Copia o item (um pouco deslocado) e seleciona a cópia. */
  duplicate: (tableId: ID, sel: MapSel) => ID | null;
  tap: (tableId: ID, p: Point, hit?: number, opts?: { canEdit?: boolean }) => void;
  addImage: (tableId: ID, img: { uri: string; w: number; h: number }) => void;
  /** Move/redimensiona/gira qualquer item. */
  updateItem: (tableId: ID, sel: MapSel, patch: Partial<Token & MapImage>) => void;
  removeItem: (tableId: ID, sel: MapSel) => void;
  /** Traços e paredes: muda cor/espessura e/ou desloca (dx, dy) depois de postos. */
  updateShape: (tableId: ID, sel: MapSel, patch: { color?: string; width?: number; dx?: number; dy?: number }) => void;
  /** Traz o item para a frente. */
  raise: (tableId: ID, sel: MapSel) => void;
  addStroke: (tableId: ID, s: Omit<Stroke, 'id'>) => void;
  /** Põe (ou atualiza) um traço com id próprio: usado enquanto se desenha, para os outros verem o traço crescer. */
  putStroke: (tableId: ID, s: Stroke) => void;
  newId: () => ID;
  setBg: (tableId: ID, patch: Partial<MapBg>) => void;
  clear: (tableId: ID) => void;
  /** Copia o conteúdo de um mapa para outra chave (biblioteca ↔ sessão). */
  copyMap: (from: ID, to: ID) => void;
  deleteMap: (key: ID) => void;
  /** Desfaz/refaz a última alteração do mapa (histórico só em memória; arrastes seguidos contam como uma). */
  undo: (id: ID) => boolean;
  redo: (id: ID) => boolean;
}

export const useMapStore = create<MapState>()(persist((set, get) => {
  const past: Record<ID, MapData[]> = {}, future: Record<ID, MapData[]> = {}; let lastAt = 0, lastId = '';
  const patch = (id: ID, fn: (m: MapData) => MapData) =>
    set((s) => {
      const cur = normMap(s.maps[id]), now = Date.now();
      if (id !== lastId || now - lastAt > 600) past[id] = [...(past[id] ?? []).slice(-49), cur];   // rajada de mudanças (arraste) = 1 passo
      lastAt = now; lastId = id; future[id] = [];
      return { maps: { ...s.maps, [id]: fn(cur) } };
    });
  const mapOf = (id: ID) => normMap(get().maps[id]);
  return {
    maps: {}, tool: 'select', pending: null, armed: null, selected: null, pen: { color: '#B3261E', width: 4 },
    setTool: (tool) => set((s) => ({ tool, pending: null, armed: tool === 'tokens' ? s.armed : null, ...(tool !== 'select' ? { selected: null } : {}) })),
    select: (selected) => set({ selected }),
    setPen: (p) => set((s) => ({ pen: { ...s.pen, ...p } })),
    arm: (a) => set({ armed: a, ...(a ? { tool: 'tokens' as Tool, pending: null, selected: null } : {}) }),
    place: (id, a, p) => {
      const nid = uid();
      patch(id, (m) => a.kind === 'token'
        ? { ...m, tokens: [...m.tokens, { id: nid, x: p.x, y: p.y, uri: a.uri, gen: a.gen, label: nextTokenLabel(m.tokens, a.name), size: 48 }] }
        : (() => { const w = Math.min(a.kind === 'prop' ? 96 : 320, a.w), k = w / a.w, h = a.h * k; return { ...m, images: [...m.images, { id: nid, uri: a.uri, gen: a.gen, x: p.x - w / 2, y: p.y - h / 2, w, h }] }; })());
      // colocar encerra o modo de adicionar e já deixa o item selecionado (para mover, girar ou redimensionar)
      set({ armed: null, tool: 'select', pending: null, selected: { kind: a.kind === 'token' ? 'token' : 'image', id: nid } });
      return nid;
    },
    duplicate: (id, sel) => {
      const m = mapOf(id), nid = uid(), off = 24, mv = (q: Point): Point => ({ x: q.x + off, y: q.y + off });
      // token: a cópia vai ao lado (sem sobrepor) e ganha número ("Goblin 2")
      if (sel.kind === 'token') { const t = m.tokens.find((x) => x.id === sel.id); if (!t) return null; patch(id, (mm) => ({ ...mm, tokens: [...mm.tokens, { ...t, id: nid, x: t.x + (t.size ?? 24) + 6, y: t.y, ...(t.label ? { label: nextTokenLabel(mm.tokens, t.label) } : {}) }] })); }
      else if (sel.kind === 'image') { const i = m.images.find((x) => x.id === sel.id); if (!i) return null; patch(id, (mm) => ({ ...mm, images: [...mm.images, { ...i, id: nid, ...mv(i) }] })); }
      else if (sel.kind === 'stroke') { const st = m.strokes.find((x) => x.id === sel.id); if (!st) return null; patch(id, (mm) => ({ ...mm, strokes: [...mm.strokes, { ...st, id: nid, points: st.points.map(mv) }] })); }
      else { const w = m.walls.find((x) => x.id === sel.id); if (!w) return null; patch(id, (mm) => ({ ...mm, walls: [...mm.walls, { ...w, id: nid, from: mv(w.from), to: mv(w.to) }] })); }
      set({ selected: { kind: sel.kind, id: nid } });
      return nid;
    },
    tap: (id, p, r = 24, opts) => {
      const { tool, pending } = get();
      const m = mapOf(id);
      if (tool === 'tokens') { const a = get().armed; if (a) get().place(id, a, p); else patch(id, (m) => ({ ...m, tokens: [...m.tokens, { id: uid(), ...p }] })); }
      else if (tool === 'draw') {
        if (!pending) set({ pending: p });
        else { patch(id, (m) => ({ ...m, walls: [...m.walls, { id: uid(), from: pending, to: p }] })); set({ pending: null }); }
      } else if (tool === 'erase') {
        const t = [...m.tokens].reverse().find((k) => dist(k, p) <= Math.max(r, (k.size ?? 24) / 2));
        if (t) return patch(id, (m) => ({ ...m, tokens: m.tokens.filter((k) => k.id !== t.id) }));
        if (opts?.canEdit === false) return;
        const st = [...m.strokes].reverse().find((s) => strokeDist(p, s) <= Math.max(s.width / 2, 3) + r / 3);
        if (st) return patch(id, (m) => ({ ...m, strokes: m.strokes.filter((k) => k.id !== st.id) }));
        const w = m.walls.find((w) => segDist(p, w.from, w.to) <= r / 2);
        if (w) return patch(id, (m) => ({ ...m, walls: m.walls.filter((k) => k.id !== w.id) }));
        const i = [...m.images].reverse().find((i) => { const q = toLocal(p, i); return q.x >= i.x && q.x <= i.x + i.w && q.y >= i.y && q.y <= i.y + i.h; });
        if (i) patch(id, (m) => ({ ...m, images: m.images.filter((k) => k.id !== i.id) }));
      }
    },
    addImage: (id, { uri, w, h }) => {
      const scale = Math.min(1, 320 / w);
      patch(id, (m) => ({ ...m, images: [...m.images, { id: uid(), uri, x: 40 + m.images.length * 24, y: 40 + m.images.length * 24, w: w * scale, h: h * scale }] }));
    },
    updateItem: (id, sel, p) => patch(id, (m) => sel.kind === 'token'
      ? { ...m, tokens: m.tokens.map((t) => (t.id === sel.id ? { ...t, ...p, id: t.id } : t)) }
      : sel.kind === 'image' ? { ...m, images: m.images.map((i) => (i.id === sel.id ? { ...i, ...p, id: i.id } : i)) } : m),
    removeItem: (id, sel) => { patch(id, (m) => ({ ...m, tokens: sel.kind === 'token' ? m.tokens.filter((x) => x.id !== sel.id) : m.tokens, images: sel.kind === 'image' ? m.images.filter((x) => x.id !== sel.id) : m.images, strokes: sel.kind === 'stroke' ? m.strokes.filter((x) => x.id !== sel.id) : m.strokes, walls: sel.kind === 'wall' ? m.walls.filter((x) => x.id !== sel.id) : m.walls })); set({ selected: null }); },
    updateShape: (id, sel, p) => patch(id, (m) => {
      const mv = (q: Point): Point => ({ x: q.x + (p.dx ?? 0), y: q.y + (p.dy ?? 0) });
      const look = { ...(p.color !== undefined ? { color: p.color } : {}), ...(p.width !== undefined ? { width: p.width } : {}) };
      return sel.kind === 'stroke' ? { ...m, strokes: m.strokes.map((s) => (s.id === sel.id ? { ...s, ...look, points: p.dx || p.dy ? s.points.map(mv) : s.points } : s)) }
        : sel.kind === 'wall' ? { ...m, walls: m.walls.map((w) => (w.id === sel.id ? { ...w, ...look, ...(p.dx || p.dy ? { from: mv(w.from), to: mv(w.to) } : {}) } : w)) } : m;
    }),
    raise: (id, sel) => patch(id, (m) => {
      const up = <T extends { id: ID }>(l: T[]) => { const i = l.findIndex((x) => x.id === sel.id); return i < 0 ? l : [...l.slice(0, i), ...l.slice(i + 1), l[i]]; };
      return sel.kind === 'token' ? { ...m, tokens: up(m.tokens) } : sel.kind === 'image' ? { ...m, images: up(m.images) } : sel.kind === 'wall' ? { ...m, walls: up(m.walls) } : { ...m, strokes: up(m.strokes) };
    }),
    putStroke: (id, s) => patch(id, (m) => ({ ...m, strokes: m.strokes.some((x) => x.id === s.id) ? m.strokes.map((x) => (x.id === s.id ? s : x)) : [...m.strokes, s] })),
    newId: uid,
    addStroke: (id, s) => patch(id, (m) => ({ ...m, strokes: [...m.strokes, { id: uid(), ...s }] })),
    setBg: (id, b) => patch(id, (m) => ({ ...m, bg: { ...m.bg, ...b } })),
    clear: (id) => { patch(id, (m) => ({ ...empty(), bg: m.bg })); set({ selected: null }); },
    copyMap: (from, to) => set((s) => ({ maps: { ...s.maps, [to]: normMap(JSON.parse(JSON.stringify(s.maps[from] ?? empty()))) } })),
    undo: (id) => { const p = past[id]?.pop(); if (!p) return false; (future[id] ??= []).push(normMap(get().maps[id])); lastAt = 0; set((s) => ({ maps: { ...s.maps, [id]: p }, selected: null })); return true; },
    redo: (id) => { const n = future[id]?.pop(); if (!n) return false; (past[id] ??= []).push(normMap(get().maps[id])); lastAt = 0; set((s) => ({ maps: { ...s.maps, [id]: n }, selected: null })); return true; },
    deleteMap: (key) => set((s) => { const { [key]: _gone, ...rest } = s.maps; return { maps: rest }; }),
  };
}, {
  name: 'td-map', version: 3, storage: createJSONStorage(() => storageProxy), skipHydration: true, partialize: (s) => ({ maps: s.maps }),
  // v3: o mapa passa a ser por canal (`mesa/canal`); mapas antigos (chave = id da mesa) vão para o canal padrão
  migrate: (p) => { const st = p as { maps?: Record<string, Partial<MapData>> }; return { maps: Object.fromEntries(Object.entries(st?.maps ?? {}).map(([k, v]) => [k.includes('/') ? k : `${k}/c-session`, normMap(v)])) } as never; },
}));

/** Enquadra tudo o que há no mapa (fichas, paredes, imagens, traços) na área w×h; mapa vazio fica no zoom 1 na origem. */
export function fitMap(raw: MapData | undefined, w: number, h: number): { x: number; y: number; k: number } {
  const m = normMap(raw), xs: number[] = [], ys: number[] = [];
  for (const t of m.tokens) { const r = (t.size ?? 24) / 2; xs.push(t.x - r, t.x + r); ys.push(t.y - r, t.y + r); }
  for (const i of m.images) { xs.push(i.x, i.x + i.w); ys.push(i.y, i.y + i.h); }
  for (const l of m.walls) { xs.push(l.from.x, l.to.x); ys.push(l.from.y, l.to.y); }
  for (const s of m.strokes) for (const p of s.points) { xs.push(p.x); ys.push(p.y); }
  if (!xs.length || w <= 0 || h <= 0) return { x: 0, y: 0, k: 1 };
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 48;
  const k = Math.max(0.2, Math.min(1.6, Math.min(w / (x1 - x0 + pad * 2), h / (y1 - y0 + pad * 2))));
  return { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k };
}
