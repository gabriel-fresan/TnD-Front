import { computeValues } from './formula';
import type { FieldType, ItemStyle, SheetItem, SheetLayout, SheetTemplate, SystemSheet } from './types';

/** Constantes da grade ANTIGA: só servem para converter fichas salvas (célula → px). A ficha agora é toda em px; o "grid" é só um snap do editor. */
export const GRID_COLS = 12;
export const ROW_H = 48;
export const GAP = 8;
export const COL_PX = 80;
/** Largura padrão da folha (px) quando ela não define `page`. */
export const SHEET_W = 960;

const TYPES: FieldType[] = ['text', 'number', 'longtext', 'checkbox', 'image'];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const newId = () => Math.random().toString(36).slice(2, 8);

type Distribute<T> = T extends unknown ? Omit<T, 'id' | 'x' | 'y' | 'w' | 'h' | 'floating'> : never;
export type NewItem = Distribute<SheetItem> & Partial<Pick<SheetItem, 'x' | 'y' | 'w' | 'h' | 'floating'>>;

/** Tamanho padrão em células da grade antiga (usado para converter e como base do tamanho em px). */
export function defaultSize(it: { kind: string; type?: FieldType }) {
  if (it.kind === 'group') return { w: 6, h: 4 };
  if (it.kind === 'table') return { w: 6, h: 4 };
  if (it.kind === 'html') return { w: 4, h: 3 };
  if (it.kind === 'heading' || it.kind === 'text') return { w: 12, h: 1 };
  if (it.kind === 'shape') return { w: 3, h: 2 };
  if (it.kind === 'image') return { w: 3, h: 3 };
  if (it.type === 'image') return { w: 3, h: 4 };
  if (it.type === 'longtext') return { w: 6, h: 3 };
  if (it.type === 'checkbox') return { w: 3, h: 1 };
  if (it.type === 'number') return { w: 3, h: 2 };
  return { w: 6, h: 2 };
}
/** Tamanho padrão em px. */
export function defaultPx(it: { kind: string; type?: FieldType }) {
  const d = defaultSize(it);
  return { w: d.w * COL_PX - GAP, h: d.h * (ROW_H + GAP) - GAP };
}

/* ---------- Migração grade → px ---------- */
const cellToPx = (i: SheetItem, cell: number): SheetItem => (i.floating ? i : {
  ...i, floating: true, x: Math.round(i.x * (cell + GAP)), y: i.y * (ROW_H + GAP),
  w: Math.round(i.w * cell + (i.w - 1) * GAP), h: i.h * ROW_H + (i.h - 1) * GAP,
} as SheetItem);
const legacyCols = (g: { cols?: number }) => Math.min(GRID_COLS, Math.max(1, Math.round(g.cols ?? GRID_COLS)));
const needsNorm = (items: SheetItem[]): boolean => items.some((i) => !i.floating || (i.kind === 'group' && needsNorm(i.children)));
/** Converte itens de grade (células) para px, recursivamente (os filhos de um grupo usavam as colunas do grupo). Idempotente. */
export function normItems(items: SheetItem[], cell = COL_PX - GAP): SheetItem[] {
  return items.map((i) => {
    const p = cellToPx(i, cell);
    if (p.kind !== 'group') return p;
    if (!needsNorm(p.children)) return p;
    const cols = legacyCols(p), inner = Math.max(40, p.w - 2 * (p.padding ?? 0));
    return { ...p, children: normItems(p.children, Math.max(10, (inner - GAP * (cols - 1)) / cols)) };
  });
}
/** Garante que a ficha esteja em px (fichas antigas usavam uma grade de 12 colunas). Devolve o mesmo objeto se já estiver. */
export function normTemplate<T extends SheetTemplate>(t: T): T { return needsNorm(t.blocks) ? { ...t, blocks: normItems(t.blocks) } : t; }

/** Distribui itens em fluxo (esquerda→direita, quebrando linha) respeitando w/h (em células) quando já informados; devolve px. */
export function layoutFlow(list: NewItem[], cols = GRID_COLS): SheetItem[] {
  let x = 0, y = 0, rowH = 0;
  const cells = list.map((it) => {
    const d = defaultSize(it as { kind: string; type?: FieldType });
    const w = Math.min(cols, it.w ?? d.w), h = it.h ?? d.h;
    if (x + w > cols) { y += rowH; x = 0; rowH = 0; }
    const out = { ...it, id: newId(), x, y, w, h } as SheetItem;
    x += w; rowH = Math.max(rowH, h);
    if (x >= cols) { y += rowH; x = 0; rowH = 0; }
    return out;
  });
  return normItems(cells.map((c) => ({ ...c, floating: false }) as SheetItem));
}

export const bottomOf = (items: SheetItem[]) => items.reduce((m, i) => Math.max(m, i.y + sheetItemSize(i).h), 0);

/** Move/redimensiona um item (px). Com `snap` > 1 os valores são arredondados para múltiplos dele. Itens não se empurram: a posição é livre. */
export function moveItem(items: SheetItem[], id: string, patch: Partial<Pick<SheetItem, 'x' | 'y' | 'w' | 'h'>>, opts: { snap?: number } = {}): SheetItem[] {
  const snap = opts.snap && opts.snap > 1 ? opts.snap : 0;
  const q = (v: number) => (snap ? Math.round(v / snap) * snap : Math.round(v));
  return items.map((i) => {
    if (i.id !== id) return i;
    const n = { ...i, ...patch };
    n.x = Math.max(0, q(n.x)); n.y = Math.max(0, q(n.y));
    n.w = Math.max(snap || 8, q(n.w)); n.h = Math.max(snap || 8, q(n.h));
    return n as SheetItem;
  });
}

/** Adiciona um item em px. `cascade` (folha de página) empilha os novos em diagonal; senão entra abaixo do conteúdo. */
export function addItem(items: SheetItem[], item: NewItem, opts: { cascade?: boolean } = {}): SheetItem[] {
  const d = defaultPx(item as { kind: string; type?: FieldType });
  const n = items.length;
  const x = item.x ?? (opts.cascade ? 24 + (n % 8) * 24 : 0), y = item.y ?? (opts.cascade || !n ? 24 + (n % 8) * 24 : bottomOf(items) + GAP);
  const { floating: _f, ...rest } = item;
  return [...items, { ...d, ...rest, id: newId(), floating: true, x, y, w: item.w ?? d.w, h: item.h ?? d.h } as SheetItem];
}

/** Atualiza (mescla) o estilo de um item; valores `undefined` removem a propriedade. */
export function setStyle(items: SheetItem[], id: string, patch: Partial<ItemStyle>): SheetItem[] {
  return items.map((i) => {
    if (i.id !== id) return i;
    const style = { ...(i.style ?? {}), ...patch };
    for (const k of Object.keys(style) as (keyof ItemStyle)[]) if (style[k] === undefined) delete style[k];
    return { ...i, style: Object.keys(style).length ? style : undefined } as SheetItem;
  });
}

/* ---------- Divs (containers): navegação recursiva ---------- */
/** Colunas de um div com layout 'grid'. */
export const groupCols = (g: { cols?: number }) => Math.min(24, Math.max(1, Math.round(g.cols ?? 2)));
export const sheetGridTrack = (width: number, layout: SheetLayout) => {
  const cols = groupCols(layout);
  return Math.max(0, (width - (cols - 1) * (layout.gap ?? GAP)) / cols);
};
/** A folha ou o div usa fluxo em vez de posições livres? */
export const isFlow = (g?: SheetLayout | SheetItem): boolean => !!g && 'layout' in g && !!g.layout && g.layout !== 'free';

export function sheetGroupInsets(item: Extract<SheetItem, { kind: 'group' }>): [number, number, number, number] {
  const st = item.style;
  const border = st?.borderW?.some(Boolean) ? st.borderW : undefined;
  const pad = item.padding ?? (st?.bg || border || st?.border ? 8 : 0);
  const [pt, pr, pb, pl] = st?.pad ?? [pad, pad, pad, pad];
  const bw = st?.border ?? 0;
  const [bt, br, bb, bl] = border ?? [bw, bw, bw, bw];
  return [pt + bt, pr + br, pb + bb, pl + bl];
}

/** Tamanho do div automático, incluindo descendentes, título, padding e bordas. */
export function sheetItemSize(item: SheetItem): { w: number; h: number } {
  if (item.kind !== 'group' || !item.autoSize) return { w: item.w, h: item.h };
  const children = item.children.map((child) => {
    const { w, h } = sheetItemSize(child);
    const [top, right, bottom, left] = child.style?.margin ?? [0, 0, 0, 0];
    return { x: child.x, y: child.y, w, h, outerW: w + left + right, outerH: h + top + bottom };
  });
  const gap = item.gap ?? GAP;
  const gaps = Math.max(0, children.length - 1) * gap;
  const widest = Math.max(0, ...children.map((child) => child.outerW));
  const tallest = Math.max(0, ...children.map((child) => child.outerH));
  let w: number;
  let h: number;
  switch (item.layout) {
    case 'grid': {
      const cols = groupCols(item);
      w = widest * cols + (cols - 1) * gap;
      h = 0;
      for (let i = 0; i < children.length; i += cols) {
        h += Math.max(...children.slice(i, i + cols).map((child) => child.outerH)) + (i ? gap : 0);
      }
      break;
    }
    case 'row':
      w = children.reduce((sum, child) => sum + child.outerW, gaps);
      h = tallest;
      break;
    case 'column':
      w = widest;
      h = children.reduce((sum, child) => sum + child.outerH, gaps);
      break;
    default:
      w = Math.max(0, ...children.map((child) => child.x + child.w));
      h = Math.max(0, ...children.map((child) => child.y + child.h));
  }
  const [top, right, bottom, left] = sheetGroupInsets(item);
  return { w: Math.max(112, w) + left + right, h: Math.max(64, h + (item.title ? 28 : 0)) + top + bottom };
}
/** Todos os itens, entrando nos divs. */
export const flatItems = (items: SheetItem[]): SheetItem[] => items.flatMap((i) => (i.kind === 'group' ? [i, ...flatItems(i.children)] : [i]));
export const findItem = (items: SheetItem[], id: string): SheetItem | undefined => flatItems(items).find((i) => i.id === id);
/** O div que contém o item (undefined = raiz). */
export const parentOf = (items: SheetItem[], id: string): Extract<SheetItem, { kind: 'group' }> | undefined =>
  flatItems(items).find((g): g is Extract<SheetItem, { kind: 'group' }> => g.kind === 'group' && g.children.some((c) => c.id === id));
/** Aplica `fn` à lista que contém o item (a raiz ou os filhos de um div). */
export function updateIn(items: SheetItem[], id: string, fn: (list: SheetItem[]) => SheetItem[]): SheetItem[] {
  if (items.some((i) => i.id === id)) return fn(items);
  return items.map((i) => (i.kind === 'group' ? { ...i, children: updateIn(i.children, id, fn) } : i));
}
/** Substitui os filhos de um div. */
export function setChildren(items: SheetItem[], groupId: string, children: SheetItem[]): SheetItem[] {
  return items.map((i) => (i.id === groupId && i.kind === 'group' ? { ...i, children } : i.kind === 'group' ? { ...i, children: setChildren(i.children, groupId, children) } : i));
}
export const removeItem = (items: SheetItem[], id: string) => updateIn(items, id, (l) => l.filter((i) => i.id !== id));
/** Troca o item de lugar com o vizinho (ordem de desenho / de fluxo). */
export const shiftOrder = (items: SheetItem[], id: string, dir: -1 | 1) => updateIn(items, id, (l) => {
  const i = l.findIndex((x) => x.id === id), j = i + dir; if (i < 0 || j < 0 || j >= l.length) return l;
  const out = [...l]; [out[i], out[j]] = [out[j], out[i]]; return out;
});
/** Move o item para dentro de outro div (ou para a raiz, com `to` indefinido), mantendo-o no fim da lista. */
export function reparent(items: SheetItem[], id: string, to?: string): SheetItem[] {
  const it = findItem(items, id); if (!it || it.id === to) return items;
  if (it.kind === 'group' && to && findItem(it.children, to)) return items;     // não vira filho de si mesmo
  const without = removeItem(items, id);
  return to ? setChildren(without, to, [...((findItem(without, to) as Extract<SheetItem, { kind: 'group' }>)?.children ?? []), it]) : [...without, it];
}

/* ---------- Campos (visual + modo livre) ---------- */
export interface FieldDef { key: string; label: string; type: FieldType; default?: string | number | boolean }
const attrVal = (src: string, name: string) => { const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(src); return m ? unesc(m[1] ?? m[2] ?? '') : undefined; };
/** Campos declarados num HTML livre: <field key label type default> e inputs/textarea com data-field. */
export function customFields(html: string): FieldDef[] {
  const out = new Map<string, FieldDef>();
  for (const m of html.matchAll(/<(field|input|textarea|select)\b([^>]*)>/gi)) {
    const tag = m[1].toLowerCase(), a = m[2];
    const key = (tag === 'field' ? attrVal(a, 'key') : attrVal(a, 'data-field'))?.trim(); if (!key || out.has(key)) continue;
    const raw = (tag === 'field' ? attrVal(a, 'type') : tag === 'textarea' ? 'longtext' : attrVal(a, 'type')) ?? 'text';
    const type: FieldType = raw === 'checkbox' ? 'checkbox' : raw === 'number' ? 'number' : raw === 'longtext' || tag === 'textarea' ? 'longtext' : raw === 'image' ? 'image' : 'text';
    const d = attrVal(a, 'default') ?? (tag !== 'field' ? attrVal(a, 'value') : undefined);
    out.set(key, { key, label: attrVal(a, 'label') ?? key, type, ...(d !== undefined && type !== 'image' ? { default: type === 'number' ? Number(d) : type === 'checkbox' ? d === 'true' : d } : {}) });
  }
  return [...out.values()];
}
export const templateFields = (t: SheetTemplate): FieldDef[] => t.custom
  ? customFields(t.custom.html)
  : flatItems(t.blocks).flatMap((b) => (b.kind === 'field' ? [{ key: b.key, label: b.label, type: b.type, ...(b.default !== undefined ? { default: b.default } : {}) }] : []));
export const fieldKeys = (t: SheetTemplate) => templateFields(t).map((f) => f.key);
export const countFields = (t: SheetTemplate) => templateFields(t).length;

export const slugKey = (label: string) =>
  label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'campo';

/** Ordem de leitura (para telas estreitas): por y e depois x. */
export const readingOrder = (t: { blocks: SheetItem[] }) =>
  [...t.blocks].sort((a, b) => a.y - b.y || a.x - b.x);

/** Rótulo curto de um item (listas, painéis). */
export const itemTitle = (i: SheetItem) =>
  i.kind === 'field' ? i.label : i.kind === 'heading' || i.kind === 'text' ? i.text : i.kind === 'shape' ? `Forma (${i.shape})` : i.kind === 'group' ? (i.title || `Div (${i.children.length})`) : i.kind === 'table' ? i.label : i.kind === 'html' ? 'Bloco HTML' : 'Imagem';

/** Formato antigo (cols 1–4, sem posição) → bento. */
export interface LegacyBlock { kind: 'heading' | 'text' | 'field'; text?: string; key?: string; label?: string; type?: FieldType; cols?: number; wikiPageId?: string }
export function fromLegacy(blocks: LegacyBlock[]): SheetItem[] {
  return layoutFlow(blocks.map((b) => {
    if (b.kind === 'field') {
      const type = b.type ?? 'text';
      const d = defaultSize({ kind: 'field', type });
      return { kind: 'field', key: b.key!, label: b.label ?? b.key!, type, w: b.cols ? b.cols * 3 : d.w, h: d.h, ...(b.wikiPageId ? { wikiPageId: b.wikiPageId } : {}) } as NewItem;
    }
    return { kind: b.kind, text: b.text ?? '' } as NewItem;
  }));
}

export interface ResolvedSheet { id: string; name: string; kind: 'main' | 'type' | 'expansion'; template: SheetTemplate }
/** Fichas que compõem um personagem: a principal (ou o tipo escolhido) mais as expansões ativas. */
export function characterSheets(system: { name: string; template: SheetTemplate; sheets?: SystemSheet[] }, c: { variantId?: string | null; expansionIds?: string[] }): ResolvedSheet[] {
  const all = system.sheets ?? [];
  const type = all.find((s) => s.id === c.variantId && s.kind === 'type');
  const out: ResolvedSheet[] = [type ? { id: type.id, name: type.name, kind: 'type', template: type.template } : { id: 'main', name: 'Ficha principal', kind: 'main', template: system.template }];
  for (const id of c.expansionIds ?? []) { const e = all.find((s) => s.id === id && s.kind === 'expansion'); if (e) out.push({ id: e.id, name: e.name, kind: 'expansion', template: e.template }); }
  return out;
}


/** Campos calculados da ficha: chave → fórmula. */
export const formulasOf = (t: SheetTemplate): Record<string, string> => Object.fromEntries(flatItems(t.blocks).flatMap((b) => (b.kind === 'field' && b.formula ? [[b.key, b.formula]] : [])));
/** Valores com os campos calculados preenchidos (o que a ficha mostra). */
export const withComputed = <T extends Record<string, unknown>>(t: SheetTemplate, values: T): T & Record<string, unknown> => { const f = formulasOf(t); return Object.keys(f).length ? computeValues(f, values) : values; };
