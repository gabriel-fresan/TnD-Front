import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, Checkbox, IconButton, InputBase, Tooltip, Typography } from '@mui/material';
import MenuBook from '@mui/icons-material/MenuBook';
import Lock from '@mui/icons-material/LockOutlined';
import AddPhoto from '@mui/icons-material/AddPhotoAlternateOutlined';
import { FieldValue, ItemStyle, SHEET_W, Sides, SheetItem, SheetStyle, bottomOf, formatNumber, groupCols, isFlow, moveItem, setChildren, setStyle, sheetGridTrack, sheetItemSize } from '@td/core';
import Close from '@mui/icons-material/Close';
import Calculate from '@mui/icons-material/CalculateOutlined';
import { HtmlContent, parseStyle } from './CustomSheet';
import type { ReactNode } from 'react';
import { useM3 } from '../theme';
import { readImage } from './image';

const sidesCss = (s?: Sides) => (s ? s.map((v) => `${v}px`).join(' ') : undefined);
const SHADOW = ['none', '0 1px 3px rgba(0,0,0,.3)', '0 3px 8px rgba(0,0,0,.3)', '0 8px 20px rgba(0,0,0,.35)'];

const FONT: Record<string, string> = {
  serif: 'Georgia, "Times New Roman", serif', sans: 'system-ui, "Segoe UI", sans-serif', mono: 'ui-monospace, "SF Mono", Menlo, monospace',
  cursive: '"Brush Script MT", "Segoe Script", "Comic Sans MS", cursive', fantasy: 'Papyrus, Copperplate, "Luminari", fantasy', slab: 'Rockwell, "Roboto Slab", Georgia, serif',
};
const TSHADOW = [undefined, '0 1px 2px rgba(0,0,0,.5)', '0 2px 4px rgba(0,0,0,.6)', '0 0 8px rgba(0,0,0,.85)'];
const ALIGN = { top: 'flex-start', center: 'center', bottom: 'flex-end' } as const;
/** Tipografia de um item. */
const typo = (st: ItemStyle) => ({
  fontFamily: st.font ? (FONT[st.font] ?? st.font) : undefined, fontWeight: st.weight, letterSpacing: st.spacing ? `${st.spacing}px` : undefined,
  textTransform: st.upper ? ('uppercase' as const) : undefined, lineHeight: st.leading, textShadow: TSHADOW[st.textShadow ?? 0],
  fontStyle: st.italic ? ('italic' as const) : undefined, textDecoration: st.underline ? 'underline' : undefined,
});
/** Fundo: degradê (sob) + imagem. */
const bgImg = (st: ItemStyle, resolve: (v?: string) => string | undefined) => {
  const layers = [st.gradient ? `linear-gradient(${st.gradient.angle}deg, ${resolve(st.gradient.from)}, ${resolve(st.gradient.to)})` : '', st.bgImage ? `url("${st.bgImage}")` : ''].filter(Boolean);
  if (!layers.length) return {};
  return { backgroundImage: layers.join(', '), ...(st.bgImage ? { backgroundSize: [st.gradient ? 'auto' : '', st.bgFit === 'contain' ? 'contain' : st.bgFit === 'fill' ? '100% 100%' : 'cover'].filter(Boolean).join(', '), backgroundRepeat: 'no-repeat', backgroundPosition: 'center' } : {}) };
};

/** Marca de um campo "caixa": quadrada, redonda, ponto ou estrela. */
function Mark({ variant, checked, disabled, onToggle, color, label }: { variant?: string; checked: boolean; disabled?: boolean; onToggle: () => void; color: string; label: string }) {
  if (!variant || variant === 'box') return <Checkbox size="small" checked={checked} disabled={disabled} onChange={onToggle} inputProps={{ 'aria-label': label }} sx={{ p: 0, color, '&.Mui-checked': { color } }} />;
  const common = { role: 'checkbox', 'aria-checked': checked, 'aria-label': label, tabIndex: disabled ? -1 : 0, onClick: () => !disabled && onToggle(), onKeyDown: (e: React.KeyboardEvent) => { if (!disabled && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); onToggle(); } } };
  if (variant === 'star') return <Box {...common} sx={{ cursor: disabled ? 'default' : 'pointer', color, fontSize: 'inherit', lineHeight: 1, userSelect: 'none' }}>{checked ? '★' : '☆'}</Box>;
  return <Box {...common} sx={{ width: '100%', maxWidth: 28, aspectRatio: '1', borderRadius: '50%', boxSizing: 'border-box', cursor: disabled ? 'default' : 'pointer', border: `${variant === 'dot' ? 1.5 : 2}px solid ${color}`, display: 'grid', placeItems: 'center', '&::after': { content: '""', width: variant === 'dot' ? '100%' : '55%', height: variant === 'dot' ? '100%' : '55%', borderRadius: '50%', bgcolor: color, opacity: checked ? 1 : 0, transition: 'opacity .1s' } }} />;
}

/** Tabela dinâmica: linhas que quem preenche adiciona e remove. O valor é um JSON em texto. */
function TableField({ item, value, onChange, readOnly, st, resolve }: { item: Extract<SheetItem, { kind: 'table' }>; value?: FieldValue; onChange?: (k: string, v: FieldValue) => void; readOnly?: boolean; st: ItemStyle; resolve: (v?: string) => string | undefined }) {
  const { c } = useM3();
  let rows: Record<string, string | number | boolean>[] = [];
  try { const p = JSON.parse(String(value ?? '[]')); if (Array.isArray(p)) rows = p; } catch { /* valor inválido: começa vazio */ }
  const total = Math.max(item.rows ?? 3, rows.length);
  const tpl = item.columns.map((cl) => `${cl.w ?? 1}fr`).join(' ') + (readOnly ? '' : ' 22px');
  const set = (r: number, key: string, v: string | number | boolean) => { const next = Array.from({ length: Math.max(rows.length, r + 1) }, (_, i) => ({ ...(rows[i] ?? {}) })); next[r][key] = v; onChange?.(item.key, JSON.stringify(next)); };
  const col = resolve(st.color) ?? c.onSurface;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'auto', px: 1.5, py: 1 }}>
      {st.labelPos !== 'hidden' && <Typography variant="caption" sx={{ fontWeight: 600, color: resolve(st.color) ?? c.onSurfaceVariant, mb: 0.5 }}>{item.label}</Typography>}
      {item.header !== false && <Box sx={{ display: 'grid', gridTemplateColumns: tpl, gap: 0.5, pb: 0.25, borderBottom: `1px solid ${c.outlineVariant}` }}>{item.columns.map((cl) => <Typography key={cl.key} variant="caption" noWrap sx={{ color: resolve(st.color) ?? c.onSurfaceVariant, opacity: 0.8 }}>{cl.label}</Typography>)}{!readOnly && <span />}</Box>}
      {Array.from({ length: total }, (_, r) => (
        <Box key={r} sx={{ display: 'grid', gridTemplateColumns: tpl, gap: 0.5, alignItems: 'center', minHeight: 26, borderBottom: `1px solid ${c.outlineVariant}`, '& .rm': { opacity: 0 }, '&:hover .rm': { opacity: 1 } }}>
          {item.columns.map((cl) => cl.type === 'checkbox'
            ? <Checkbox key={cl.key} size="small" checked={!!rows[r]?.[cl.key]} disabled={readOnly} onChange={(e) => set(r, cl.key, e.target.checked)} sx={{ p: 0, color: col }} inputProps={{ 'aria-label': `${cl.label} ${r + 1}` }} />
            : <InputBase key={cl.key} type={cl.type === 'number' ? 'number' : 'text'} readOnly={readOnly} value={rows[r]?.[cl.key] === undefined ? '' : String(rows[r][cl.key])} onChange={(e) => set(r, cl.key, cl.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} inputProps={{ 'aria-label': `${cl.label} ${r + 1}`, style: { padding: 0 } }} sx={{ fontSize: st.fontSize ?? 14, color: col, fontFamily: 'inherit' }} />)}
          {!readOnly && <IconButton className="rm" size="small" aria-label={`remover linha ${r + 1}`} disabled={r >= rows.length} onClick={() => onChange?.(item.key, JSON.stringify(rows.filter((_, i) => i !== r)))} sx={{ p: 0, width: 20, height: 20, color: col }}><Close sx={{ fontSize: 14 }} /></IconButton>}
        </Box>
      ))}
      {!readOnly && <Button size="small" onClick={() => onChange?.(item.key, JSON.stringify([...rows, {}]))} sx={{ alignSelf: 'flex-start', mt: 0.5, color: col }}>+ linha</Button>}
    </Box>
  );
}

/** Um card do bento. `inert` desliga a interação (modo edição). */
function Tile({ item, value, values, onChange, readOnly, inert, editing, onHelp, text, onText, canEditLocked, renderGroup }: {
  renderGroup?: (g: Extract<SheetItem, { kind: 'group' }>) => ReactNode; values?: Record<string, FieldValue>;
  item: SheetItem; value?: FieldValue; onChange?: (k: string, v: FieldValue) => void; readOnly?: boolean; inert?: boolean; onHelp?: (id: string) => void;
  text?: string; onText?: (id: string, t: string) => void; canEditLocked?: boolean; editing?: boolean;
}) {
  const { c, resolve } = useM3();
  const st = item.style ?? {};
  const T = typo(st);
  const sides = !!st.borderW?.some((v) => v > 0);
  const border = sides || st.border ? 'sim' : undefined;             // só indica que existe borda
  const borderObj = sides ? { borderStyle: st.borderStyle ?? 'solid', borderColor: resolve(st.borderColor ?? 'm3:outline'), borderWidth: sidesCss(st.borderW) } : st.border ? { border: `${st.border}px ${st.borderStyle ?? 'solid'} ${resolve(st.borderColor ?? 'm3:outline')}` } : {};
  const padO = st.pad ? { padding: sidesCss(st.pad) } : {};
  const base = { height: '100%', boxSizing: 'border-box' as const, overflow: st.overflow ?? 'hidden', opacity: st.opacity, boxShadow: SHADOW[st.shadow ?? 0], ...borderObj, color: resolve(st.color), ...T, ...bgImg(st, resolve) };
  const justify = st.align === 'center' ? 'center' : st.align === 'right' ? 'flex-end' : 'flex-start';

  if (item.kind === 'group') {
    return (
      <Box sx={{ ...base, overflow: st.overflow ?? (editing || item.autoSize ? 'visible' : 'hidden'), display: 'flex', flexDirection: 'column', bgcolor: resolve(st.bg), borderRadius: `${st.radius ?? 12}px`, p: `${item.padding ?? (st.bg || border ? 8 : 0)}px`, ...padO }}>
        {item.title && <Typography variant="subtitle2" noWrap sx={{ mb: 0.5, ...(item.autoSize ? { lineHeight: '24px' } : {}), color: resolve(st.color), textAlign: st.align, fontFamily: 'inherit', fontWeight: 'inherit' }}>{item.title}</Typography>}
        <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}>{renderGroup?.(item)}</Box>
      </Box>
    );
  }
  if (item.kind === 'html') {
    return <Box sx={{ ...base, overflow: 'auto', bgcolor: resolve(st.bg), borderRadius: `${st.radius ?? 0}px`, pointerEvents: inert ? 'none' : 'auto', textAlign: st.align, fontSize: st.fontSize, ...padO }}><HtmlContent html={item.html} values={values} onChange={onChange} readOnly={readOnly || inert} canEditLocked={canEditLocked} /></Box>;
  }
  if (item.kind === 'table') {
    return <Box sx={{ ...base, bgcolor: resolve(st.bg) ?? c.surfaceContainerHighest, borderRadius: `${st.radius ?? 12}px`, pointerEvents: inert ? 'none' : 'auto' }}><TableField item={item} value={values?.[item.key] ?? value} onChange={onChange} readOnly={readOnly || inert} st={st} resolve={resolve} /></Box>;
  }
  const shownText = (item.kind === 'heading' || item.kind === 'text') ? (text ?? item.text) : '';
  const textEditable = (item.kind === 'heading' || item.kind === 'text') && !!item.editable && !readOnly && !inert && !!onText;
  if (item.kind === 'heading' || item.kind === 'text') {
    const head = item.kind === 'heading';
    const color = resolve(st.color) ?? (head ? c.primary : c.onSurfaceVariant);
    return (
      <Box sx={{ ...base, display: 'flex', alignItems: ALIGN[st.valign ?? (head ? 'bottom' : 'center')], pb: head && !st.valign ? 0.5 : 0, bgcolor: resolve(st.bg), borderRadius: `${st.radius ?? 0}px`, px: st.bg || border ? 1.5 : 0, justifyContent: justify, ...padO }}>
        {textEditable
          ? <InputBase fullWidth multiline={!head} value={shownText} onChange={(e) => onText!(item.id, e.target.value)} inputProps={{ 'aria-label': head ? 'título editável' : 'texto editável', style: { textAlign: st.align } }} sx={{ color, fontSize: st.fontSize ?? (head ? 20 : 14), fontWeight: st.weight ?? (head ? 500 : undefined), fontFamily: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', lineHeight: 'inherit' }} />
          : <Typography variant={head ? 'h6' : 'body2'} noWrap={head} sx={{ color, fontSize: st.fontSize, textAlign: st.align, fontFamily: 'inherit', fontWeight: st.weight ?? undefined, letterSpacing: 'inherit', textTransform: 'inherit', lineHeight: st.leading ?? undefined, textShadow: 'inherit', whiteSpace: head ? undefined : 'pre-wrap', width: '100%' }}>{shownText}</Typography>}
      </Box>
    );
  }
  if (item.kind === 'shape') {
    const line = item.shape === 'line';
    return <Box sx={{ ...base, ...(line ? {} : borderObj), bgcolor: resolve(st.bg) ?? (line ? c.outline : c.secondaryContainer), borderRadius: item.shape === 'ellipse' ? '50%' : `${st.radius ?? (line ? 2 : 12)}px`, ...(line ? { height: st.border || 3, alignSelf: 'center', marginTop: `calc(50% - ${(st.border || 3) / 2}px)` } : {}) }} />;
  }
  if (item.kind === 'image') return item.uri
    ? <Box component="img" src={item.uri} alt="" draggable={false} sx={{ ...base, display: 'block', width: '100%', objectFit: item.fit ?? 'cover', borderRadius: `${st.radius ?? 12}px` }} />
    : <Box sx={{ ...base, display: 'grid', placeItems: 'center', bgcolor: c.surfaceContainerHighest, borderRadius: `${st.radius ?? 12}px`, color: c.outline }}><AddPhoto /></Box>;

  // campo
  const help = item.wikiPageId && (
    <IconButton size="small" aria-label={`Ajuda: ${item.label}`} onClick={() => onHelp?.(item.wikiPageId!)} onPointerDown={(e) => e.stopPropagation()} sx={{ p: 0.25, color: c.onSurfaceVariant }}><MenuBook sx={{ fontSize: 16 }} /></IconButton>
  );
  const lockedForMe = !!item.locked && !canEditLocked;
  const computed = !!item.formula;
  readOnly = readOnly || lockedForMe || computed;
  const big = item.h >= 56;
  const fs = st.fontSize ?? (big && item.type === 'number' ? 28 : 15);
  const lab = st.labelPos ?? 'top';
  const tone = resolve(st.color);
  const shown = computed ? formatNumber(Number(value), item.format) : (value as string | number | undefined) ?? '';
  const bare = lab === 'hidden' && (st.bg === 'transparent');
  const input = item.type === 'checkbox'
    ? <Box sx={{ flex: 1, display: 'flex', alignItems: ALIGN[st.valign ?? 'center'], justifyContent: justify, fontSize: fs }}><Mark variant={item.variant} checked={!!value} disabled={readOnly || inert} onToggle={() => onChange?.(item.key, !value)} color={tone ?? c.onSurface} label={item.label} /></Box>
    : item.type === 'image' ? <FieldImage value={value as string | undefined} disabled={readOnly || inert} onPick={(u) => onChange?.(item.key, u)} radius={st.radius ?? 12} />
    : <InputBase fullWidth multiline={item.type === 'longtext'} readOnly={readOnly || inert} type={item.type === 'number' && !computed ? 'number' : 'text'}
        value={shown} placeholder={inert ? '—' : item.placeholder ?? ''}
        onChange={(e) => onChange?.(item.key, item.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
        inputProps={{ 'aria-label': item.label, style: { height: item.type === 'longtext' ? '100%' : undefined, textAlign: st.align, color: tone, padding: 0 }, tabIndex: inert ? -1 : 0 }}
        sx={{ flex: 1, alignItems: item.type === 'longtext' ? 'flex-start' : ALIGN[st.valign ?? 'center'], fontSize: fs, fontWeight: st.weight ?? (item.type === 'number' ? 500 : 400), fontFamily: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', lineHeight: st.leading ?? 'inherit', textShadow: 'inherit', pointerEvents: inert ? 'none' : 'auto' }} />;
  return (
    <Box sx={{ ...base, display: 'flex', flexDirection: lab === 'bottom' ? 'column-reverse' : 'column', px: bare ? 0.5 : 1.5, py: bare ? 0 : 1, borderRadius: `${st.radius ?? 12}px`, bgcolor: resolve(st.bg) ?? c.surfaceContainerHighest, ...padO }}>
      {lab !== 'hidden' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 20 }}>
          <Typography variant="caption" noWrap sx={{ flex: 1, fontWeight: 500, color: tone ?? c.onSurfaceVariant, textAlign: st.align, fontFamily: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit' }}>{item.label}</Typography>
          {item.locked && <Tooltip title={lockedForMe ? 'Somente o mestre edita este campo' : 'Campo travado para jogadores'}><Lock sx={{ fontSize: 14, color: c.onSurfaceVariant }} /></Tooltip>}
          {computed && <Tooltip title={`Calculado: ${item.formula}`}><Calculate sx={{ fontSize: 14, color: c.onSurfaceVariant }} /></Tooltip>}{help}
        </Box>
      )}
      {input}
    </Box>
  );
}

function FieldImage({ value, onPick, disabled, radius }: { value?: string; onPick: (uri: string) => void; disabled?: boolean; radius: number }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Box sx={{ flex: 1, minHeight: 0, position: 'relative', display: 'grid', placeItems: 'center' }}>
      {value ? <Box component="img" src={value} alt="" draggable={false} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: `${radius / 2}px` }} />
        : <AddPhoto sx={{ opacity: 0.5 }} />}
      {!disabled && <Button size="small" variant="contained" onClick={() => ref.current?.click()} sx={{ position: 'relative', zIndex: 1, opacity: value ? 0.85 : 1 }}>{value ? 'Trocar' : 'Adicionar imagem'}</Button>}
      <input ref={ref} type="file" accept="image/*" hidden aria-label="imagem do campo" onChange={async (e) => { const f = e.target.files?.[0]; if (f) onPick((await readImage(f, 512)).uri); }} />
    </Box>
  );
}

interface Props {
  items: SheetItem[]; sheetStyle?: SheetStyle; values?: Record<string, FieldValue>; onValue?: (k: string, v: FieldValue) => void; readOnly?: boolean;
  editable?: boolean; selectedId?: string | null; onSelect?: (id: string | null) => void; onItems?: (items: SheetItem[], final: boolean) => void;
  onHelp?: (pageId: string) => void; texts?: Record<string, string>; onText?: (id: string, t: string) => void; canEditLocked?: boolean;
  /** Passo do snap em px (0 = desligado). É só uma ferramenta de edição: a ficha não tem grade. Alt segura o snap temporariamente. */
  snap?: number; guides?: boolean;
  /** Dentro de um div: o div pai (define o layout), a escala herdada da folha e o id para selecionar o pai ao clicar no vazio. */
  nested?: boolean; parent?: Extract<SheetItem, { kind: 'group' }>; scale?: number;
}
type Group = Extract<SheetItem, { kind: 'group' }>;
const ALIGN_ITEMS = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch' } as const;
const JUSTIFY = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', around: 'space-around' } as const;

export function BentoCanvas({ items, sheetStyle, values = {}, onValue, readOnly, editable, selectedId, onSelect, onItems, onHelp, texts, onText, canEditLocked, snap = 0, guides, nested, parent, scale = 1 }: Props) {
  const { c, resolve } = useM3();
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(800);
  useLayoutEffect(() => {
    const el = ref.current; if (!el || nested) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, [nested]);
  const explicit = !nested && !!sheetStyle?.page;             // folha definida pelo autor (pôster): sempre escalada para caber
  const pageW = sheetStyle?.page?.w ?? SHEET_W;
  const k = nested ? scale : Math.max(0.1, Math.min(W / pageW, explicit ? Infinity : 1.6));
  const layout = parent ?? sheetStyle ?? {};
  const flow = isFlow(layout);
  const flowRef = useRef<HTMLDivElement>(null);
  const [flowHeight, setFlowHeight] = useState(0);
  useLayoutEffect(() => {
    const el = flowRef.current;
    if (!el) return;
    const measure = () => setFlowHeight(el.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [flow, nested]);
  const inset = (sheetStyle?.padding ?? 0) + (sheetStyle?.border ?? 0);
  const bottom = flow ? flowHeight + 2 * inset : bottomOf(items);
  const pageH = sheetStyle?.page?.h ?? Math.max(bottom + (editable ? 160 : 24), editable ? 480 : 0);

  const drag = useRef<{ id: string; mode: 'move' | 'resize' | 'rotate'; sx: number; sy: number; base: SheetItem[]; at: SheetItem; cx: number; cy: number; moved: boolean } | null>(null);
  const start = (e: React.PointerEvent, it: SheetItem, mode: 'move' | 'resize' | 'rotate') => {
    if (!editable) return;
    e.stopPropagation();
    onSelect?.(it.id);
    if (flow && mode === 'move') return;                       // em fluxo a posição vem do layout: só seleciona
    e.preventDefault();
    const el = (e.currentTarget as HTMLElement).closest('[data-item]')!.getBoundingClientRect();
    drag.current = { id: it.id, mode, sx: e.clientX, sy: e.clientY, base: items, at: it, cx: el.x + el.width / 2, cy: el.y + el.height / 2, moved: false };
  };
  const latest = useRef(items); latest.current = items;
  useEffect(() => {
    if (!editable) return;
    const move = (e: PointerEvent) => {
      const d = drag.current; if (!d) return;
      d.moved = true;
      if (d.mode === 'rotate') {
        let a = (Math.atan2(e.clientY - d.cy, e.clientX - d.cx) * 180) / Math.PI + 90;
        a = Math.round(a); if (a > 180) a -= 360; if (e.shiftKey) a = Math.round(a / 15) * 15;
        return onItems?.(setStyle(d.base, d.id, { rotate: a }), false);
      }
      const dx = (e.clientX - d.sx) / k, dy = (e.clientY - d.sy) / k, a = d.at;
      onItems?.(moveItem(d.base, d.id, d.mode === 'move' ? { x: a.x + dx, y: a.y + dy } : { w: a.w + dx, h: a.h + dy }, { snap: e.altKey ? 0 : snap }), false);
    };
    const up = () => { if (drag.current?.moved) onItems?.(latest.current, true); drag.current = null; };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [editable, onItems, k, snap]);

  // um div desenha os próprios filhos (recursivo); mudanças nos filhos sobem para a lista pai
  const renderGroup = (g: Group, itemScale: number) => (
    <BentoCanvas nested scale={k * itemScale} parent={g} items={g.children} values={values} onValue={onValue} readOnly={readOnly} editable={editable} selectedId={selectedId} onSelect={onSelect} snap={snap} guides={guides}
      onItems={(ch, final) => onItems?.(setChildren(latest.current, g.id, ch), final)} onHelp={onHelp} texts={texts} onText={onText} canEditLocked={canEditLocked} />
  );

  const ss = sheetStyle ?? {};
  const frame = {
    bgcolor: resolve(ss.background), borderRadius: `${ss.radius ?? 0}px`, p: `${ss.padding ?? 0}px`,
    border: ss.border ? `${ss.border}px solid ${resolve(ss.borderColor ?? 'm3:outline')}` : undefined,
    ...(ss.bgImage ? { backgroundImage: `url("${ss.bgImage}")`, backgroundSize: ss.bgFit === 'contain' ? 'contain' : ss.bgFit === 'fill' ? '100% 100%' : 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' } : {}),
  };

  // A folha tem tamanho fixo (largura em px) e é só escalada para caber: a leitura é igual em qualquer tela.

  const rootGrid = !nested && layout.layout === 'grid';
  const track = rootGrid ? sheetGridTrack(pageW - 2 * inset, layout) : 0;
  const cells = items.map((it) => {
    const sel = editable && selectedId === it.id;
    const st = it.style;
    const { w, h } = sheetItemSize(it);
    const inGrid = layout.layout === 'grid';
    const available = Math.max(1, track - (st?.margin?.[1] ?? 0) - (st?.margin?.[3] ?? 0));
    const itemScale = rootGrid && it.kind === 'group' ? Math.min(1, available / w) : 1;
    const place = flow
      ? { position: 'relative' as const, width: inGrid ? (it.fill ? 'auto' : rootGrid ? Math.min(w, available) : w) : w, height: h * itemScale, minWidth: 0, flex: it.fill ? '1 1 0' : '0 0 auto', margin: sidesCss(st?.margin) }
      : { position: 'absolute' as const, left: it.x, top: it.y, width: w, height: h };
    const tile = <Tile values={values} item={it} value={it.kind === 'field' ? values[it.key] : undefined} onChange={onValue} readOnly={readOnly} inert={editable && it.kind !== 'group'} editing={editable} onHelp={onHelp} text={texts?.[it.id]} onText={onText} canEditLocked={canEditLocked} renderGroup={(g) => renderGroup(g, itemScale)} />;
    return (
      <Box key={it.id} id={`i-${it.id}`} className={`td-item td-${it.kind}${it.className ? ' ' + it.className : ''}`} data-key={it.kind === 'field' || it.kind === 'table' ? it.key : undefined}
        onPointerDown={(e) => start(e, it, 'move')} data-item={it.id} style={it.css ? parseStyle(it.css) : undefined} sx={{
        ...place, zIndex: it.z ?? (sel ? 2 : 1), cursor: editable && !flow ? 'grab' : 'auto', touchAction: editable ? 'none' : 'auto',
        transform: st?.rotate ? `rotate(${st.rotate}deg)` : undefined,
        outline: sel ? `${2 / k}px solid ${c.primary}` : editable && guides ? `${1 / k}px dashed ${c.outline}` : 'none',
        outlineOffset: sel ? 2 / k : -1 / k, borderRadius: `${st?.radius ?? 12}px`,
      }}>
        {itemScale < 1 ? <Box sx={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: `scale(${itemScale})`, transformOrigin: 'top left' }}>{tile}</Box> : tile}
        {sel && <>
          {!(it.kind === 'group' && it.autoSize) && <Box role="presentation" aria-label="redimensionar" onPointerDown={(e) => start(e, it, 'resize')} sx={{ position: 'absolute', right: -8 / k, bottom: -8 / k, width: 16 / k, height: 16 / k, borderRadius: '50%', bgcolor: c.primary, border: `${2 / k}px solid ${c.surface}`, cursor: 'nwse-resize', touchAction: 'none', zIndex: 5 }} />}
          <Box role="presentation" aria-label="girar" data-handle="rotate" onPointerDown={(e) => start(e, it, 'rotate')} sx={{ position: 'absolute', left: '50%', top: -30 / k, width: 16 / k, height: 16 / k, ml: `${-8 / k}px`, borderRadius: '50%', bgcolor: c.tertiary, border: `${2 / k}px solid ${c.surface}`, cursor: 'grab', touchAction: 'none', zIndex: 5 }} />
        </>}
      </Box>
    );
  });
  // pontilhado do snap (só no editor, e só quando o snap está ligado)
  const dots = editable && snap > 1 ? { backgroundImage: `radial-gradient(circle, ${c.outlineVariant} ${Math.max(0.8, 1.2 / k)}px, transparent ${Math.max(1, 1.6 / k)}px)`, backgroundSize: `${snap}px ${snap}px` } : {};

  const flowStyle = {
    display: layout.layout === 'grid' ? 'grid' : 'flex', flexDirection: layout.layout === 'column' ? 'column' : 'row',
    flexWrap: layout.wrap ? 'wrap' : 'nowrap', gap: `${layout.gap ?? 8}px`,
    alignItems: ALIGN_ITEMS[layout.alignItems ?? 'stretch'], justifyContent: JUSTIFY[layout.justify ?? 'start'],
    ...(layout.layout === 'grid' ? { gridTemplateColumns: `repeat(${groupCols(layout)}, minmax(0, 1fr))`, alignContent: 'start' } : {}),
  } as const;
  if (nested) return <Box sx={{ ...(flow ? { ...flowStyle, minHeight: '100%', ...(layout.layout === 'column' && layout.wrap ? { height: '100%' } : {}) } : { position: 'relative', width: '100%', height: '100%' }), ...dots }}>{cells}</Box>;
  return (
    <Box ref={ref} onPointerDown={() => editable && onSelect?.(null)} sx={{ position: 'relative', width: '100%', height: pageH * k, overflow: editable ? 'clip' : 'hidden', overflowClipMargin: editable ? '16px' : undefined }}>
      <Box sx={{ ...frame, position: 'absolute', left: 0, top: 0, width: pageW, height: pageH, transform: `scale(${k})`, transformOrigin: 'top left', boxSizing: 'border-box', ...dots }}>
        {flow ? <Box ref={flowRef} sx={{ ...flowStyle, height: sheetStyle?.page?.h ? '100%' : 'auto' }}>{cells}</Box> : cells}
      </Box>
    </Box>
  );
}
