import { ReactNode, createElement, useId, useMemo, useRef } from 'react';
import { Box } from '@mui/material';
import { FieldValue } from '@td/core';
import { readImage } from './image';

/**
 * Ficha em HTML + CSS livres. Nada é executado: o HTML é lido por DOMParser, filtrado por uma lista de tags e atributos
 * permitidos (sem scripts, eventos, links, iframes) e reconstruído como elementos React; o CSS é lido pelo próprio navegador,
 * cada regra ganha o prefixo da ficha (não vaza para o app) e valores com url() externa são descartados.
 *
 * Campos: <field key="forca" label="Força" type="number"></field>, ou <input data-field="forca"> / <textarea data-field> / <select data-field>.
 * Mostrar um valor: <value key="forca"></value> ou <span data-value="forca"></span>.
 */
const TAGS = new Set('div span p h1 h2 h3 h4 h5 h6 ul ol li dl dt dd table thead tbody tfoot tr td th caption colgroup col img b i u s strong em small sub sup mark code pre blockquote hr br section article aside header footer nav main figure figcaption label fieldset legend details summary abbr kbd q cite time'.split(' '));
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'link', 'meta', 'title', 'head', 'svg', 'math', 'form']);
const ATTRS: Record<string, string> = { class: 'className', id: 'id', title: 'title', alt: 'alt', width: 'width', height: 'height', colspan: 'colSpan', rowspan: 'rowSpan', role: 'role', lang: 'lang', dir: 'dir', hidden: 'hidden', for: 'htmlFor', open: 'open', start: 'start', datetime: 'dateTime' };
const INPUT_ATTRS: Record<string, string> = { placeholder: 'placeholder', min: 'min', max: 'max', step: 'step', rows: 'rows', cols: 'cols', maxlength: 'maxLength', size: 'size', autocomplete: 'autoComplete' };

const badValue = (v: string) => /expression\s*\(|javascript:|-moz-binding|behavior\s*:|@import/i.test(v) || (/url\s*\(/i.test(v) && !/url\(\s*["']?data:image\//i.test(v));
const camel = (p: string) => (p.startsWith('--') ? p : p.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()));
export function parseStyle(src: string): Record<string, string> {
  const out: Record<string, string> = {}; let depth = 0, cur = ''; const parts: string[] = [];
  for (const ch of src) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ';' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch; }
  parts.push(cur);
  for (const d of parts) { const i = d.indexOf(':'); if (i < 1) continue; const p = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim(); if (/^(-?-?[a-z][a-z0-9-]*)$/.test(p) && v && !badValue(v)) out[camel(p)] = v; }
  return out;
}

/** Prefixa cada regra com o escopo da ficha e remove o que é perigoso (@import, @font-face, url() externa…). */
export function scopeCss(css: string, scope: string): string {
  let sheet: CSSStyleSheet;
  try { sheet = new CSSStyleSheet(); sheet.replaceSync(css); } catch { return ''; }
  const splitSel = (s: string) => { const out: string[] = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()).filter(Boolean); };
  const prefix = (sel: string) => (/^(:root|html|body)(?![\w-])/i.test(sel) ? sel.replace(/^(:root|html|body)/i, `.${scope}`) : `.${scope} ${sel}`);
  const decl = (st: CSSStyleDeclaration) => { const o: string[] = []; for (let i = 0; i < st.length; i++) { const p = st[i], v = st.getPropertyValue(p); if (!badValue(v)) o.push(`${p}:${v}${st.getPropertyPriority(p) ? ' !important' : ''}`); } return o.join(';'); };
  const walk = (rules: CSSRuleList): string[] => {
    const out: string[] = [];
    for (const r of Array.from(rules)) {
      if (r instanceof CSSStyleRule) out.push(`${splitSel(r.selectorText).map(prefix).join(',')}{${decl(r.style)}}`);
      else if (r instanceof CSSMediaRule) out.push(`@media ${r.conditionText}{${walk(r.cssRules).join('')}}`);
      else if (r instanceof CSSSupportsRule) out.push(`@supports ${r.conditionText}{${walk(r.cssRules).join('')}}`);
      else if (r instanceof CSSKeyframesRule && !badValue(r.cssText)) out.push(r.cssText);
    }
    return out;
  };
  return walk(sheet.cssRules).join('\n');
}

interface Ctx { values: Record<string, FieldValue>; onChange?: (k: string, v: FieldValue) => void; readOnly?: boolean; canEditLocked?: boolean }

function ImageField({ value, onPick, disabled, className }: { value?: string; onPick: (u: string) => void; disabled?: boolean; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <span className={`td-image ${className ?? ''}`} style={{ display: 'inline-block', position: 'relative' }}>
      {value ? <img src={value} alt="" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="td-image-empty" style={{ display: 'grid', placeItems: 'center', minHeight: 64, opacity: 0.5 }}>🖼</span>}
      {!disabled && <button type="button" onClick={() => ref.current?.click()} style={{ position: 'absolute', right: 4, bottom: 4 }}>{value ? 'Trocar' : 'Imagem'}</button>}
      <input ref={ref} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) onPick((await readImage(f, 512)).uri); }} />
    </span>
  );
}

function Bound({ tag, attrs, ctx, kids, label, ftype }: { tag: 'input' | 'textarea' | 'select'; attrs: Record<string, string>; ctx: Ctx; kids: ReactNode; label?: string; ftype?: string }) {
  const key = attrs.key ?? attrs['data-field']; const v = ctx.values[key];
  const type = (ftype ?? (tag === 'textarea' ? 'longtext' : attrs.type ?? 'text'));
  const locked = attrs['data-locked'] !== undefined && !ctx.canEditLocked;
  const dis = !!ctx.readOnly || locked;
  const common: Record<string, unknown> = { className: `td-input ${attrs.class ?? ''}`.trim(), 'aria-label': label ?? key, style: attrs.style ? parseStyle(attrs.style) : undefined };
  for (const [k, p] of Object.entries(INPUT_ATTRS)) if (attrs[k] !== undefined) common[p] = attrs[k];
  if (type === 'image') return <ImageField value={v as string | undefined} disabled={dis} onPick={(u) => ctx.onChange?.(key, u)} className={attrs.class} />;
  if (type === 'checkbox') return <input {...common} type="checkbox" checked={!!v} disabled={dis} onChange={(e) => ctx.onChange?.(key, e.target.checked)} />;
  if (tag === 'select') return createElement('select', { ...common, value: (v as string | number | undefined) ?? '', disabled: dis, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => ctx.onChange?.(key, e.target.value) }, kids);
  if (type === 'longtext' || tag === 'textarea') return <textarea {...common} value={(v as string | undefined) ?? ''} readOnly={dis} onChange={(e) => ctx.onChange?.(key, e.target.value)} />;
  if (type === 'number') return <input {...common} type="number" value={(v as number | string | undefined) ?? ''} readOnly={dis} onChange={(e) => ctx.onChange?.(key, e.target.value === '' ? '' : Number(e.target.value))} />;
  return <input {...common} type="text" value={(v as string | number | undefined) ?? ''} readOnly={dis} onChange={(e) => ctx.onChange?.(key, e.target.value)} />;
}

function convert(node: Node, ctx: Ctx, k: string): ReactNode {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return null;
  const el = node as Element; const tag = el.tagName.toLowerCase();
  if (DROP.has(tag)) return null;
  const kids = (): ReactNode[] => Array.from(el.childNodes).map((c, i) => convert(c, ctx, `${k}.${i}`));
  const a: Record<string, string> = {}; for (const at of Array.from(el.attributes)) a[at.name.toLowerCase()] = at.value;

  if (tag === 'field') {
    const key = (a.key ?? '').trim(); if (!key) return null;
    const type = a.type ?? 'text'; const label = a.label ?? key;
    const attrs = { ...a, key, class: undefined as unknown as string };
    return (
      <label key={k} className={`td-field td-field-${type} ${a.class ?? ''}`.trim()} style={a.style ? parseStyle(a.style) : undefined}>
        {type !== 'image' && <span className="td-label">{label}</span>}
        <Bound tag={type === 'longtext' ? 'textarea' : 'input'} attrs={{ ...attrs, 'data-locked': a['data-locked'] ?? a.locked as string }} ctx={ctx} kids={null} label={label} ftype={type} />
      </label>
    );
  }
  if ((tag === 'input' || tag === 'textarea' || tag === 'select') && a['data-field']) return <Bound key={k} tag={tag} attrs={a} ctx={ctx} kids={tag === 'select' ? kids() : null} />;
  if (tag === 'option') return createElement('option', { key: k, value: a.value }, ...kids());
  if (tag === 'value' || a['data-value'] !== undefined) {
    const key = (a.key ?? a['data-value'] ?? '').trim(); const v = ctx.values[key];
    return <span key={k} className={`td-value ${a.class ?? ''}`.trim()} style={a.style ? parseStyle(a.style) : undefined}>{v === undefined || v === '' ? '' : String(v)}</span>;
  }
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return null;     // entradas sem data-field não fazem nada
  if (!TAGS.has(tag)) return <>{kids()}</>;                                         // tag desconhecida: mantém só o conteúdo
  const props: Record<string, unknown> = { key: k };
  for (const [n, p] of Object.entries(ATTRS)) if (a[n] !== undefined) props[p] = n === 'hidden' || n === 'open' ? true : a[n];
  for (const n of Object.keys(a)) if (n.startsWith('data-') || n.startsWith('aria-')) props[n] = a[n];
  if (a.style) props.style = parseStyle(a.style);
  if (tag === 'img') { if (!/^(data:image\/|blob:)/i.test(a.src ?? '')) return null; props.src = a.src; return createElement('img', { ...props, draggable: false }); }
  if (tag === 'br' || tag === 'hr' || tag === 'col') return createElement(tag, props);
  return createElement(tag, props, ...kids());
}

/** Conteúdo de HTML livre (já filtrado), ligado aos campos da ficha. */
export function HtmlContent({ html, values, onChange, readOnly, canEditLocked }: { html: string } & Partial<Ctx>) {
  const doc = useMemo(() => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html'), [html]);
  const ctx: Ctx = { values: values ?? {}, onChange, readOnly, canEditLocked };
  return <>{Array.from(doc.body.childNodes).map((n, i) => convert(n, ctx, String(i)))}</>;
}

/** Escopo do CSS da ficha: as regras só valem dentro dele. */
export function SheetScope({ css, children }: { css?: string; children: ReactNode }) {
  const id = useId(); const scope = `tdc-${id.replace(/[^a-zA-Z0-9]/g, '')}`;
  const scoped = useMemo(() => (css ? scopeCss(css, scope) : ''), [css, scope]);
  return <>{scoped && <style>{scoped}</style>}<Box className={scope} sx={{ position: 'relative', isolation: 'isolate' }}>{children}</Box></>;
}

export function CustomSheet({ html, css, values, onChange, readOnly, canEditLocked }: { html: string; css: string } & Partial<Ctx>) {
  return (
    <SheetScope css={css}>
      <Box sx={{ contain: 'layout paint', overflow: 'auto', color: 'inherit', font: 'inherit', '& input, & textarea, & select': { font: 'inherit', color: 'inherit' } }}>
        <HtmlContent html={html} values={values} onChange={onChange} readOnly={readOnly} canEditLocked={canEditLocked} />
      </Box>
    </SheetScope>
  );
}
