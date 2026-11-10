import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, List, ListItemButton, ListItemText, ListSubheader, Menu, MenuItem, Paper, Slider, Stack, Switch, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import AddBox from '@mui/icons-material/AddBoxOutlined';
import BorderOuter from '@mui/icons-material/BorderOuter';
import Delete from '@mui/icons-material/DeleteOutline';
import Undo from '@mui/icons-material/Undo';
import ContentCopy from '@mui/icons-material/ContentCopy';
import ChevronRight from '@mui/icons-material/ChevronRight';
import TextFields from '@mui/icons-material/TextFields';
import Numbers from '@mui/icons-material/Numbers';
import Notes from '@mui/icons-material/Notes';
import CheckBox from '@mui/icons-material/CheckBoxOutlined';
import Title from '@mui/icons-material/Title';
import Subject from '@mui/icons-material/Subject';
import Crop from '@mui/icons-material/CropSquare';
import Circle from '@mui/icons-material/CircleOutlined';
import Horizontal from '@mui/icons-material/HorizontalRule';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import Portrait from '@mui/icons-material/AccountBoxOutlined';
import AlignL from '@mui/icons-material/FormatAlignLeft';
import AlignC from '@mui/icons-material/FormatAlignCenter';
import AlignR from '@mui/icons-material/FormatAlignRight';
import ViewModule from '@mui/icons-material/ViewModuleOutlined';
import TableChart from '@mui/icons-material/TableChartOutlined';
import Code from '@mui/icons-material/Code';
import FlipToFront from '@mui/icons-material/FlipToFront';
import FlipToBack from '@mui/icons-material/FlipToBack';
import GridOn from '@mui/icons-material/GridOn';
import ArrowUp from '@mui/icons-material/ArrowUpward';
import ArrowDown from '@mui/icons-material/ArrowDownward';
import Repeat from '@mui/icons-material/Repeat';
import Calculate from '@mui/icons-material/CalculateOutlined';
import HelpOutline from '@mui/icons-material/HelpOutline';
import CloseIcon from '@mui/icons-material/Close';
import { FieldType, ItemStyle, NewItem, SavedSheet, SheetItem, SheetLayout, SheetStyle, Sides, System, TableCol, addItem, checkFormula, fieldKeys, findItem, flatItems, groupCols, htmlToTemplate, isFlow, itemTitle, moveItem, newId, normTemplate, parentOf, removeItem, reparent, setChildren, setStyle, sheetItemSize, shiftOrder, slugKey, templateToHtml, updateIn, useApp, withComputed } from '@td/core';
import { useM3 } from '../theme';
import { BentoCanvas } from './Bento';
import { ColorPicker } from './ColorPicker';
import { SheetScope } from './CustomSheet';
import { readImage } from './image';

type AddOption = { label: string; icon: React.ReactElement; make: (key: string) => NewItem };
const ADD_SECTIONS: { label: string; items: AddOption[] }[] = [
  { label: 'Campos', items: [
    { label: 'Texto', icon: <TextFields />, make: (k) => ({ kind: 'field', key: k, label: 'Texto', type: 'text' }) },
    { label: 'Número', icon: <Numbers />, make: (k) => ({ kind: 'field', key: k, label: 'Número', type: 'number' }) },
    { label: 'Calculado', icon: <Calculate />, make: (k) => ({ kind: 'field', key: k, label: 'Calculado', type: 'number', formula: '0', format: 'signed' }) },
    { label: 'Texto longo', icon: <Notes />, make: (k) => ({ kind: 'field', key: k, label: 'Anotações', type: 'longtext' }) },
    { label: 'Caixa', icon: <CheckBox />, make: (k) => ({ kind: 'field', key: k, label: 'Caixa', type: 'checkbox' }) },
    { label: 'Retrato', icon: <Portrait />, make: (k) => ({ kind: 'field', key: k, label: 'Retrato', type: 'image' }) },
    { label: 'Tabela', icon: <TableChart />, make: (k) => ({ kind: 'table', key: k, label: 'Tabela', rows: 4, columns: [{ key: 'nome', label: 'Nome', type: 'text', w: 3 }, { key: 'valor', label: 'Valor', type: 'number', w: 1 }] }) },
  ] },
  { label: 'Estrutura', items: [
    { label: 'Seção', icon: <Title />, make: () => ({ kind: 'heading', text: 'Nova seção' }) },
    { label: 'Nota', icon: <Subject />, make: () => ({ kind: 'text', text: 'Texto explicativo' }) },
    { label: 'Bloco HTML', icon: <Code />, make: () => ({ kind: 'html', html: '<div class="meu-bloco">Edite o HTML aqui</div>' }) },
  ] },
  { label: 'Formas e imagem', items: [
    { label: 'Retângulo', icon: <Crop />, make: () => ({ kind: 'shape', shape: 'rect' }) },
    { label: 'Elipse', icon: <Circle />, make: () => ({ kind: 'shape', shape: 'ellipse' }) },
    { label: 'Linha', icon: <Horizontal />, make: () => ({ kind: 'shape', shape: 'line' }) },
    { label: 'Imagem', icon: <ImageIcon />, make: () => ({ kind: 'image', uri: '', fit: 'cover' }) },
  ] },
];
const iconOf = (i: SheetItem) => ({ group: <ViewModule fontSize="small" />, table: <TableChart fontSize="small" />, html: <Code fontSize="small" />, heading: <Title fontSize="small" />, text: <Subject fontSize="small" />, shape: <Crop fontSize="small" />, image: <ImageIcon fontSize="small" />, field: i.kind === 'field' && i.formula ? <Calculate fontSize="small" /> : i.kind === 'field' && i.type === 'number' ? <Numbers fontSize="small" /> : i.kind === 'field' && i.type === 'longtext' ? <Notes fontSize="small" /> : i.kind === 'field' && i.type === 'checkbox' ? <CheckBox fontSize="small" /> : i.kind === 'field' && i.type === 'image' ? <Portrait fontSize="small" /> : <TextFields fontSize="small" /> }[i.kind]);
const PAGES: [string, number, number][] = [['Largura padrão (960, altura automática)', 960, 0], ['A4 retrato (794×1123)', 794, 1123], ['A4 paisagem (1123×794)', 1123, 794], ['Carta (816×1056)', 816, 1056], ['Pôster D&D (1000×1414)', 1000, 1414], ['Quadrada (1000×1000)', 1000, 1000]];
const FONTS: [string, string][] = [['', 'Padrão'], ['serif', 'Serifa (clássica)'], ['sans', 'Sem serifa'], ['mono', 'Monoespaçada'], ['cursive', 'Cursiva'], ['fantasy', 'Fantasia'], ['slab', 'Slab']];

/** Quatro lados (cima · direita · baixo · esquerda) em px, como margin/padding/border-width do CSS. */
function Sides4({ label, value, onChange }: { label: string; value?: Sides; onChange: (v?: Sides) => void }) {
  const v: Sides = value ?? [0, 0, 0, 0];
  const set = (i: number, n: string) => { const x = [...v] as Sides; x[i] = Math.max(0, Number(n) || 0); onChange(x.every((a) => !a) ? undefined : x); };
  return (
    <Box><Typography variant="caption" color="text.secondary">{label} (↑ → ↓ ←)</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.5, mt: 0.5 }}>
        {['cima', 'direita', 'baixo', 'esquerda'].map((a, i) => <TextField key={a} size="small" type="number" value={v[i]} onChange={(e) => set(i, e.target.value)} slotProps={{ htmlInput: { min: 0, 'aria-label': `${label} ${a}` } }} />)}
      </Box></Box>
  );
}

function Slide({ label, value, min, max, step = 1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <Box><Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="caption">{value}{unit}</Typography></Box>
      <Slider size="small" min={min} max={max} step={step} value={value} onChange={(_, v) => onChange(v as number)} aria-label={label} /></Box>
  );
}

function LayoutControls({ label, value, onChange }: { label: string; value: SheetLayout; onChange: (patch: Partial<SheetLayout>) => void }) {
  const grid = value.layout === 'grid';
  return <>
    <TextField size="small" select label={label} value={value.layout ?? 'free'} onChange={(e) => onChange({ layout: e.target.value === 'free' ? undefined : e.target.value as SheetLayout['layout'] })}>
      <MenuItem value="free">Livre (canvas)</MenuItem><MenuItem value="grid">Grade (colunas iguais)</MenuItem><MenuItem value="column">Coluna (fluxo vertical)</MenuItem><MenuItem value="row">Linha (fluxo horizontal)</MenuItem>
    </TextField>
    {isFlow(value) && <>
      {grid && <Slide label="Colunas" min={1} max={24} value={groupCols(value)} onChange={(cols) => onChange({ cols })} />}
      <Slide label="Espaço entre itens" unit="px" min={0} max={64} value={value.gap ?? 8} onChange={(gap) => onChange({ gap })} />
      {!grid && <FormControlLabel control={<Switch checked={!!value.wrap} onChange={(e) => onChange({ wrap: e.target.checked || undefined })} />} label="Quebrar linha" />}
      <TextField size="small" select label="Alinhamento" value={value.alignItems ?? 'stretch'} onChange={(e) => onChange({ alignItems: e.target.value === 'stretch' ? undefined : e.target.value as SheetLayout['alignItems'] })}>
        <MenuItem value="stretch">Esticar</MenuItem><MenuItem value="start">Início</MenuItem><MenuItem value="center">Centro</MenuItem><MenuItem value="end">Fim</MenuItem>
      </TextField>
      {!grid && <TextField size="small" select label="Distribuição" value={value.justify ?? 'start'} onChange={(e) => onChange({ justify: e.target.value === 'start' ? undefined : e.target.value as SheetLayout['justify'] })}>
        <MenuItem value="start">Início</MenuItem><MenuItem value="center">Centro</MenuItem><MenuItem value="end">Fim</MenuItem><MenuItem value="between">Espaço entre</MenuItem><MenuItem value="around">Espaço ao redor</MenuItem>
      </TextField>}
    </>}
  </>;
}

interface Snap { items: SheetItem[]; sheet: SheetStyle; css: string }

export function SheetEditor({ system, standalone, sheetId }: { system?: System; standalone?: SavedSheet; sheetId?: string }) {
  const sub = system?.sheets?.find((x) => x.id === sheetId);
  const base = (system ?? standalone)!;
  const tpl0 = normTemplate((sub ?? base).template);   // fichas antigas (grade de 12 colunas) viram px ao abrir
  const { c } = useM3();
  const pages = useApp((s) => s.pages);
  const setTemplate = useApp((s) => s.setTemplate), updateSheet = useApp((s) => s.updateSheet), updateSystemSheet = useApp((s) => s.updateSystemSheet);
  const sysPages = system ? pages.filter((p) => p.scope.kind === 'system' && p.scope.id === system.id) : [];
  const [items, setItems] = useState<SheetItem[]>(tpl0.blocks);
  const [sheet, setSheet] = useState<SheetStyle>(tpl0.style ?? {});
  const [css, setCss] = useState(tpl0.css ?? '');
  const history = useRef<Snap[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<'items' | 'item' | 'style' | 'sheet'>('items');
  const [addMenu, setAddMenu] = useState<HTMLElement | null>(null);
  const [saved, setSaved] = useState(true);
  const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
  // Snap: ferramenta de edição (a ficha não tem grade). Preferência guardada neste navegador.
  const [snapOn, setSnapOn] = useState(() => lsGet('td-snap-on') === '1'); const [snapSize, setSnapSize] = useState(() => Number(lsGet('td-snap')) || 8);
  const [guides, setGuides] = useState(() => lsGet('td-sheet-guides') !== '0');
  const snapPx = snapOn ? snapSize : 0;
  const [repeat, setRepeat] = useState<{ n: number; dir: 'down' | 'right'; gap: number } | null>(null);
  const item = sel ? findItem(items, sel) : undefined;
  const parent = item ? parentOf(items, item.id) : undefined;
  const inFlow = isFlow(parent ?? sheet);
  const autoSize = item?.kind === 'group' && !!item.autoSize;
  const defaultOverflow = autoSize ? 'visible' : 'hidden';
  const selectItem = (id: string | null) => {
    setSel(id);
    setTab((current) => id ? (current === 'style' ? 'style' : 'item') : (current === 'sheet' ? 'sheet' : 'items'));
  };
  const pick = useRef<HTMLInputElement>(null); const onPick = useRef<((uri: string) => void) | null>(null);
  const chooseImage = (max: number, cb: (uri: string) => void) => { onPick.current = cb; (pick.current as HTMLInputElement & { _max?: number })._max = max; pick.current?.click(); };

  // ----- histórico e alterações -----
  const snap = (): Snap => ({ items, sheet, css });
  const lastPush = useRef(0);
  const push = (coalesce = false) => { const now = Date.now(); if (coalesce && now - lastPush.current < 1500) return; lastPush.current = now; history.current = [...history.current.slice(-29), snap()]; };
  const commit = useCallback((next: SheetItem[]) => { push(); setItems(next); setSaved(false); }, [items, sheet, css]);   // eslint-disable-line react-hooks/exhaustive-deps
  const dragBase = useRef<Snap | null>(null);
  const onItems = useCallback((next: SheetItem[], final: boolean) => {
    if (!dragBase.current) dragBase.current = snap();
    if (final) { history.current = [...history.current.slice(-29), dragBase.current]; dragBase.current = null; setItems(next); setSaved(false); } else setItems(next);
  }, [items, sheet, css]);   // eslint-disable-line react-hooks/exhaustive-deps
  const undo = () => { const p = history.current.pop(); if (p) { setItems(p.items); setSheet(p.sheet); setCss(p.css); setSaved(false); } };
  const keyFor = (b: string) => { let k = slugKey(b), n = 1; const taken = new Set(fieldKeys({ blocks: items })); while (taken.has(k)) k = `${slugKey(b)}_${++n}`; return k; };
  const nextKey = (key: string) => { let n = 2; const taken = new Set(fieldKeys({ blocks: items })); while (taken.has(`${key}_${n}`)) n++; return `${key}_${n}`; };

  const add = (n: NewItem) => {
    setAddMenu(null);
    if (item?.kind === 'group') { const ch = addItem(item.children, n); commit(setChildren(items, item.id, ch)); setSel(ch.at(-1)!.id); }
    else { const next = addItem(items, n, { cascade: !!sheet.page }); commit(next); setSel(next.at(-1)!.id); }
    setTab('item');
  };
  const patch = (p: Record<string, unknown>) => item && commit(updateIn(items, item.id, (l) => l.map((i) => (i.id === item.id ? ({ ...i, ...p } as SheetItem) : i))));
  const style = (p: Partial<ItemStyle>) => item && commit(updateIn(items, item.id, (l) => setStyle(l, item.id, p)));
  const remove = () => { if (item) { commit(removeItem(items, item.id)); selectItem(parent?.id ?? null); } };
  const reId = (i: SheetItem): SheetItem => ({ ...i, id: newId(), ...(i.kind === 'group' ? { children: i.children.map(reId) } : {}) } as SheetItem);
  const dup = () => { if (!item) return; const copy = { ...reId(item), ...(item.kind === 'field' || item.kind === 'table' ? { key: keyFor(item.key) } : {}), x: item.x + 24, y: item.y + 24 } as SheetItem; commit(updateIn(items, item.id, (l) => [...l, copy])); setSel(copy.id); };
  // Copiar/colar: o item (com filhos) vai para uma área interna e também para a área de transferência como JSON
  const clip = useRef<SheetItem | null>(null);
  const copyItem = () => { if (!item) return; clip.current = JSON.parse(JSON.stringify(item)); try { void navigator.clipboard?.writeText(JSON.stringify({ td: 'sheet-item', item })); } catch { /* sem permissão: fica só a cópia interna */ } };
  const pasteItem = async () => {
    let src = clip.current;
    try { const t = await navigator.clipboard?.readText(); const j = t && JSON.parse(t); if (j?.td === 'sheet-item' && j.item) src = j.item as SheetItem; } catch { /* usa a cópia interna */ }
    if (!src) return;
    const taken = new Set(fieldKeys({ blocks: items }));
    const fresh = (i: SheetItem): SheetItem => {
      const o = { ...i, id: newId() } as SheetItem & { key?: string };
      if ('key' in o && o.key) { let k = o.key.replace(/_\d+$/, ''), n = 2; const b = k; while (taken.has(k) || k === o.key) k = `${b}_${n++}`; taken.add(k); o.key = k; }
      if (o.kind === 'group') o.children = o.children.map(fresh);
      return o;
    };
    const copy = fresh(src);
    const moved = { ...copy, x: copy.x + 24, y: copy.y + 24 } as SheetItem;
    if (item && item.kind === 'group') { commit(setChildren(items, item.id, [...item.children, moved])); setSel(moved.id); }
    else if (item) { commit(updateIn(items, item.id, (l) => [...l, moved])); setSel(moved.id); }
    else { commit([...items, moved]); setSel(moved.id); }
  };
  const copyRef = useRef(copyItem), pasteRef = useRef(pasteItem); copyRef.current = copyItem; pasteRef.current = pasteItem;
  const setPos = (k: 'x' | 'y' | 'w' | 'h', v: string) => item && commit(updateIn(items, item.id, (l) => moveItem(l, item.id, { [k]: Number(v) || 0 })));
  const zs = flatItems(items).map((i) => i.z ?? 0);
  const setZ = (z: number | undefined) => patch({ z });
  const sheetPatch = (p: Partial<SheetStyle>) => { push(true); setSheet((s) => { const n = { ...s, ...p }; for (const k of Object.keys(n) as (keyof SheetStyle)[]) if (n[k] === undefined) delete n[k]; return n; }); setSaved(false); };
  const st = item?.style ?? {};
  const doRepeat = () => {
    if (!item || !repeat) return; const r = repeat;
    commit(updateIn(items, item.id, (l) => {
      const out = [...l];
      for (let i = 1; i < r.n; i++) {
        const copy = reId(item) as SheetItem & { key?: string };
        if (item.kind === 'field' || item.kind === 'table') { const base0 = item.key.replace(/_\d+$/, ''); let k = `${base0}_${i + 1}`; const taken = new Set(fieldKeys({ blocks: items })); out.forEach((o) => { if ('key' in o) taken.add((o as { key: string }).key); }); while (taken.has(k)) k += 'x'; (copy as { key: string }).key = k; }
        const size = sheetItemSize(item);
        const step = r.dir === 'down' ? { y: item.y + i * (size.h + r.gap) } : { x: item.x + i * (size.w + r.gap) };
        out.push({ ...copy, ...step } as SheetItem);
      }
      return out;
    }));
    setRepeat(null);
  };

  const dupRef = useRef(dup); dupRef.current = dup;
  // Delete exclui, Ctrl+D duplica, Ctrl+Z desfaz e as setas movem o item selecionado (Shift = 10×)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement | null; if (e.defaultPrevented || (tg && /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)) || tg?.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); void pasteRef.current(); return; }
      if (!sel || !item) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') { e.preventDefault(); copyRef.current(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') { e.preventDefault(); copyRef.current(); push(); setItems((cur) => removeItem(cur, item.id)); setSel(null); setSaved(false); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); push(); setItems((cur) => removeItem(cur, item.id)); setSel(null); setSaved(false); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); dupRef.current(); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || inFlow) return;
      e.preventDefault(); const m = e.shiftKey ? 10 : 1;
      push(true); { const m2 = snapPx ? snapPx * (e.shiftKey ? 4 : 1) : m; setItems((cur) => updateIn(cur, item.id, (l) => moveItem(l, item.id, { x: item.x + d[0] * m2, y: item.y + d[1] * m2 }))); } setSaved(false);
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [sel, item?.x, item?.y, item?.id, inFlow, snapPx]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ----- código (HTML + CSS), em sincronia nos dois sentidos -----
  const [showCode, setShowCode] = useState(false); const [codeHelp, setCodeHelp] = useState(false);
  const [dockH, setDockH] = useState(() => { try { return Number(localStorage.getItem('td-code-h')) || 340; } catch { return 340; } });
  const dragDock = (e: React.PointerEvent) => {
    const y0 = e.clientY, h0 = dockH; (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const mv = (ev: PointerEvent) => setDockH(Math.round(Math.min(window.innerHeight * 0.8, Math.max(160, h0 + (y0 - ev.clientY)))));
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); try { localStorage.setItem('td-code-h', String(dockH)); } catch { /* sem armazenamento */ } };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };
  const assets = useRef<Record<string, string>>({});
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const focus = useRef(false); const timer = useRef<ReturnType<typeof setTimeout>>(undefined); const cssBase = useRef(css);
  const gen = () => templateToHtml({ blocks: items, style: sheet }, { assets: assets.current });
  useEffect(() => { if (showCode && !focus.current) { setCode(gen()); setErrors([]); } }, [items, sheet, showCode]);   // eslint-disable-line react-hooks/exhaustive-deps
  const onCode = (v: string) => {
    setCode(v); clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = htmlToTemplate(v, { assets: assets.current, css: cssBase.current });
      setErrors(r.errors); assets.current = r.assets;
      push(true); setItems(r.template.blocks); setSheet(r.template.style ?? {}); setCss(r.template.css ?? ''); setSaved(false); setSel(null);
    }, 600);
  };
  const onCss = (v: string) => { cssBase.current = v; setCss(v); setSaved(false); push(true); };

  const save = () => {
    const tpl = { blocks: items, ...(Object.keys(sheet).length ? { style: sheet } : {}), ...(css.trim() ? { css } : {}) };
    if (system && sub) updateSystemSheet(system.id, sub.id, { template: tpl }); else if (system) setTemplate(system.id, tpl); else updateSheet(base.id, { template: tpl });
    setSaved(true);
  };
  const cols: TableCol[] = item?.kind === 'table' ? item.columns : [];
  const setCol = (i: number, p: Partial<TableCol>) => patch({ columns: cols.map((c0, k) => (k === i ? { ...c0, ...p } : c0)) });
  const formulaErr = item?.kind === 'field' && item.formula ? checkFormula(item.formula) : null;
  const preview = withComputed({ blocks: items, style: sheet }, {}) as Record<string, never>;
  const withText = item && (item.kind === 'field' || item.kind === 'heading' || item.kind === 'text' || item.kind === 'table' || item.kind === 'group' || item.kind === 'html');

  return (
    <Box>
      {/* Barra de ferramentas (fixa no topo enquanto a página rola) */}
      <Box role="toolbar" aria-label="Editor de fichas" sx={{ position: 'sticky', top: -16, zIndex: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 2, py: 1, flexWrap: 'wrap', bgcolor: 'background.default' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Button variant="contained" startIcon={<Add />} aria-haspopup="menu" aria-expanded={!!addMenu} onClick={(e) => setAddMenu(e.currentTarget)}>Adicionar</Button>
          <Tooltip title={item?.kind === 'group' ? `Adicionar div em ${itemTitle(item)}` : 'Adicionar div na folha'}>
            <Button variant="outlined" startIcon={<AddBox />} aria-label="adicionar div" onClick={() => add({ kind: 'group', children: [], autoSize: true, padding: 8 })}>Div</Button>
          </Tooltip>
          <Menu anchorEl={addMenu} open={!!addMenu} onClose={() => setAddMenu(null)} transitionDuration={160} slotProps={{ list: { 'aria-label': 'Adicionar item' } }}>
            {ADD_SECTIONS.flatMap(({ label, items: options }) => [
              <ListSubheader key={label}>{label}</ListSubheader>,
              ...options.map((a) => <MenuItem key={a.label} aria-label={`adicionar ${a.label.toLowerCase()}`} onClick={() => add(a.make(keyFor(a.label)))} sx={{ gap: 1.5 }}>{a.icon}{a.label}</MenuItem>),
            ])}
          </Menu>
        </Stack>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title={guides ? 'Ocultar contornos dos itens' : 'Mostrar contornos dos itens'}><IconButton aria-label="mostrar contornos" aria-pressed={guides} onClick={() => { setGuides(!guides); lsSet('td-sheet-guides', guides ? '0' : '1'); }} sx={guides ? { bgcolor: c.primaryContainer, color: c.onPrimaryContainer } : undefined}><BorderOuter /></IconButton></Tooltip>
          <Tooltip title={snapOn ? `Alinhar à grade (${snapSize}px). Alt libera o movimento` : 'Alinhar à grade ao arrastar'}><IconButton aria-label="alinhar à grade" aria-pressed={snapOn} onClick={() => { setSnapOn(!snapOn); lsSet('td-snap-on', snapOn ? '0' : '1'); }} sx={snapOn ? { bgcolor: c.primaryContainer, color: c.onPrimaryContainer } : undefined}><GridOn /></IconButton></Tooltip>
          {snapOn && <TextField size="small" type="number" value={snapSize} onChange={(e) => { const n = Math.min(200, Math.max(2, Number(e.target.value) || 8)); setSnapSize(n); lsSet('td-snap', String(n)); }} sx={{ width: 76 }} slotProps={{ htmlInput: { min: 2, max: 200, step: 2, 'aria-label': 'passo da grade em px' } }} />}
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Tooltip title="Desfazer"><span><IconButton aria-label="desfazer" onClick={undo} disabled={!history.current.length}><Undo /></IconButton></span></Tooltip>
          <Button variant={showCode ? 'contained' : 'outlined'} color={showCode ? 'secondary' : 'primary'} startIcon={<Code />} onClick={() => setShowCode((v) => !v)} aria-pressed={showCode}>Código</Button>
          <Button variant="contained" disabled={saved} onClick={save}>Salvar ficha</Button>
        </Stack>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', lg: 'row' }, alignItems: 'flex-start' }}>
        <Paper elevation={0} sx={{ flex: 1, minWidth: 0, width: '100%', p: 2 }}>
          <SheetScope css={css}>
            <BentoCanvas editable items={items} sheetStyle={sheet} values={preview} selectedId={sel} onSelect={selectItem} onItems={onItems} snap={snapPx} guides={guides} />
          </SheetScope>
        </Paper>

        <Paper component="aside" aria-label="Painel da ficha" elevation={0} sx={{ display: 'flex', flexDirection: 'column', width: { xs: '100%', lg: 344 }, flexShrink: 0, bgcolor: c.surfaceContainerLow, position: { lg: 'sticky' }, top: { lg: 72 }, maxHeight: { lg: showCode ? 'calc(100vh - 130px - 40vh)' : 'calc(100vh - 140px)' }, overflow: 'hidden' }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" aria-label="Painel da ficha" sx={{ flexShrink: 0, borderBottom: 1, borderColor: 'divider', '& .MuiTab-root': { minWidth: 0, px: 0.5 } }}><Tab label="Itens" value="items" /><Tab label="Detalhes" value="item" /><Tab label="Estilo" value="style" /><Tab label="Folha" value="sheet" /></Tabs>
          {item && (tab === 'item' || tab === 'style') && <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignItems: 'center', borderBottom: 1, borderColor: 'divider', px: 1.5, py: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="subtitle2" noWrap>{itemTitle(item)}</Typography>
              <Button size="small" onClick={() => selectItem(parent?.id ?? null)} sx={{ p: 0, maxWidth: '100%', justifyContent: 'start' }}><Typography component="span" variant="caption" noWrap>{parent ? `Em ${itemTitle(parent)}` : 'Na folha'}</Typography></Button>
            </Box>
            <Tooltip title="Duplicar item"><IconButton size="small" aria-label="duplicar item" onClick={dup}><ContentCopy fontSize="small" /></IconButton></Tooltip>
            <Tooltip title="Excluir item"><IconButton size="small" color="error" aria-label="excluir item" onClick={remove}><Delete fontSize="small" /></IconButton></Tooltip>
          </Stack>}
          <Box key={`${tab}-${item?.id ?? ''}`} sx={{ overflowY: 'auto' }}>

          {tab === 'item' && (item ? (
            <Stack spacing={1.5} sx={{ p: 2 }}>
              {(item.kind === 'field' || item.kind === 'table' || item.kind === 'heading' || item.kind === 'text') && (
                <TextField size="small" label={item.kind === 'field' || item.kind === 'table' ? 'Rótulo' : 'Texto'} multiline={item.kind === 'text'} value={item.kind === 'field' || item.kind === 'table' ? item.label : item.text}
                  onChange={(e) => patch(item.kind === 'field' || item.kind === 'table' ? { label: e.target.value, ...(item.key === slugKey(item.label) ? { key: slugKey(e.target.value) } : {}) } : { text: e.target.value })} />
              )}
              {item.kind === 'field' && <>
                <TextField size="small" label="Chave" value={item.key} onChange={(e) => patch({ key: e.target.value })} helperText="Use a chave em fórmulas de outros campos" />
                <TextField size="small" select label="Tipo" value={item.type} onChange={(e) => patch({ type: e.target.value as FieldType })}>
                  {(['text', 'number', 'longtext', 'checkbox', 'image'] as FieldType[]).map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                </TextField>
                <TextField size="small" label="Fórmula (campo calculado)" value={item.formula ?? ''} onChange={(e) => patch({ formula: e.target.value || undefined })} error={!!formulaErr} placeholder="floor((forca - 10) / 2)"
                  helperText={formulaErr ?? 'Opcional. Chaves de outros campos, + − × ÷ % ^, floor, ceil, round, min, max, abs, if(a,b,c) e a ? b : c. Caixas valem 1/0.'} slotProps={{ htmlInput: { style: { fontFamily: 'ui-monospace, monospace' } } }} />
                {item.formula && <TextField size="small" select label="Formato do resultado" value={item.format ?? ''} onChange={(e) => patch({ format: e.target.value || undefined })}><MenuItem value="">Número</MenuItem><MenuItem value="signed">Com sinal (+3)</MenuItem><MenuItem value="int">Inteiro</MenuItem><MenuItem value="dec1">1 casa decimal</MenuItem></TextField>}
                {item.type === 'checkbox' && <TextField size="small" select label="Aparência da caixa" value={item.variant ?? 'box'} onChange={(e) => patch({ variant: e.target.value === 'box' ? undefined : e.target.value })}><MenuItem value="box">Quadrada</MenuItem><MenuItem value="circle">Redonda</MenuItem><MenuItem value="dot">Ponto</MenuItem><MenuItem value="star">Estrela</MenuItem></TextField>}
                {!item.formula && item.type !== 'checkbox' && item.type !== 'image' && <TextField size="small" label="Texto de apoio (placeholder)" value={item.placeholder ?? ''} onChange={(e) => patch({ placeholder: e.target.value || undefined })} />}
                {!item.formula && <TextField size="small" label="Valor padrão" type={item.type === 'number' ? 'number' : 'text'} value={item.default === undefined ? '' : String(item.default)} disabled={item.type === 'image'} helperText="Usado ao criar um personagem novo"
                  onChange={(e) => patch({ default: e.target.value === '' ? undefined : item.type === 'number' ? Number(e.target.value) : item.type === 'checkbox' ? e.target.value === 'true' : e.target.value })} />}
                <FormControlLabel control={<Switch checked={!item.locked} onChange={(e) => patch({ locked: e.target.checked ? undefined : true })} />} label="Jogador pode editar este campo" />
                <TextField size="small" select label="Página da wiki" value={item.wikiPageId ?? ''} onChange={(e) => patch({ wikiPageId: e.target.value || undefined })}>
                  <MenuItem value="">(nenhuma)</MenuItem>{sysPages.map((p) => <MenuItem key={p.id} value={p.id}>{p.title}</MenuItem>)}
                </TextField>
              </>}
              {item.kind === 'table' && <>
                <TextField size="small" label="Chave" value={item.key} onChange={(e) => patch({ key: e.target.value })} />
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  <TextField size="small" type="number" label="Linhas visíveis" value={item.rows ?? 3} onChange={(e) => patch({ rows: Math.max(1, Number(e.target.value) || 1) })} />
                  <FormControlLabel control={<Switch checked={item.header !== false} onChange={(e) => patch({ header: e.target.checked ? undefined : false })} />} label="Cabeçalho" />
                </Box>
                <Typography variant="subtitle2" color="text.secondary">Colunas</Typography>
                {cols.map((cl, i) => (
                  <Box key={i} sx={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 56px 28px', gap: 0.5, alignItems: 'center' }}>
                    <TextField size="small" value={cl.label} aria-label={`rótulo da coluna ${i + 1}`} onChange={(e) => setCol(i, { label: e.target.value, ...(cl.key === slugKey(cl.label) ? { key: slugKey(e.target.value) } : {}) })} />
                    <TextField size="small" select value={cl.type} aria-label={`tipo da coluna ${i + 1}`} onChange={(e) => setCol(i, { type: e.target.value as TableCol['type'] })}><MenuItem value="text">texto</MenuItem><MenuItem value="number">número</MenuItem><MenuItem value="checkbox">caixa</MenuItem></TextField>
                    <TextField size="small" type="number" value={cl.w ?? 1} aria-label={`largura da coluna ${i + 1}`} onChange={(e) => setCol(i, { w: Math.max(1, Number(e.target.value) || 1) })} />
                    <IconButton size="small" aria-label={`remover coluna ${i + 1}`} disabled={cols.length < 2} onClick={() => patch({ columns: cols.filter((_, k) => k !== i) })}><Delete fontSize="small" /></IconButton>
                  </Box>
                ))}
                <Button size="small" onClick={() => patch({ columns: [...cols, { key: `col${cols.length + 1}`, label: `Coluna ${cols.length + 1}`, type: 'text', w: 1 }] })}>+ coluna</Button>
              </>}
              {item.kind === 'html' && <>
                <TextField size="small" multiline minRows={6} maxRows={14} label="HTML do bloco" value={item.html} onChange={(e) => patch({ html: e.target.value })} slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: 'ui-monospace, monospace', fontSize: 12 } } }}
                  helperText={'Sem scripts. Campos: <field key="x" label="X"></field>, <input data-field="x">, <value key="x"></value>. O CSS fica na aba Código.'} />
              </>}
              {item.kind === 'group' && <>
                <TextField size="small" label="Título (opcional)" value={item.title ?? ''} onChange={(e) => patch({ title: e.target.value })} />
                <LayoutControls label="Layout dos filhos" value={item} onChange={patch} />
                <FormControlLabel control={<Switch checked={autoSize} onChange={(e) => patch(e.target.checked ? { autoSize: true } : { autoSize: undefined, ...sheetItemSize(item) })} />} label="Ajustar tamanho ao conteúdo" />
                <Slide label="Margem interna (padding)" unit="px" min={0} max={64} value={item.padding ?? 0} onChange={(v) => patch({ padding: v || undefined })} />
                <Typography variant="caption" color="text.secondary">Com o div selecionado, o que você adiciona na barra entra nele. Divs podem conter divs.</Typography>
              </>}
              {item.kind === 'shape' && <TextField size="small" select label="Forma" value={item.shape} onChange={(e) => patch({ shape: e.target.value })}><MenuItem value="rect">Retângulo</MenuItem><MenuItem value="ellipse">Elipse</MenuItem><MenuItem value="line">Linha</MenuItem></TextField>}
              {item.kind === 'image' && <>
                <Button variant="outlined" onClick={() => chooseImage(1600, (u) => patch({ uri: u }))}>{item.uri ? 'Trocar imagem' : 'Escolher imagem'}</Button>
                <TextField size="small" select label="Ajuste" value={item.fit ?? 'cover'} onChange={(e) => patch({ fit: e.target.value })}><MenuItem value="cover">Preencher</MenuItem><MenuItem value="contain">Conter</MenuItem></TextField>
              </>}
              {(item.kind === 'heading' || item.kind === 'text') && <FormControlLabel control={<Switch checked={!!item.editable} onChange={(e) => patch({ editable: e.target.checked || undefined })} />} label="Texto editável em cada ficha" />}
              {(() => {
                const siblings = parent?.children ?? items, idx = siblings.findIndex((x) => x.id === item.id);
                const targets = flatItems(items).filter((g) => g.kind === 'group' && g.id !== item.id && !(item.kind === 'group' && findItem(item.children, g.id)));
                const size = sheetItemSize(item);
                return <>
                  <Typography variant="subtitle2" color="text.secondary">{inFlow ? 'Tamanho (px)' : 'Posição e tamanho (px)'}</Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: inFlow ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))', gap: 1 }}>
                    {!inFlow && (['x', 'y'] as const).map((k) => <TextField key={k} size="small" type="number" label={k.toUpperCase()} value={item[k]} onChange={(e) => setPos(k, e.target.value)} />)}
                    {(['w', 'h'] as const).map((k) => <TextField key={k} size="small" type="number" label={k === 'w' ? 'Largura' : 'Altura'} value={size[k]} disabled={autoSize} onChange={(e) => setPos(k, e.target.value)} />)}
                  </Box>
                  {inFlow && <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <FormControlLabel control={<Switch checked={!!item.fill} onChange={(e) => patch({ fill: e.target.checked || undefined })} />} label="Ocupar o espaço livre" sx={{ flex: 1 }} />
                    <Tooltip title="Mover para antes"><span><IconButton aria-label="mover para antes" disabled={idx <= 0} onClick={() => commit(shiftOrder(items, item.id, -1))}><ArrowUp /></IconButton></span></Tooltip>
                    <Tooltip title="Mover para depois"><span><IconButton aria-label="mover para depois" disabled={idx >= siblings.length - 1} onClick={() => commit(shiftOrder(items, item.id, 1))}><ArrowDown /></IconButton></span></Tooltip>
                  </Stack>}
                  <TextField size="small" select label="Dentro de" value={parent?.id ?? ''} onChange={(e) => commit(reparent(items, item.id, e.target.value || undefined))}>
                    <MenuItem value="">Folha</MenuItem>{targets.map((g) => <MenuItem key={g.id} value={g.id}>{itemTitle(g)}</MenuItem>)}
                  </TextField>
                </>;
              })()}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <TextField size="small" type="number" label="Camada (z)" value={item.z ?? 0} onChange={(e) => setZ(Number(e.target.value) || undefined)} helperText="Maior = à frente" />
                <TextField size="small" label="Classe CSS" value={item.className ?? ''} onChange={(e) => patch({ className: e.target.value || undefined })} helperText={`ou #i-${item.id}`} />
              </Box>
              <TextField size="small" multiline minRows={2} label="CSS do item (declarações)" value={item.css ?? ''} onChange={(e) => patch({ css: e.target.value || undefined })} placeholder="mix-blend-mode: multiply; filter: drop-shadow(0 2px 4px #000)" slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: 'ui-monospace, monospace', fontSize: 12 } } }} />
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                <Tooltip title="Trazer para a frente"><IconButton aria-label="trazer para a frente" onClick={() => setZ(Math.max(0, ...zs) + 1)}><FlipToFront /></IconButton></Tooltip>
                <Tooltip title="Enviar para trás"><IconButton aria-label="enviar para trás" onClick={() => setZ(Math.min(0, ...zs) - 1)}><FlipToBack /></IconButton></Tooltip>
                <Button size="small" startIcon={<Repeat />} onClick={() => setRepeat({ n: 5, dir: 'down', gap: 4 })}>Repetir…</Button>
              </Stack>
            </Stack>
          ) : <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>Selecione um item na folha ou na aba Itens.</Typography>)}

          {tab === 'items' && (
            <List dense>
              {items.length === 0 && <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>Adicione itens na barra acima.</Typography>}
              {(function tree(list: SheetItem[], depth: number): React.ReactNode { return list.map((i) => (
                <Box key={i.id}>
                  <ListItemButton selected={sel === i.id} onClick={() => selectItem(i.id)} sx={{ pl: 2 + Math.min(depth, 6) * 2 }}>
                    <Box sx={{ mr: 1.5, display: 'flex', color: c.onSurfaceVariant }}>{iconOf(i)}</Box>
                    <ListItemText primary={itemTitle(i)} secondary={i.kind === 'group' && i.autoSize ? 'Tamanho automático' : `${i.w} × ${i.h} px`} slotProps={{ primary: { noWrap: true } }} /><ChevronRight fontSize="small" />
                  </ListItemButton>
                  {i.kind === 'group' && tree(i.children, depth + 1)}
                </Box>
              )); })(items, 0)}
            </List>
          )}

          {tab === 'style' && (item ? (
            <Stack spacing={2} sx={{ p: 2 }}>
              <Slide label="Rotação" unit="°" min={-180} max={180} value={st.rotate ?? 0} onChange={(v) => style({ rotate: v || undefined })} />
              <Slide label="Raio dos cantos" unit="px" min={0} max={200} value={st.radius ?? (item.kind === 'field' || item.kind === 'image' || item.kind === 'table' ? 12 : 0)} onChange={(v) => style({ radius: v })} />
              <Slide label="Opacidade" unit="%" min={0} max={100} value={Math.round((st.opacity ?? 1) * 100)} onChange={(v) => style({ opacity: v >= 100 ? undefined : v / 100 })} />
              <Box><Typography variant="caption" color="text.secondary">Sombra</Typography>
                <ToggleButtonGroup exclusive size="small" fullWidth value={st.shadow ?? 0} onChange={(_, v) => v !== null && style({ shadow: v || undefined })} sx={{ mt: 0.5 }}>{[0, 1, 2, 3].map((n) => <ToggleButton key={n} value={n}>{n || 'Sem'}</ToggleButton>)}</ToggleButtonGroup></Box>
              <ColorPicker label="Fundo" value={st.bg} onChange={(v) => style({ bg: v })} />
              <Box>
                <Typography variant="caption" color="text.secondary">Imagem de fundo (moldura, textura, ornamento)</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                  <Button size="small" variant="outlined" onClick={() => chooseImage(1600, (u) => style({ bgImage: u }))}>{st.bgImage ? 'Trocar' : 'Escolher'}</Button>
                  {st.bgImage && <Button size="small" color="error" onClick={() => style({ bgImage: undefined, bgFit: undefined })}>Remover</Button>}
                  {st.bgImage && <TextField size="small" select value={st.bgFit ?? 'cover'} onChange={(e) => style({ bgFit: e.target.value as ItemStyle['bgFit'] })} aria-label="ajuste da imagem de fundo"><MenuItem value="cover">Preencher</MenuItem><MenuItem value="contain">Conter</MenuItem><MenuItem value="fill">Esticar</MenuItem></TextField>}
                </Stack>
              </Box>
              <Slide label="Espessura da borda" unit="px" min={0} max={20} value={st.border ?? 0} onChange={(v) => style({ border: v || undefined })} />
              {(st.border ?? 0) > 0 && <>
                <TextField size="small" select label="Estilo da borda" value={st.borderStyle ?? 'solid'} onChange={(e) => style({ borderStyle: e.target.value as ItemStyle['borderStyle'] })}><MenuItem value="solid">Sólida</MenuItem><MenuItem value="dashed">Tracejada</MenuItem><MenuItem value="dotted">Pontilhada</MenuItem></TextField>
                <ColorPicker label="Cor da borda" value={st.borderColor} onChange={(v) => style({ borderColor: v })} />
              </>}
              {withText && <>
                <Typography variant="subtitle2" color="text.secondary">Texto</Typography>
                <TextField size="small" select label="Fonte" value={st.font ?? ''} onChange={(e) => style({ font: e.target.value || undefined })}>{FONTS.map(([v, l]) => <MenuItem key={v} value={v} sx={v ? { fontFamily: v === 'mono' ? 'monospace' : v === 'serif' ? 'Georgia, serif' : v === 'cursive' ? 'cursive' : v === 'fantasy' ? 'fantasy' : undefined } : undefined}>{l}</MenuItem>)}</TextField>
                <ColorPicker label="Cor do texto" value={st.color} onChange={(v) => style({ color: v })} />
                <Slide label="Tamanho da fonte" unit="px" min={8} max={96} value={st.fontSize ?? 15} onChange={(v) => style({ fontSize: v })} />
                <Slide label="Peso" min={100} max={900} step={100} value={st.weight ?? 400} onChange={(v) => style({ weight: v === 400 ? undefined : v })} />
                <Slide label="Espaçamento entre letras" unit="px" min={-2} max={12} step={0.5} value={st.spacing ?? 0} onChange={(v) => style({ spacing: v || undefined })} />
                <Slide label="Entrelinha" min={0.8} max={2.5} step={0.1} value={st.leading ?? 1.4} onChange={(v) => style({ leading: v })} />
                <FormControlLabel control={<Switch checked={!!st.upper} onChange={(e) => style({ upper: e.target.checked || undefined })} />} label="CAIXA ALTA" />
                <Stack direction="row"><FormControlLabel control={<Switch checked={!!st.italic} onChange={(e) => style({ italic: e.target.checked || undefined })} />} label="Itálico" /><FormControlLabel control={<Switch checked={!!st.underline} onChange={(e) => style({ underline: e.target.checked || undefined })} />} label="Sublinhado" /></Stack>
                <Box><Typography variant="caption" color="text.secondary">Alinhamento horizontal</Typography>
                  <ToggleButtonGroup exclusive size="small" fullWidth value={st.align ?? 'left'} onChange={(_, v) => v && style({ align: v })} sx={{ mt: 0.5 }}><ToggleButton value="left"><AlignL /></ToggleButton><ToggleButton value="center"><AlignC /></ToggleButton><ToggleButton value="right"><AlignR /></ToggleButton></ToggleButtonGroup></Box>
                <Box><Typography variant="caption" color="text.secondary">Alinhamento vertical</Typography>
                  <ToggleButtonGroup exclusive size="small" fullWidth value={st.valign ?? ''} onChange={(_, v) => style({ valign: (v || undefined) as ItemStyle['valign'] })} sx={{ mt: 0.5 }}><ToggleButton value="top">Topo</ToggleButton><ToggleButton value="center">Meio</ToggleButton><ToggleButton value="bottom">Base</ToggleButton></ToggleButtonGroup></Box>
                <Box><Typography variant="caption" color="text.secondary">Sombra do texto</Typography>
                  <ToggleButtonGroup exclusive size="small" fullWidth value={st.textShadow ?? 0} onChange={(_, v) => v !== null && style({ textShadow: (v || undefined) as ItemStyle['textShadow'] })} sx={{ mt: 0.5 }}>{[0, 1, 2, 3].map((n) => <ToggleButton key={n} value={n}>{n || 'Sem'}</ToggleButton>)}</ToggleButtonGroup></Box>
                {(item.kind === 'field' || item.kind === 'table') && <TextField size="small" select label="Posição do rótulo" value={st.labelPos ?? 'top'} onChange={(e) => style({ labelPos: e.target.value === 'top' ? undefined : (e.target.value as ItemStyle['labelPos']) })}><MenuItem value="top">Em cima</MenuItem><MenuItem value="bottom">Embaixo</MenuItem><MenuItem value="hidden">Oculto</MenuItem></TextField>}
              </>}
              <Typography variant="subtitle2" color="text.secondary">Caixa (CSS)</Typography>
              <Sides4 label="Padding" value={st.pad} onChange={(v) => style({ pad: v })} />
              <Sides4 label="Margem" value={st.margin} onChange={(v) => style({ margin: v })} />
              {!inFlow && st.margin?.some(Boolean) && <Typography variant="caption" color="warning.main">A margem se aplica em linha, coluna ou grade.</Typography>}
              <Sides4 label="Espessura da borda por lado" value={st.borderW} onChange={(v) => style({ borderW: v })} />
              <TextField size="small" select label="Overflow (conteúdo que passa da caixa)" value={st.overflow ?? defaultOverflow} onChange={(e) => style({ overflow: e.target.value === defaultOverflow ? undefined : (e.target.value as ItemStyle['overflow']) })}><MenuItem value="hidden">Cortar</MenuItem><MenuItem value="auto">Rolar</MenuItem><MenuItem value="visible">Visível</MenuItem></TextField>
              <Typography variant="subtitle2" color="text.secondary">Degradê de fundo</Typography>
              {st.gradient ? <>
                <ColorPicker label="Cor inicial" value={st.gradient.from} onChange={(v) => v && style({ gradient: { ...st.gradient!, from: v } })} />
                <ColorPicker label="Cor final" value={st.gradient.to} onChange={(v) => v && style({ gradient: { ...st.gradient!, to: v } })} />
                <Slide label="Ângulo" unit="°" min={0} max={360} value={st.gradient.angle} onChange={(v) => style({ gradient: { ...st.gradient!, angle: v } })} />
                <Button size="small" color="error" onClick={() => style({ gradient: undefined })}>Remover degradê</Button>
              </> : <Button size="small" variant="outlined" onClick={() => style({ gradient: { from: 'm3:primaryContainer', to: 'm3:tertiaryContainer', angle: 135 } })}>Adicionar degradê</Button>}
              <Button onClick={() => commit(updateIn(items, item.id, (l) => l.map((i) => { if (i.id !== item.id) return i; const { style: _s, ...rest } = i as SheetItem & { style?: ItemStyle }; return rest as SheetItem; })))}>Restaurar estilo padrão</Button>
            </Stack>
          ) : <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>Selecione um item para editar rotação, cantos, fundo, borda e texto.</Typography>)}

          {tab === 'sheet' && (
            <Stack spacing={2} sx={{ p: 2 }}>
              <LayoutControls label="Layout da folha" value={sheet} onChange={sheetPatch} />
              <Typography variant="subtitle2" color="text.secondary">Tamanho da folha</Typography>
              <TextField size="small" select label="Modelo" value={PAGES.find(([, w, h]) => w === (sheet.page?.w ?? 960) && h === (sheet.page?.h ?? 0))?.[0] ?? 'custom'} onChange={(e) => { const q = PAGES.find(([l]) => l === e.target.value); if (q) sheetPatch({ page: q[1] === 960 && !q[2] ? undefined : { w: q[1], ...(q[2] ? { h: q[2] } : {}) } }); }}>
                {PAGES.map(([l]) => <MenuItem key={l} value={l}>{l}</MenuItem>)}<MenuItem value="custom" disabled>Personalizado</MenuItem></TextField>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <TextField size="small" type="number" label="Largura (px)" value={sheet.page?.w ?? 960} onChange={(e) => sheetPatch({ page: { w: Math.max(200, Number(e.target.value) || 200), ...(sheet.page?.h ? { h: sheet.page.h } : {}) } })} />
                <TextField size="small" type="number" label="Altura (px)" value={sheet.page?.h ?? ''} placeholder="auto" onChange={(e) => sheetPatch({ page: { w: sheet.page?.w ?? 960, ...(Number(e.target.value) >= 200 ? { h: Number(e.target.value) } : {}) } })} />
              </Box>
              <Typography variant="caption" color="text.secondary">{sheet.page ? 'Folha de tamanho definido: aparece inteira, em qualquer tela (como um pôster).' : 'Largura padrão 960 px com altura automática. A folha tem tamanho fixo e é só reduzida/ampliada para caber na tela.'}</Typography>
              <ColorPicker label="Fundo da folha" value={sheet.background} onChange={(v) => sheetPatch({ background: v })} />
              <Box>
                <Typography variant="caption" color="text.secondary">Imagem de fundo da folha (pergaminho, textura, arte)</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                  <Button size="small" variant="outlined" onClick={() => chooseImage(2000, (u) => sheetPatch({ bgImage: u }))}>{sheet.bgImage ? 'Trocar' : 'Escolher'}</Button>
                  {sheet.bgImage && <Button size="small" color="error" onClick={() => sheetPatch({ bgImage: undefined, bgFit: undefined })}>Remover</Button>}
                  {sheet.bgImage && <TextField size="small" select value={sheet.bgFit ?? 'cover'} onChange={(e) => sheetPatch({ bgFit: e.target.value as SheetStyle['bgFit'] })} aria-label="ajuste da imagem da folha"><MenuItem value="cover">Preencher</MenuItem><MenuItem value="contain">Conter</MenuItem><MenuItem value="fill">Esticar</MenuItem></TextField>}
                </Stack>
              </Box>
              <Slide label="Raio dos cantos" unit="px" min={0} max={40} value={sheet.radius ?? 0} onChange={(v) => sheetPatch({ radius: v || undefined })} />
              <Slide label="Margem interna" unit="px" min={0} max={48} value={sheet.padding ?? 0} onChange={(v) => sheetPatch({ padding: v || undefined })} />
              <Slide label="Borda" unit="px" min={0} max={10} value={sheet.border ?? 0} onChange={(v) => sheetPatch({ border: v || undefined })} />
              {(sheet.border ?? 0) > 0 && <ColorPicker label="Cor da borda" value={sheet.borderColor} onChange={(v) => sheetPatch({ borderColor: v })} />}
            </Stack>
          )}
          </Box>
        </Paper>
      </Box>

      {showCode && (
        <Paper elevation={8} role="region" aria-label="código da ficha" sx={{ position: 'sticky', bottom: -24, zIndex: 30, mt: 2, mx: -3, height: dockH, display: 'flex', flexDirection: 'column', bgcolor: c.surfaceContainerHigh, borderRadius: '16px 16px 0 0', overflow: 'hidden', '&.MuiPaper-elevation8': { border: 'none' } }}>
          <Box onPointerDown={dragDock} role="separator" aria-label="redimensionar painel de código" sx={{ height: 14, cursor: 'ns-resize', display: 'grid', placeItems: 'center', flexShrink: 0, touchAction: 'none' }}><Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: c.outline, opacity: 0.6 }} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2 }}>
            <Typography variant="subtitle2" sx={{ flex: 1 }}>Código · HTML e CSS <Typography component="span" variant="caption" color="text.secondary">— sincronizado com o visual nos dois sentidos</Typography></Typography>
            <Tooltip title="Como funciona"><IconButton size="small" aria-label="ajuda do código" onClick={() => setCodeHelp((v) => !v)}><HelpOutline fontSize="small" /></IconButton></Tooltip>
            <IconButton size="small" aria-label="fechar código" onClick={() => setShowCode(false)}><CloseIcon fontSize="small" /></IconButton>
          </Box>
          {codeHelp && <Typography variant="caption" color="text.secondary" component="div" sx={{ px: 2, py: 0.5, lineHeight: 1.5 }}>
            O HTML é a própria ficha: o que você muda no visual aparece aqui e o que digita aqui aparece no visual, com todos os atributos (posição, camada, estilo, classe, css, fórmula…). Qualquer outro HTML vira um <b>Bloco HTML</b>; <code>{'<style>'}</code> é somado ao CSS; imagens aparecem como <code>@img1</code>. O CSS vale só para esta ficha e mira <code>.td-item</code>, <code>.td-field</code>, <code>.td-shape</code>, <code>.td-table</code>, sua classe ou <code>#i-id</code>.
          </Typography>}
          <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gap: 1.5, p: 2, pt: 1, gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' }, '& .MuiInputBase-root': { height: '100%', alignItems: 'flex-start', overflow: 'auto' } }}>
            <TextField multiline fullWidth label="HTML" value={code} onChange={(e) => onCode(e.target.value)} onFocus={() => { focus.current = true; }} onBlur={() => { focus.current = false; cssBase.current = css; setCode(gen()); }}
              slotProps={{ htmlInput: { spellCheck: false, 'aria-label': 'html da ficha', style: { fontFamily: 'ui-monospace, monospace', fontSize: 12.5, lineHeight: 1.5, whiteSpace: 'pre', tabSize: 2, height: '100%', overflow: 'auto' } } }} />
            <TextField multiline fullWidth label="CSS" value={css} onChange={(e) => onCss(e.target.value)} placeholder={'.td-field { border-radius: 4px; }\n#i-abc123 { transform: rotate(3deg); }'}
              slotProps={{ htmlInput: { spellCheck: false, 'aria-label': 'css da ficha', style: { fontFamily: 'ui-monospace, monospace', fontSize: 12.5, lineHeight: 1.5, whiteSpace: 'pre', tabSize: 2, height: '100%', overflow: 'auto' } } }} />
          </Box>
          {errors.length > 0 && <Box sx={{ px: 2, pb: 1 }}>{errors.slice(0, 3).map((e, i) => <Alert key={i} severity="warning" sx={{ py: 0 }}>{e}</Alert>)}</Box>}
        </Paper>
      )}

      <Dialog open={!!repeat} onClose={() => setRepeat(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Repetir “{item ? itemTitle(item) : ''}”</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <TextField type="number" label="Total de cópias (com o original)" value={repeat?.n ?? 5} onChange={(e) => setRepeat((r) => r && { ...r, n: Math.min(60, Math.max(2, Number(e.target.value) || 2)) })} />
          <ToggleButtonGroup exclusive size="small" value={repeat?.dir} onChange={(_, v) => v && setRepeat((r) => r && { ...r, dir: v })}><ToggleButton value="down">Para baixo</ToggleButton><ToggleButton value="right">Para a direita</ToggleButton></ToggleButtonGroup>
          <TextField type="number" label={`Espaço entre cópias (px)`} value={repeat?.gap ?? 0} onChange={(e) => setRepeat((r) => r && { ...r, gap: Math.max(0, Number(e.target.value) || 0) })} />
          <Typography variant="caption" color="text.secondary">Campos ganham chaves novas (nome_2, nome_3…). Fórmulas copiadas não mudam: ajuste as chaves nelas se precisar.</Typography>
        </DialogContent>
        <DialogActions><Button onClick={() => setRepeat(null)}>Cancelar</Button><Button variant="contained" onClick={doRepeat}>Repetir</Button></DialogActions>
      </Dialog>
      <input ref={pick} type="file" accept="image/*" hidden aria-label="escolher imagem" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const max = (pick.current as HTMLInputElement & { _max?: number })._max ?? 1024; onPick.current?.((await readImage(f, max)).uri); } if (pick.current) pick.current.value = ''; }} />
    </Box>
  );
}
