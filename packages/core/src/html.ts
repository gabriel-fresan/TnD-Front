import { GAP, bottomOf, defaultPx, newId } from './sheet';
import type { NewItem } from './sheet';
import type { FieldType, ItemStyle, SheetItem, SheetLayout, SheetStyle, SheetTemplate, TableCol } from './types';

/**
 * HTML ⇄ ficha visual, nos dois sentidos.
 * - Cada item vira uma tag (<h2>, <p>, <field>, <shape>, <img>, <group>, <tablefield>, <block>) com TODOS os atributos (posição, camada, estilo, classe, css…),
 *   então visual → HTML → visual não perde nada.
 * - Qualquer outro HTML que você escrever vira um bloco de HTML livre (<block>), que aparece no visual como um item.
 * - <style> vira CSS da folha. Imagens grandes (data:) aparecem como @img1, @img2… (o editor guarda a tabela `assets`).
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const FIELD_TYPES: FieldType[] = ['text', 'number', 'longtext', 'checkbox', 'image'];

type StyleAttr = [keyof ItemStyle, string, 'n' | 's' | 'b' | 'img' | 'sides' | 'grad'];
const STYLE_ATTRS: StyleAttr[] = [
  ['rotate', 'rotate', 'n'], ['radius', 'radius', 'n'], ['bg', 'bg', 's'], ['border', 'border', 'n'], ['borderColor', 'bordercolor', 's'],
  ['borderStyle', 'borderstyle', 's'], ['color', 'color', 's'], ['fontSize', 'fontsize', 'n'], ['align', 'align', 's'], ['opacity', 'opacity', 'n'], ['shadow', 'shadow', 'n'],
  ['font', 'font', 's'], ['weight', 'weight', 'n'], ['spacing', 'spacing', 'n'], ['upper', 'upper', 'b'], ['leading', 'leading', 'n'], ['valign', 'valign', 's'], ['textShadow', 'textshadow', 'n'],
  ['bgImage', 'bgimage', 'img'], ['bgFit', 'bgfit', 's'], ['labelPos', 'labelpos', 's'],
  ['margin', 'margin', 'sides'], ['pad', 'pad', 'sides'], ['borderW', 'borderw', 'sides'], ['gradient', 'gradient', 'grad'], ['overflow', 'overflow', 's'], ['italic', 'italic', 'b'], ['underline', 'underline', 'b'],
];
type SheetAttr = [keyof SheetStyle, string, 'n' | 's' | 'img'];
const SHEET_ATTRS: SheetAttr[] = [['background', 'bg', 's'], ['radius', 'radius', 'n'], ['border', 'border', 'n'], ['borderColor', 'bordercolor', 's'], ['padding', 'padding', 'n'], ['bgImage', 'bgimage', 'img'], ['bgFit', 'bgfit', 's']];

export interface HtmlOptions { /** tabela nome → data URI (preenchida ao gerar, usada ao ler) */ assets?: Record<string, string>; /** CSS atual da folha (o que está em <style> é somado a ele) */ css?: string }
export interface ParseResult { template: SheetTemplate; errors: string[]; assets: Record<string, string> }

/* ---------- Visual → HTML ---------- */
export function templateToHtml(t: SheetTemplate, opts: HtmlOptions = {}): string {
  const assets = opts.assets ?? {};
  const byUri = new Map(Object.entries(assets).map(([k, v]) => [v, k]));
  const img = (uri: string) => {
    if (!uri.startsWith('data:')) return uri;
    let n = byUri.get(uri); if (!n) { let i = Object.keys(assets).length + 1; while (`img${i}` in assets) i++; n = `img${i}`; assets[n] = uri; byUri.set(uri, n); }
    return `@${n}`;
  };
  const at = (name: string, v: unknown) => (v === undefined || v === '' || v === false ? '' : ` ${name}="${esc(String(v))}"`);
  const layoutAttrs = (l: SheetLayout) => `${at('layout', l.layout)}${at('cols', l.cols)}${at('gap', l.gap)}${at('wrap', l.wrap)}${at('alignitems', l.alignItems)}${at('justify', l.justify)}`;
  const styleVal = (v: unknown, ty: StyleAttr[2]) => ty === 'img' ? img(String(v)) : ty === 'b' ? (v ? 'true' : '') : ty === 'sides' ? (v as number[]).join(',') : ty === 'grad' ? (() => { const g = v as { from: string; to: string; angle: number }; return `${g.from}|${g.to}|${g.angle}`; })() : v;
  const styleAttrs = (s?: ItemStyle) => (s ? STYLE_ATTRS.filter(([k]) => s[k] !== undefined).map(([k, a, ty]) => at(a, styleVal(s[k], ty))).join('') : '');
  const head: string[] = [];
  const ss = t.style;
  if (ss && Object.keys(ss).length) head.push(`<sheet${ss.page ? at('page', ss.page.h ? `${ss.page.w}x${ss.page.h}` : ss.page.w) : ''}${layoutAttrs(ss)}${SHEET_ATTRS.filter(([k]) => ss[k] !== undefined).map(([k, a, ty]) => at(a, ty === 'img' ? img(String(ss[k])) : ss[k])).join('')} />`);
  const level = (blocks: SheetItem[], ind: string): string[] => blocks.flatMap((b) => {
    const common = `${at('id', b.id)} x="${b.x}" y="${b.y}" w="${b.w}" h="${b.h}"${at('z', b.z)}${at('fill', b.fill)}${at('locked', b.locked)}${at('editable', b.editable)}${at('class', b.className)}${at('css', b.css)}${styleAttrs(b.style)}`;
    switch (b.kind) {
      case 'group': return [`${ind}<group${layoutAttrs(b)}${at('autosize', b.autoSize)}${at('padding', b.padding)}${at('title', b.title)}${common}>`, ...level(b.children, ind + '  '), `${ind}</group>`];
      case 'heading': return [`${ind}<h2${common}>${esc(b.text)}</h2>`];
      case 'text': return [`${ind}<p${common}>${esc(b.text)}</p>`];
      case 'shape': return [`${ind}<shape${at('shape', b.shape)}${common} />`];
      case 'image': return [`${ind}<img src="${esc(img(b.uri))}"${at('fit', b.fit)}${common} />`];
      case 'html': return [`${ind}<block${common}>${b.html}</block>`];
      case 'table': return [`${ind}<tablefield key="${esc(b.key)}" label="${esc(b.label)}"${at('rows', b.rows)}${at('header', b.header === false ? 'false' : '')} columns="${esc(b.columns.map((c) => [c.key, encodeURIComponent(c.label), c.type, c.w ?? 1].join(':')).join(';'))}"${common} />`];
      default: return [`${ind}<field key="${esc(b.key)}" label="${esc(b.label)}" type="${b.type}"${at('default', b.default)}${at('formula', b.formula)}${at('format', b.format)}${at('variant', b.variant)}${at('placeholder', b.placeholder)}${at('wiki', b.wikiPageId)}${common} />`];
    }
  });
  return [...head, ...level(t.blocks, '')].join('\n');
}

/* ---------- Leitura tolerante de HTML ---------- */
interface El { tag: string; attrs: Record<string, string>; kids: (El | string)[]; s: number; e: number; innerS: number; innerE: number }
const VOID = new Set('br hr img input col meta link source wbr area base embed param track field shape sheet tablefield'.split(' '));
const TAG_RE = /<!--[\s\S]*?-->|<(\/?)([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g;
const ATTR_RE = /([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+)))?/g;
function attrsOf(src: string): Record<string, string> {
  const a: Record<string, string> = {};
  for (const m of src.matchAll(ATTR_RE)) a[m[1].toLowerCase()] = unesc(m[2] ?? m[3] ?? m[4] ?? '');
  return a;
}
export function parseTree(src: string): (El | string)[] {
  const root: El = { tag: '#root', attrs: {}, kids: [], s: 0, e: src.length, innerS: 0, innerE: src.length };
  const stack: El[] = [root]; let last = 0; let m: RegExpExecArray | null;
  TAG_RE.lastIndex = 0;
  const text = (to: number) => { if (to > last) stack[stack.length - 1].kids.push(src.slice(last, to)); };
  while ((m = TAG_RE.exec(src))) {
    if (m[0].startsWith('<!--')) { text(m.index); last = m.index + m[0].length; continue; }
    text(m.index); last = m.index + m[0].length;
    const tag = m[2].toLowerCase();
    if (m[1]) {                                       // fechamento
      let i = stack.length - 1; while (i > 0 && stack[i].tag !== tag) i--;
      if (i > 0) { const el = stack[i]; el.innerE = m.index; el.e = last; stack.length = i; }
      continue;
    }
    const el: El = { tag, attrs: attrsOf(m[3]), kids: [], s: m.index, e: last, innerS: last, innerE: last };
    stack[stack.length - 1].kids.push(el);
    if (m[4] || VOID.has(tag)) continue;
    if (tag === 'style' || tag === 'script') {         // conteúdo cru
      const end = src.toLowerCase().indexOf(`</${tag}`, last); const close = end < 0 ? src.length : end;
      el.kids.push(src.slice(last, close)); el.innerE = close; const gt = src.indexOf('>', close); el.e = gt < 0 ? src.length : gt + 1; last = el.e; TAG_RE.lastIndex = last; continue;
    }
    stack.push(el);
  }
  text(src.length);
  for (const el of stack.slice(1)) { el.innerE = src.length; el.e = src.length; }   // não fechados: vão até o fim
  return root.kids;
}

const num = (v: string | undefined) => (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);
const layoutOf = (a: Record<string, string>): SheetLayout => {
  const cols = num(a.cols), gap = num(a.gap);
  return {
    ...(['free', 'row', 'column', 'grid'].includes(a.layout) ? { layout: a.layout as SheetLayout['layout'] } : {}),
    ...(cols !== undefined ? { cols } : {}), ...(gap !== undefined ? { gap } : {}),
    ...(a.wrap === 'true' ? { wrap: true } : {}),
    ...(['start', 'center', 'end', 'stretch'].includes(a.alignitems) ? { alignItems: a.alignitems as SheetLayout['alignItems'] } : {}),
    ...(['start', 'center', 'end', 'between', 'around'].includes(a.justify) ? { justify: a.justify as SheetLayout['justify'] } : {}),
  };
};
const stripUndef = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const cleanStyle = (i: SheetItem): SheetItem => (i.style ? i : (() => { const { style: _s, ...rest } = i as SheetItem & { style?: ItemStyle }; return rest as SheetItem; })());

/* ---------- HTML → visual ---------- */
export function htmlToTemplate(html: string, opts: HtmlOptions = {}): ParseResult {
  const errors: string[] = []; const assets = { ...(opts.assets ?? {}) };
  const keys = new Set<string>(), ids = new Set<string>(); const cssParts: string[] = []; let style: SheetStyle | undefined; const warned = new Set<string>();
  const warn = (m: string) => { if (!warned.has(m)) { warned.add(m); errors.push(m); } };
  const resolveImg = (v: string | undefined) => { if (!v) return undefined; if (!v.startsWith('@')) return v; const u = assets[v.slice(1)]; if (u === undefined) { warn(`Imagem ${v} não existe na tabela de imagens.`); return undefined; } return u; };

  const styleOf = (a: Record<string, string>): ItemStyle | undefined => {
    const st: Record<string, unknown> = {};
    for (const [k, attr, ty] of STYLE_ATTRS) {
      const raw = a[attr]; if (raw === undefined || raw === '') continue;
      if (ty === 's') st[k] = raw; else if (ty === 'sides') { const v = raw.split(',').map(Number); if (v.length === 4 && v.every(Number.isFinite)) st[k] = v; } else if (ty === 'grad') { const [from, to, ang] = raw.split('|'); if (from && to) st[k] = { from, to, angle: Number(ang) || 0 }; } else if (ty === 'b') st[k] = raw === 'true' || undefined; else if (ty === 'img') { const u = resolveImg(raw); if (u) st[k] = u; } else { const v = Number(raw); if (Number.isFinite(v)) st[k] = v; }
    }
    return Object.keys(st).length ? (st as ItemStyle) : undefined;
  };
  const posOf = (a: Record<string, string>) => {
    const id = a.id && !ids.has(a.id) ? a.id : undefined; if (id) ids.add(id);
    return { ...(id ? { id } : {}), x: num(a.x), y: num(a.y), w: num(a.w), h: num(a.h), z: num(a.z), fill: a.fill === 'true' || undefined, locked: a.locked === 'true' || undefined, editable: a.editable === 'true' || undefined, className: a.class || undefined, css: a.css || undefined, style: styleOf(a) };
  };
  const innerText = (el: El) => html.slice(el.innerS, el.innerE);

  const level = (nodes: (El | string)[], root: boolean): SheetItem[] => {
    const raw: NewItem[] = [];
    for (const n of nodes) {
      if (typeof n === 'string') { if (n.trim()) warn('Texto solto fora de uma tag foi ignorado (use <p> ou <block>).'); continue; }
      const a = n.attrs;
      switch (n.tag) {
        case 'sheet': {
          if (!root) break;
          const st: Record<string, unknown> = { ...layoutOf(a) };
          for (const [k, attr, ty] of SHEET_ATTRS) { const v = a[attr]; if (v === undefined || v === '') continue; st[k] = ty === 'n' ? Number(v) : ty === 'img' ? resolveImg(v) : v; }
          const pm = /^(\d+)(?:\s*[x×]\s*(\d+|undefined))?$/.exec(a.page ?? '');
          if (pm) st.page = { w: Number(pm[1]), ...(Number(pm[2]) > 0 ? { h: Number(pm[2]) } : {}) };
          for (const k of Object.keys(st)) if (st[k] === undefined) delete st[k];
          style = st as SheetStyle; break;
        }
        case 'style': cssParts.push(typeof n.kids[0] === 'string' ? n.kids[0] : ''); break;
        case 'group': {
          const pos = posOf(a), padding = num(a.padding);
          raw.push({ kind: 'group', children: level(n.kids, false), ...layoutOf(a),
            ...(a.autosize === 'true' ? { autoSize: true } : {}), ...(padding !== undefined ? { padding } : {}),
            ...(a.title ? { title: a.title } : {}), ...pos } as NewItem);
          break;
        }
        case 'h2': case 'p': {
          const inner = innerText(n);
          if (inner.includes('<')) raw.push({ kind: 'html', html: html.slice(n.s, n.e), ...posOf(a) } as NewItem);    // tem formatação: mantém como HTML livre
          else raw.push({ kind: n.tag === 'h2' ? 'heading' : 'text', text: unesc(inner.trim()), ...posOf(a) } as NewItem);
          break;
        }
        case 'shape': raw.push({ kind: 'shape', shape: (['rect', 'ellipse', 'line'].includes(a.shape) ? a.shape : 'rect') as 'rect', ...posOf(a) } as NewItem); break;
        case 'img': { const uri = resolveImg(a.src) ?? ''; raw.push({ kind: 'image', uri, fit: a.fit === 'contain' ? 'contain' : 'cover', ...posOf(a) } as NewItem); break; }
        case 'block': raw.push({ kind: 'html', html: innerText(n), ...posOf(a) } as NewItem); break;
        case 'tablefield': {
          const key = (a.key ?? '').trim(); if (!key) { warn('Tabela sem "key" ignorada.'); break; }
          if (keys.has(key)) { warn(`Chave duplicada: "${key}".`); break; } keys.add(key);
          const columns: TableCol[] = (a.columns ?? '').split(';').filter(Boolean).map((c) => { const [k, l, ty, w] = c.split(':'); return { key: k, label: l ? decodeURIComponent(l) : k, type: (['text', 'number', 'checkbox'].includes(ty) ? ty : 'text') as TableCol['type'], w: num(w) ?? 1 }; });
          raw.push({ kind: 'table', key, label: a.label || key, columns: columns.length ? columns : [{ key: 'item', label: 'Item', type: 'text', w: 1 }], ...(num(a.rows) ? { rows: num(a.rows) } : {}), ...(a.header === 'false' ? { header: false } : {}), ...posOf(a) } as NewItem);
          break;
        }
        case 'field': {
          const key = (a.key ?? '').trim();
          if (!key) { warn('Campo sem "key" ignorado.'); break; }
          if (keys.has(key)) { warn(`Chave duplicada: "${key}".`); break; } keys.add(key);
          let type = (a.type ?? 'text') as FieldType;
          if (!FIELD_TYPES.includes(type)) { warn(`Tipo inválido em "${key}" (usando text).`); type = 'text'; }
          const def = a.default === undefined ? undefined : type === 'number' ? Number(a.default) : type === 'checkbox' ? a.default === 'true' : a.default;
          raw.push({ kind: 'field', key, label: a.label || key, type, ...(a.wiki ? { wikiPageId: a.wiki } : {}), ...(def !== undefined ? { default: def } : {}), ...(a.formula ? { formula: a.formula } : {}), ...(['signed', 'int', 'dec1'].includes(a.format) ? { format: a.format as 'signed' } : {}), ...(['box', 'circle', 'dot', 'star'].includes(a.variant) ? { variant: a.variant as 'box' } : {}), ...(a.placeholder ? { placeholder: a.placeholder } : {}), ...posOf(a) } as NewItem);
          break;
        }
        default:
          if (n.tag === 'script') warn('<script> não é executado e foi mantido apenas como texto do bloco.');
          raw.push({ kind: 'html', html: html.slice(n.s, n.e), ...posOf({}) } as NewItem);   // HTML livre vira um bloco
      }
    }
    // com x,y: posição própria; sem: empilha em px abaixo do que já existe (ou segue o fluxo do div pai)
    const full = (r: NewItem, x: number, y: number) => ({ ...defaultPx(r as { kind: string; type?: FieldType }), ...stripUndef(r), id: (r as { id?: string }).id ?? newId(), floating: true, x: r.x ?? x, y: r.y ?? y }) as SheetItem;
    const placed = new Map(raw.filter((r) => r.x !== undefined && r.y !== undefined).map((r) => [r, full(r, 0, 0)]));
    let y = placed.size ? bottomOf([...placed.values()]) + GAP : 0;
    return raw.map((r) => {
      const existing = placed.get(r);
      if (existing) return cleanStyle(existing);
      const item = full(r, 0, y);
      y = bottomOf([item]) + GAP;
      return cleanStyle(item);
    });
  };
  const blocks = level(parseTree(html), true);
  const css = [opts.css ?? '', ...cssParts].map((x) => x.trim()).filter(Boolean).join('\n\n');
  return { template: { blocks, ...(style ? { style } : {}), ...(css ? { css } : {}) }, errors, assets };
}
