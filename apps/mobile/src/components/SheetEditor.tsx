import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Appbar, Button, Dialog, FAB, Icon, IconButton, Menu, Portal, Surface, Switch, Text, TextInput } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { FieldType, ItemStyle, NewItem, SavedSheet, SheetItem, SheetLayout, SheetStyle, Sides, System, TableCol, addItem, checkFormula, findItem, flatItems, groupCols, htmlToTemplate, isFlow, itemTitle, moveItem, normTemplate, parentOf, removeItem, reparent, setChildren, setStyle, sheetItemSize, shiftOrder, slugKey, templateToHtml, updateIn, useApp, withComputed } from '@td/core';
import { BottomSheet, Choice, Select, Stepper, Tabs } from './ui';
import { BentoCanvas } from './Bento';
import { ColorSwatches } from './ColorSwatches';
import { useM3 } from '../theme';

/* ---------- catálogo do botão "Adicionar" ---------- */
const ADD: { section: string; label: string; icon: string; make: (k: string) => NewItem }[] = [
  { section: 'Campos', label: 'Texto', icon: 'form-textbox', make: (k) => ({ kind: 'field', key: k, label: 'Texto', type: 'text' }) },
  { section: 'Campos', label: 'Número', icon: 'numeric', make: (k) => ({ kind: 'field', key: k, label: 'Número', type: 'number' }) },
  { section: 'Campos', label: 'Calculado', icon: 'calculator-variant-outline', make: (k) => ({ kind: 'field', key: k, label: 'Calculado', type: 'number', formula: '0', format: 'signed' }) },
  { section: 'Campos', label: 'Texto longo', icon: 'text-long', make: (k) => ({ kind: 'field', key: k, label: 'Anotações', type: 'longtext' }) },
  { section: 'Campos', label: 'Caixa', icon: 'checkbox-marked-outline', make: (k) => ({ kind: 'field', key: k, label: 'Caixa', type: 'checkbox' }) },
  { section: 'Campos', label: 'Retrato', icon: 'account-box-outline', make: (k) => ({ kind: 'field', key: k, label: 'Retrato', type: 'image' }) },
  { section: 'Campos', label: 'Tabela', icon: 'table', make: (k) => ({ kind: 'table', key: k, label: 'Tabela', rows: 4, columns: [{ key: 'nome', label: 'Nome', type: 'text', w: 3 }, { key: 'valor', label: 'Valor', type: 'number', w: 1 }] }) },
  { section: 'Estrutura', label: 'Seção', icon: 'format-title', make: () => ({ kind: 'heading', text: 'Nova seção' }) },
  { section: 'Estrutura', label: 'Nota', icon: 'text', make: () => ({ kind: 'text', text: 'Texto explicativo' }) },
  { section: 'Estrutura', label: 'Div', icon: 'view-grid-plus-outline', make: () => ({ kind: 'group', children: [], autoSize: true, padding: 8 }) },
  { section: 'Formas', label: 'Retângulo', icon: 'rectangle-outline', make: () => ({ kind: 'shape', shape: 'rect' }) },
  { section: 'Formas', label: 'Elipse', icon: 'circle-outline', make: () => ({ kind: 'shape', shape: 'ellipse' }) },
  { section: 'Formas', label: 'Linha', icon: 'minus', make: () => ({ kind: 'shape', shape: 'line' }) },
  { section: 'Formas', label: 'Imagem', icon: 'image-outline', make: () => ({ kind: 'image', uri: '', fit: 'cover' }) },
];
const ICON_OF: Record<string, string> = { field: 'form-textbox', table: 'table', heading: 'format-title', text: 'text', group: 'view-grid-plus-outline', shape: 'rectangle-outline', image: 'image-outline', html: 'code-tags' };
const PAGES: { value: string; label: string; w: number; h: number }[] = [
  { value: 'auto', label: 'Padrão', w: 960, h: 0 }, { value: 'a4', label: 'A4', w: 794, h: 1123 }, { value: 'a4l', label: 'A4 paisagem', w: 1123, h: 794 },
  { value: 'letter', label: 'Carta', w: 816, h: 1056 }, { value: 'poster', label: 'Pôster D&D', w: 1000, h: 1414 }, { value: 'square', label: 'Quadrada', w: 1000, h: 1000 },
];
const TYPES: { value: FieldType; label: string }[] = [{ value: 'text', label: 'Texto' }, { value: 'number', label: 'Número' }, { value: 'longtext', label: 'Longo' }, { value: 'checkbox', label: 'Caixa' }, { value: 'image', label: 'Imagem' }];

/* ---------- peças de formulário ---------- */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const { c } = useM3();
  return <View style={{ borderRadius: 20, padding: 14, gap: 12, backgroundColor: c.surfaceContainer }}><Text variant="labelLarge" style={{ color: c.primary }}>{title}</Text>{children}</View>;
}
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{children}</View>;
function SwitchRow({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><Text variant="bodyLarge">{label}</Text>{!!hint && <Text variant="bodySmall" style={{ opacity: 0.7 }}>{hint}</Text>}</View><Switch value={value} onValueChange={onChange} /></View>;
}
function Sides4({ label, value, onChange }: { label: string; value?: Sides; onChange: (v?: Sides) => void }) {
  const v: Sides = value ?? [0, 0, 0, 0];
  const set = (i: number, n: number) => { const x = [...v] as Sides; x[i] = Math.max(0, n); onChange(x.every((a) => !a) ? undefined : x); };
  return <View style={{ gap: 8 }}><Text variant="labelMedium" style={{ opacity: 0.75 }}>{label}</Text><Row>{(['Cima', 'Direita', 'Baixo', 'Esquerda'] as const).map((n, i) => <Stepper key={n} label={n} value={v[i]} step={2} min={0} max={200} onChange={(x) => set(i, x)} />)}</Row></View>;
}
const input = { mode: 'outlined' as const, dense: true };
const LAYOUTS = [
  { value: 'free', label: 'Livre', icon: 'cursor-move' }, { value: 'grid', label: 'Grade', icon: 'view-grid-outline' },
  { value: 'column', label: 'Coluna', icon: 'arrow-down' }, { value: 'row', label: 'Linha', icon: 'arrow-right' },
];

function LayoutControls({ value, onChange }: { value: SheetLayout; onChange: (patch: Partial<SheetLayout>) => void }) {
  const grid = value.layout === 'grid';
  return <>
    <Choice value={value.layout ?? 'free'} onChange={(v) => onChange({ layout: v === 'free' ? undefined : v as SheetLayout['layout'] })} options={LAYOUTS} />
    {isFlow(value) && <>
      <Row>
        {grid && <Stepper label="Colunas" value={groupCols(value)} min={1} max={24} onChange={(cols) => onChange({ cols })} />}
        <Stepper label="Espaço entre itens" unit="px" value={value.gap ?? 8} min={0} max={64} step={2} onChange={(gap) => onChange({ gap })} />
      </Row>
      {!grid && <SwitchRow label="Quebrar linha" value={!!value.wrap} onChange={(wrap) => onChange({ wrap: wrap || undefined })} />}
      <Select label="Alinhamento" value={value.alignItems ?? 'stretch'} options={[{ value: 'stretch', label: 'Esticar' }, { value: 'start', label: 'Início' }, { value: 'center', label: 'Centro' }, { value: 'end', label: 'Fim' }]} onChange={(v) => onChange({ alignItems: v === 'stretch' ? undefined : v as SheetLayout['alignItems'] })} />
      {!grid && <Select label="Distribuição" value={value.justify ?? 'start'} options={[{ value: 'start', label: 'Início' }, { value: 'center', label: 'Centro' }, { value: 'end', label: 'Fim' }, { value: 'between', label: 'Espaço entre' }, { value: 'around', label: 'Espaço ao redor' }]} onChange={(v) => onChange({ justify: v === 'start' ? undefined : v as SheetLayout['justify'] })} />}
    </>}
  </>;
}

type Snapshot = { items: SheetItem[]; sheet: SheetStyle };

export function SheetEditor({ system, standalone, sheetId }: { system?: System; standalone?: SavedSheet; sheetId?: string }) {
  const sub = system?.sheets?.find((x) => x.id === sheetId);
  const doc = (system ?? standalone)!;
  const tpl0 = normTemplate((sub ?? doc).template);
  const { c } = useM3(); const router = useRouter(); const { height: winH } = useWindowDimensions();
  const pages = useApp((s) => s.pages), setTemplate = useApp((s) => s.setTemplate), updateSheet = useApp((s) => s.updateSheet), updateSystemSheet = useApp((s) => s.updateSystemSheet);
  const sysPages = system ? pages.filter((p) => p.scope.kind === 'system' && p.scope.id === system.id) : [];
  const [items, setItems] = useState<SheetItem[]>(tpl0.blocks);
  const [sheet, setSheet] = useState<SheetStyle>(tpl0.style ?? {});
  const history = useRef<Snapshot[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [panel, setPanel] = useState<null | 'content' | 'pos' | 'style'>(null);
  const [dlg, setDlg] = useState<null | 'add' | 'sheet' | 'code' | 'items' | 'leave'>(null);
  const [menu, setMenu] = useState(false);
  const [saved, setSaved] = useState(true);
  const [snapOn, setSnapOn] = useState(false); const snapPx = snapOn ? 8 : 0;
  const [guides, setGuides] = useState(true);
  const [html, setHtml] = useState(''); const [errors, setErrors] = useState<string[]>([]);
  const item = sel ? findItem(items, sel) : undefined;
  const par = item ? parentOf(items, item.id) : undefined, inFlow = isFlow(par ?? sheet);
  const autoSize = item?.kind === 'group' && !!item.autoSize;
  const defaultOverflow = autoSize ? 'visible' : 'hidden';
  const st = item?.style ?? {};
  const dragBase = useRef<Snapshot | null>(null);
  const push = (snapshot: Snapshot = { items, sheet }) => { history.current = [...history.current.slice(-29), snapshot]; };

  const commit = (next: SheetItem[]) => { push(); setItems(next); setSaved(false); };
  const onItems = (next: SheetItem[], final: boolean) => {
    if (!dragBase.current) dragBase.current = { items, sheet };
    if (final) { push(dragBase.current); dragBase.current = null; setSaved(false); }
    setItems(next);
  };
  const keyFor = (base: string) => { let k = slugKey(base), n = 1; const taken = new Set(flatItems(items).flatMap((i) => (i.kind === 'field' || i.kind === 'table' ? [i.key] : []))); while (taken.has(k)) k = `${slugKey(base)}_${++n}`; return k; };
  const patch = (p: Record<string, unknown>) => item && commit(updateIn(items, item.id, (l) => l.map((i) => (i.id === item.id ? ({ ...i, ...p } as SheetItem) : i))));
  const style = (p: Partial<ItemStyle>) => item && commit(updateIn(items, item.id, (l) => setStyle(l, item.id, p)));
  const step = (k: 'x' | 'y' | 'w' | 'h', v: number) => item && commit(updateIn(items, item.id, (l) => moveItem(l, item.id, { [k]: v })));
  const remove = () => { if (item) { commit(removeItem(items, item.id)); setSel(null); setPanel(null); } };
  const reId = (i: SheetItem): SheetItem => ({ ...i, id: Math.random().toString(36).slice(2, 8), ...(i.kind === 'group' ? { children: i.children.map(reId) } : {}) } as SheetItem);
  const dup = () => { if (!item) return; const copy = { ...reId(item), ...(item.kind === 'field' || item.kind === 'table' ? { key: keyFor(item.key) } : {}), x: item.x + 24, y: item.y + 24 } as SheetItem; commit(updateIn(items, item.id, (l) => [...l, copy])); setSel(copy.id); };
  const toFront = () => { if (!item) return; const z = Math.max(0, ...flatItems(items).map((i) => i.z ?? 0)) + 1; patch({ z }); };
  const undo = () => { const p = history.current.pop(); if (p) { setItems(p.items); setSheet(p.sheet); setSaved(false); } };
  const sheetPatch = (p: Partial<SheetStyle>) => { push(); setSheet((s) => { const n = { ...s, ...p }; for (const k of Object.keys(n) as (keyof SheetStyle)[]) if (n[k] === undefined) delete n[k]; return n; }); setSaved(false); };
  const add = (a: (typeof ADD)[number]) => {
    const n = a.make(keyFor(a.label)); setDlg(null);
    if (item?.kind === 'group') { const ch = addItem(item.children, n); commit(setChildren(items, item.id, ch)); setSel(ch.at(-1)!.id); }
    else { const next = addItem(items, n, { cascade: !!sheet.page }); commit(next); setSel(next.at(-1)!.id); }
    setPanel('content');
  };
  const save = () => {
    const tpl = { blocks: items, ...(Object.keys(sheet).length ? { style: sheet } : {}), ...(tpl0.css ? { css: tpl0.css } : {}) };
    if (system && sub) updateSystemSheet(system.id, sub.id, { template: tpl }); else if (system) setTemplate(system.id, tpl); else updateSheet(doc.id, { template: tpl });
    setSaved(true);
  };
  const pickImage = async (cb: (uri: string) => void, q = 0.5) => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: q, base64: true }); const a = r.assets?.[0]; if (!r.canceled && a?.base64) cb(`data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`); };
  const preview = withComputed({ blocks: items, style: sheet }, {}) as Record<string, never>;

  /* zoom do canvas (pinça e botões) */
  const [zoom, setZoom] = useState(1); const [area, setArea] = useState({ w: 360, h: 300 }); const base = useRef(1);
  const clampZ = (z: number) => Math.min(3.5, Math.max(0.5, z));
  const pinch = Gesture.Pinch().runOnJS(true).onStart(() => { base.current = zoom; }).onUpdate((ev) => setZoom(clampZ(base.current * ev.scale)));
  const panelH = Math.round(winH * 0.46);
  const panelScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // cada aba/item começa no topo (na web, o foco devolvido pelo modal de adicionar pode rolar o painel; por isso repete depois da animação)
  useEffect(() => { const go = () => { if (Platform.OS === 'web') (document.activeElement as HTMLElement | null)?.blur?.(); panelScroll.current?.scrollTo({ y: 0, animated: false }); }; go(); const t = setTimeout(go, 450); return () => clearTimeout(t); }, [panel, sel]);

  /* ---------- painéis do item ---------- */
  const cols: TableCol[] = item?.kind === 'table' ? item.columns : [];
  const setCol = (i: number, p: Partial<TableCol>) => patch({ columns: cols.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const formulaErr = item?.kind === 'field' && item.formula ? checkFormula(item.formula) : null;
  const withText = !!item && (item.kind === 'field' || item.kind === 'heading' || item.kind === 'text' || item.kind === 'table' || item.kind === 'group');

  const contentTab = () => item && (
    <View style={{ gap: 12 }}>
      {(item.kind === 'field' || item.kind === 'table') && <Group title="Campo">
        <TextInput {...input} label="Rótulo" value={item.label} onChangeText={(v) => patch({ label: v, ...(item.key === slugKey(item.label) ? { key: slugKey(v) } : {}) })} />
        <TextInput {...input} label="Chave (usada em fórmulas)" autoCapitalize="none" value={item.key} onChangeText={(v) => patch({ key: v })} />
        {item.kind === 'field' && <>
          <Text variant="labelMedium" style={{ opacity: 0.75 }}>Tipo</Text>
          <Choice value={item.type} onChange={(v) => patch({ type: v })} options={TYPES} />
        </>}
      </Group>}
      {item.kind === 'field' && item.type === 'number' && <Group title="Cálculo">
        <TextInput {...input} label="Fórmula (opcional)" autoCapitalize="none" placeholder="floor((forca - 10) / 2)" value={item.formula ?? ''} onChangeText={(v) => patch({ formula: v || undefined })} error={!!formulaErr} />
        <Text variant="bodySmall" style={{ opacity: 0.7, color: formulaErr ? c.error : undefined }}>{formulaErr ?? 'Use as chaves de outros campos, + − × ÷, floor, ceil, round, min, max, abs, if(a,b,c).'}</Text>
        {!!item.formula && <><Text variant="labelMedium" style={{ opacity: 0.75 }}>Formato do resultado</Text><Choice value={item.format ?? ''} onChange={(v) => patch({ format: v || undefined })} options={[{ value: '', label: 'Número' }, { value: 'signed', label: '+3' }, { value: 'int', label: 'Inteiro' }, { value: 'dec1', label: '1 casa' }]} /></>}
      </Group>}
      {item.kind === 'field' && !item.formula && item.type !== 'image' && <Group title="Valores">
        {item.type === 'checkbox' && <><Text variant="labelMedium" style={{ opacity: 0.75 }}>Aparência da caixa</Text><Choice value={item.variant ?? 'box'} onChange={(v) => patch({ variant: v === 'box' ? undefined : v })} options={[{ value: 'box', label: 'Quadrada' }, { value: 'circle', label: 'Redonda' }, { value: 'dot', label: 'Ponto' }, { value: 'star', label: 'Estrela' }]} /></>}
        {item.type !== 'checkbox' && <TextInput {...input} label="Texto de apoio" value={item.placeholder ?? ''} onChangeText={(v) => patch({ placeholder: v || undefined })} />}
        <TextInput {...input} label="Valor padrão (novo personagem)" keyboardType={item.type === 'number' ? 'numeric' : 'default'} value={item.default === undefined ? '' : String(item.default)} onChangeText={(v) => patch({ default: v === '' ? undefined : item.type === 'number' ? Number(v) : item.type === 'checkbox' ? v === 'true' : v })} />
      </Group>}
      {item.kind === 'field' && <Group title="Permissões e ajuda">
        <SwitchRow label="Jogador pode editar" value={!item.locked} onChange={(v) => patch({ locked: v ? undefined : true })} />
        <Select label="Página da wiki" value={item.wikiPageId ?? ''} options={[{ value: '', label: '(nenhuma)' }, ...sysPages.map((p) => ({ value: p.id, label: p.title }))]} onChange={(v) => patch({ wikiPageId: v || undefined })} />
      </Group>}
      {item.kind === 'table' && <Group title="Tabela">
        <Row><Stepper label="Linhas visíveis" value={item.rows ?? 3} min={1} max={30} onChange={(v) => patch({ rows: v })} /></Row>
        <SwitchRow label="Mostrar cabeçalho" value={item.header !== false} onChange={(v) => patch({ header: v ? undefined : false })} />
        <Text variant="labelMedium" style={{ opacity: 0.75 }}>Colunas</Text>
        {cols.map((cl, i) => (
          <View key={i} style={{ gap: 8, paddingBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput {...input} style={{ flex: 1 }} label={`Coluna ${i + 1}`} value={cl.label} onChangeText={(v) => setCol(i, { label: v, ...(cl.key === slugKey(cl.label) ? { key: slugKey(v) } : {}) })} />
              <IconButton icon="delete-outline" accessibilityLabel={`remover coluna ${i + 1}`} disabled={cols.length < 2} onPress={() => patch({ columns: cols.filter((_, k) => k !== i) })} />
            </View>
            <Choice value={cl.type} onChange={(v) => setCol(i, { type: v as TableCol['type'] })} options={[{ value: 'text', label: 'Texto' }, { value: 'number', label: 'Número' }, { value: 'checkbox', label: 'Caixa' }]} />
          </View>
        ))}
        <Button mode="outlined" icon="plus" onPress={() => patch({ columns: [...cols, { key: `col${cols.length + 1}`, label: `Coluna ${cols.length + 1}`, type: 'text', w: 1 }] })}>Coluna</Button>
      </Group>}
      {(item.kind === 'heading' || item.kind === 'text') && <Group title="Texto">
        <TextInput {...input} multiline label={item.kind === 'heading' ? 'Título' : 'Texto'} value={item.text} onChangeText={(v) => patch({ text: v })} />
        <SwitchRow label="Editável em cada ficha" hint="Quem preenche pode reescrever este texto" value={!!item.editable} onChange={(v) => patch({ editable: v || undefined })} />
      </Group>}
      {item.kind === 'shape' && <Group title="Forma"><Choice value={item.shape} onChange={(v) => patch({ shape: v })} options={[{ value: 'rect', label: 'Retângulo', icon: 'rectangle-outline' }, { value: 'ellipse', label: 'Elipse', icon: 'circle-outline' }, { value: 'line', label: 'Linha', icon: 'minus' }]} /></Group>}
      {item.kind === 'image' && <Group title="Imagem">
        <Button mode="outlined" icon="image" onPress={() => void pickImage((u) => patch({ uri: u }))}>{item.uri ? 'Trocar imagem' : 'Escolher imagem'}</Button>
        {!!item.uri && <Image source={{ uri: item.uri }} style={{ height: 90, borderRadius: 12 }} resizeMode="contain" />}
        <Choice value={item.fit ?? 'cover'} onChange={(v) => patch({ fit: v })} options={[{ value: 'cover', label: 'Preencher' }, { value: 'contain', label: 'Conter' }]} />
      </Group>}
      {item.kind === 'group' && <Group title="Div">
        <Button mode="outlined" icon="plus" onPress={() => setDlg('add')}>Adicionar neste div</Button>
        <TextInput {...input} label="Título (opcional)" value={item.title ?? ''} onChangeText={(v) => patch({ title: v })} />
        <Text variant="labelMedium" style={{ opacity: 0.75 }}>Layout dos filhos</Text>
        <LayoutControls value={item} onChange={patch} />
        <SwitchRow label="Ajustar tamanho ao conteúdo" value={autoSize} onChange={(v) => patch(v ? { autoSize: true } : { autoSize: undefined, ...sheetItemSize(item) })} />
        <Row><Stepper label="Margem interna" unit="px" value={item.padding ?? 0} step={2} min={0} max={64} onChange={(v) => patch({ padding: v || undefined })} /></Row>
      </Group>}
      {item.kind === 'html' && <Text style={{ opacity: 0.7 }}>Blocos de HTML livre só são desenhados na versão web.</Text>}
    </View>
  );

  const posTab = () => item && (
    <View style={{ gap: 12 }}>
      <Group title={inFlow ? 'Tamanho' : 'Posição e tamanho'}>
        <Row>
          {!inFlow && <><Stepper label="X" unit="px" value={item.x} step={snapPx || 8} min={0} onChange={(v) => step('x', v)} /><Stepper label="Y" unit="px" value={item.y} step={snapPx || 8} min={0} onChange={(v) => step('y', v)} /></>}
          {autoSize ? <Text variant="bodyMedium">Tamanho automático</Text> : <>
            <Stepper label="Largura" unit="px" value={item.w} step={snapPx || 8} min={8} onChange={(v) => step('w', v)} />
            <Stepper label="Altura" unit="px" value={item.h} step={snapPx || 8} min={8} onChange={(v) => step('h', v)} />
          </>}
        </Row>
        <Row><Stepper label="Rotação" unit="°" value={st.rotate ?? 0} step={5} min={-180} max={180} onChange={(v) => style({ rotate: v || undefined })} /><Stepper label="Camada" value={item.z ?? 0} min={-20} max={99} onChange={(v) => patch({ z: v || undefined })} /></Row>
      </Group>
      <Group title="Onde está">
        {inFlow && <>
          <SwitchRow label="Ocupar o espaço livre" value={!!item.fill} onChange={(v) => patch({ fill: v || undefined })} />
          <Row><Button mode="outlined" icon="arrow-up" style={{ flex: 1 }} onPress={() => commit(shiftOrder(items, item.id, -1))}>Antes</Button><Button mode="outlined" icon="arrow-down" style={{ flex: 1 }} onPress={() => commit(shiftOrder(items, item.id, 1))}>Depois</Button></Row>
        </>}
        <Select label="Dentro de" value={par?.id ?? ''} options={[{ value: '', label: '(folha)' }, ...flatItems(items).filter((g) => g.kind === 'group' && g.id !== item.id && !(item.kind === 'group' && findItem(item.children, g.id))).map((g) => ({ value: g.id, label: itemTitle(g) }))]} onChange={(v) => commit(reparent(items, item.id, v || undefined))} />
      </Group>
    </View>
  );

  const styleTab = () => item && (
    <View style={{ gap: 12 }}>
      <Group title="Aparência">
        <ColorSwatches label="Fundo" value={st.bg} onChange={(v) => style({ bg: v })} />
        <Row><Stepper label="Cantos" unit="px" value={st.radius ?? (item.kind === 'field' || item.kind === 'image' || item.kind === 'table' ? 12 : 0)} step={2} min={0} max={200} onChange={(v) => style({ radius: v })} /><Stepper label="Opacidade" unit="%" value={Math.round((st.opacity ?? 1) * 100)} step={10} min={10} max={100} onChange={(v) => style({ opacity: v >= 100 ? undefined : v / 100 })} /></Row>
        <Row><Stepper label="Sombra" value={st.shadow ?? 0} min={0} max={3} onChange={(v) => style({ shadow: (v || undefined) as ItemStyle['shadow'] })} /><Stepper label="Borda" unit="px" value={st.border ?? 0} min={0} max={20} onChange={(v) => style({ border: v || undefined })} /></Row>
        {(st.border ?? 0) > 0 && <><Choice value={st.borderStyle ?? 'solid'} onChange={(v) => style({ borderStyle: v as ItemStyle['borderStyle'] })} options={[{ value: 'solid', label: 'Sólida' }, { value: 'dashed', label: 'Tracejada' }, { value: 'dotted', label: 'Pontilhada' }]} /><ColorSwatches label="Cor da borda" value={st.borderColor} onChange={(v) => style({ borderColor: v })} /></>}
      </Group>
      {withText && <Group title="Texto">
        <ColorSwatches label="Cor do texto" value={st.color} onChange={(v) => style({ color: v })} />
        <Row><Stepper label="Tamanho" unit="px" value={st.fontSize ?? 15} min={8} max={96} onChange={(v) => style({ fontSize: v })} /><Stepper label="Peso" value={st.weight ?? 400} step={100} min={100} max={900} onChange={(v) => style({ weight: v === 400 ? undefined : v })} /></Row>
        <Text variant="labelMedium" style={{ opacity: 0.75 }}>Alinhamento</Text>
        <Choice value={st.align ?? 'left'} onChange={(v) => style({ align: v as ItemStyle['align'] })} options={[{ value: 'left', icon: 'format-align-left' }, { value: 'center', icon: 'format-align-center' }, { value: 'right', icon: 'format-align-right' }]} />
        <Row><View style={{ flex: 1, minWidth: 140 }}><SwitchRow label="CAIXA ALTA" value={!!st.upper} onChange={(v) => style({ upper: v || undefined })} /></View><View style={{ flex: 1, minWidth: 140 }}><SwitchRow label="Itálico" value={!!st.italic} onChange={(v) => style({ italic: v || undefined })} /></View></Row>
        <SwitchRow label="Sublinhado" value={!!st.underline} onChange={(v) => style({ underline: v || undefined })} />
        {(item.kind === 'field' || item.kind === 'table') && <><Text variant="labelMedium" style={{ opacity: 0.75 }}>Posição do rótulo</Text><Choice value={st.labelPos ?? 'top'} onChange={(v) => style({ labelPos: v === 'top' ? undefined : (v as ItemStyle['labelPos']) })} options={[{ value: 'top', label: 'Em cima' }, { value: 'bottom', label: 'Embaixo' }, { value: 'hidden', label: 'Oculto' }]} /></>}
      </Group>}
      <Group title="Caixa (CSS)">
        <Sides4 label="Padding" value={st.pad} onChange={(v) => style({ pad: v })} />
        <Sides4 label="Margem (linha, coluna ou grade)" value={st.margin} onChange={(v) => style({ margin: v })} />
        <Sides4 label="Borda por lado" value={st.borderW} onChange={(v) => style({ borderW: v })} />
        <Text variant="labelMedium" style={{ opacity: 0.75 }}>Overflow</Text>
        <Choice value={st.overflow ?? defaultOverflow} onChange={(v) => style({ overflow: v === defaultOverflow ? undefined : (v as ItemStyle['overflow']) })} options={[{ value: 'hidden', label: 'Cortar' }, { value: 'auto', label: 'Rolar' }, { value: 'visible', label: 'Visível' }]} />
      </Group>
      <Button mode="text" onPress={() => commit(updateIn(items, item.id, (l) => l.map((i) => { if (i.id !== item.id) return i; const { style: _s, ...rest } = i as SheetItem & { style?: ItemStyle }; return rest as SheetItem; })))}>Restaurar estilo padrão</Button>
    </View>
  );

  const countAll = flatItems(items).length;
  const pageSel = PAGES.find((p) => p.w === (sheet.page?.w ?? 960) && p.h === (sheet.page?.h ?? 0))?.value ?? 'custom';
  const bar = (icon: string, label: string, onPress: () => void, danger?: boolean) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 62, height: 52, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      <Icon source={icon} size={22} color={danger ? c.error : c.onSurface} /><Text variant="labelSmall" style={{ color: danger ? c.error : c.onSurface }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <Appbar.Header mode="small" style={{ backgroundColor: c.surface, height: 56 }}>
        <Appbar.BackAction onPress={() => (saved ? router.back() : setDlg('leave'))} />
        <Appbar.Content title={(sub?.name ?? doc.name) || 'Ficha'} subtitle={`${countAll} ${countAll === 1 ? 'item' : 'itens'}${saved ? '' : ' · não salvo'}`} titleStyle={{ fontSize: 20, lineHeight: 26 }} />
        <Appbar.Action icon="undo" accessibilityLabel="desfazer" disabled={!history.current.length} onPress={undo} />
        <Appbar.Action icon="content-save-outline" accessibilityLabel="salvar ficha" disabled={saved} isLeading={false} mode={saved ? undefined : 'contained'} onPress={save} />
        <Menu visible={menu} onDismiss={() => setMenu(false)} anchor={<Appbar.Action icon="dots-vertical" accessibilityLabel="mais opções" onPress={() => setMenu(true)} />}>
          <Menu.Item leadingIcon="file-cog-outline" title="Configurar folha" onPress={() => { setMenu(false); setDlg('sheet'); }} />
          <Menu.Item leadingIcon="format-list-bulleted" title="Todos os itens" onPress={() => { setMenu(false); setDlg('items'); }} />
          <Menu.Item leadingIcon={guides ? 'border-none' : 'border-all'} title={guides ? 'Ocultar contornos' : 'Mostrar contornos'} onPress={() => { setMenu(false); setGuides(!guides); }} />
          <Menu.Item leadingIcon={snapOn ? 'grid' : 'grid-off'} title={snapOn ? 'Snap ligado (8 px)' : 'Snap desligado'} onPress={() => { setMenu(false); setSnapOn((v) => !v); }} />
          <Menu.Item leadingIcon="code-tags" title="Código HTML" onPress={() => { setMenu(false); setHtml(templateToHtml({ blocks: items, style: sheet })); setErrors([]); setDlg('code'); }} />
        </Menu>
      </Appbar.Header>

      {/* canvas com zoom */}
      <View style={{ flex: 1 }} onLayout={(ev) => setArea({ w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 20, backgroundColor: c.surfaceContainerHigh }}>
            <IconButton icon="minus" size={16} accessibilityLabel="diminuir zoom" disabled={zoom <= 0.5} onPress={() => setZoom((z) => clampZ(z / 1.25))} style={{ margin: 0 }} />
            <Text variant="labelSmall" style={{ minWidth: 36, textAlign: 'center' }}>{Math.round(zoom * 100)}%</Text>
            <IconButton icon="plus" size={16} accessibilityLabel="aumentar zoom" disabled={zoom >= 3.5} onPress={() => setZoom((z) => clampZ(z * 1.25))} style={{ margin: 0 }} />
            <IconButton icon="fit-to-screen-outline" size={16} accessibilityLabel="ajustar à tela" onPress={() => setZoom(1)} style={{ margin: 0 }} />
          </View>
          {snapOn && <View style={{ paddingHorizontal: 10, height: 28, borderRadius: 14, justifyContent: 'center', backgroundColor: c.secondaryContainer }}><Text variant="labelSmall" style={{ color: c.onSecondaryContainer }}>Grade 8 px</Text></View>}
        </View>
        <GestureDetector gesture={pinch}>
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ flexGrow: 1 }} nestedScrollEnabled>
              <ScrollView horizontal nestedScrollEnabled contentContainerStyle={{ flexGrow: 1 }}>
                <View style={{ width: Math.max(area.w, area.w * zoom), padding: 8, paddingBottom: 120 }}>
                  <Surface elevation={1} style={{ padding: 4, borderRadius: 16 }}><BentoCanvas editable items={items} sheetStyle={sheet} values={preview} selectedId={sel} onSelect={setSel} onItems={onItems} snap={snapPx} guides={guides} /></Surface>
                </View>
              </ScrollView>
            </ScrollView>
          </View>
        </GestureDetector>

        {/* ações do item selecionado (quando o painel está fechado) */}
        {item && !panel && (
          <Surface elevation={3} style={{ position: 'absolute', left: 12, right: 88, bottom: 16, borderRadius: 28, backgroundColor: c.surfaceContainerHigh, flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 4 }}>
            {bar('pencil-outline', 'Editar', () => setPanel('content'))}
            {bar('palette-outline', 'Estilo', () => setPanel('style'))}
            {bar('content-copy', 'Duplicar', dup)}
            {bar('delete-outline', 'Excluir', remove, true)}
          </Surface>
        )}
        {!panel && <FAB icon="plus" label={item ? undefined : 'Adicionar'} accessibilityLabel="adicionar item" onPress={() => setDlg('add')} style={{ position: 'absolute', right: 16, bottom: 16 }} />}
      </View>

      {/* painel do item (empurra o canvas, que continua visível) */}
      {item && panel && (
        <Surface elevation={4} style={{ height: panelH, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', backgroundColor: c.surfaceContainerLow }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4, paddingTop: 6 }}>
            <Icon source={ICON_OF[item.kind]} size={20} color={c.primary} /><Text variant="titleSmall" numberOfLines={1} style={{ flex: 1, marginLeft: 8 }}>{itemTitle(item)}</Text>
            <IconButton icon="content-copy" size={20} accessibilityLabel="duplicar" onPress={dup} style={{ margin: 0 }} />
            <IconButton icon="arrange-bring-to-front" size={20} accessibilityLabel="trazer para a frente" onPress={toFront} style={{ margin: 0 }} />
            <IconButton icon="delete-outline" size={20} accessibilityLabel="excluir" iconColor={c.error} onPress={remove} style={{ margin: 0 }} />
            <IconButton icon="chevron-down" size={22} accessibilityLabel="recolher painel" onPress={() => setPanel(null)} style={{ margin: 0 }} />
          </View>
          <Tabs value={panel} onChange={(v) => setPanel(v as typeof panel)} tabs={[{ value: 'content', label: 'Conteúdo' }, { value: 'pos', label: 'Posição' }, { value: 'style', label: 'Estilo' }]} />
          <ScrollView ref={panelScroll} key={`${panel}-${item.id}`} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>{panel === 'content' ? contentTab() : panel === 'pos' ? posTab() : styleTab()}</ScrollView>
        </Surface>
      )}

      {/* adicionar */}
      <BottomSheet visible={dlg === 'add'} onDismiss={() => setDlg(null)} title={item?.kind === 'group' ? 'Adicionar dentro do div' : 'Adicionar'}>
        {['Campos', 'Estrutura', 'Formas'].map((sec) => (
          <View key={sec} style={{ gap: 8 }}>
            <Text variant="labelLarge" style={{ color: c.primary }}>{sec}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ADD.filter((a) => a.section === sec).map((a) => (
                <Pressable key={a.label} accessibilityRole="button" accessibilityLabel={`adicionar ${a.label.toLowerCase()}`} onPress={() => add(a)} style={{ width: '31.5%', height: 76, borderRadius: 16, backgroundColor: c.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Icon source={a.icon} size={26} color={c.onSurface} /><Text variant="labelMedium" numberOfLines={1}>{a.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </BottomSheet>

      {/* folha */}
      <BottomSheet visible={dlg === 'sheet'} onDismiss={() => setDlg(null)} title="Folha">
        <Group title="Layout da folha"><LayoutControls value={sheet} onChange={sheetPatch} /></Group>
        <Group title="Tamanho">
          <Choice value={pageSel} onChange={(v) => { const p = PAGES.find((x) => x.value === v); if (p) sheetPatch({ page: p.value === 'auto' ? undefined : { w: p.w, ...(p.h ? { h: p.h } : {}) } }); }} options={[...PAGES.map((p) => ({ value: p.value, label: p.label })), ...(pageSel === 'custom' ? [{ value: 'custom', label: 'Personalizado' }] : [])]} />
          <Row>
            <Stepper label="Largura" unit="px" value={sheet.page?.w ?? 960} step={20} min={200} max={3000} onChange={(v) => sheetPatch({ page: { w: v, ...(sheet.page?.h ? { h: sheet.page.h } : {}) } })} />
            <Stepper label="Altura (0 = auto)" unit="px" value={sheet.page?.h ?? 0} step={20} min={0} max={4000} onChange={(v) => sheetPatch({ page: { w: sheet.page?.w ?? 960, ...(v >= 200 ? { h: v } : {}) } })} />
          </Row>
          <Text variant="bodySmall" style={{ opacity: 0.7 }}>A folha tem tamanho fixo e é só reduzida ou ampliada para caber na tela.</Text>
        </Group>
        <Group title="Aparência">
          <ColorSwatches label="Fundo da folha" value={sheet.background} onChange={(v) => sheetPatch({ background: v })} />
          <Button mode="outlined" icon="image" onPress={() => void pickImage((u) => sheetPatch({ bgImage: u }), 0.6)}>{sheet.bgImage ? 'Trocar imagem de fundo' : 'Imagem de fundo'}</Button>
          {sheet.bgImage && <Button textColor={c.error} onPress={() => sheetPatch({ bgImage: undefined, bgFit: undefined })}>Remover imagem</Button>}
          <Row><Stepper label="Cantos" unit="px" value={sheet.radius ?? 0} step={4} min={0} max={40} onChange={(v) => sheetPatch({ radius: v || undefined })} /><Stepper label="Margem interna" unit="px" value={sheet.padding ?? 0} step={4} min={0} max={48} onChange={(v) => sheetPatch({ padding: v || undefined })} /></Row>
          <Row><Stepper label="Borda" unit="px" value={sheet.border ?? 0} min={0} max={10} onChange={(v) => sheetPatch({ border: v || undefined })} /></Row>
          {(sheet.border ?? 0) > 0 && <ColorSwatches label="Cor da borda" value={sheet.borderColor} onChange={(v) => sheetPatch({ borderColor: v })} />}
        </Group>
      </BottomSheet>

      {/* todos os itens */}
      <BottomSheet visible={dlg === 'items'} onDismiss={() => setDlg(null)} title={`Itens (${countAll})`}>
        {items.length === 0 && <Text style={{ textAlign: 'center', opacity: 0.7, padding: 16 }}>A ficha está vazia. Use o botão + para adicionar.</Text>}
        {(function tree(list: SheetItem[], depth: number): React.ReactNode { return list.map((i) => (
          <View key={i.id}>
            <Pressable accessibilityRole="button" accessibilityLabel={`selecionar ${itemTitle(i)}`} onPress={() => { setSel(i.id); setPanel('content'); setDlg(null); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingLeft: 8 + Math.min(depth, 6) * 16, paddingRight: 8, borderRadius: 14, backgroundColor: sel === i.id ? c.secondaryContainer : undefined }}>
              <Icon source={ICON_OF[i.kind]} size={22} color={c.onSurfaceVariant} />
              <View style={{ flex: 1, minWidth: 0 }}><Text variant="bodyLarge" numberOfLines={1}>{itemTitle(i)}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>{i.kind === 'group' && i.autoSize ? 'Tamanho automático' : `${i.w} × ${i.h} px`}</Text></View>
            </Pressable>
            {i.kind === 'group' && tree(i.children, depth + 1)}
          </View>
        )); })(items, 0)}
      </BottomSheet>

      {/* código */}
      <BottomSheet visible={dlg === 'code'} onDismiss={() => setDlg(null)} title="Código HTML" height="86%">
        <Text variant="bodySmall" style={{ opacity: 0.75 }}>O HTML é a própria ficha. Edite e aplique para ver o resultado no visual (e vice-versa). Scripts não rodam.</Text>
        <TextInput mode="outlined" multiline value={html} onChangeText={setHtml} autoCapitalize="none" autoCorrect={false} spellCheck={false} style={{ minHeight: 260, fontFamily: 'monospace', fontSize: 12 }} />
        {errors.slice(0, 3).map((e, i) => <Text key={i} variant="bodySmall" style={{ color: c.error }}>{e}</Text>)}
        <Button mode="contained" icon="check" onPress={() => { const r = htmlToTemplate(html); setErrors(r.errors); push(); setItems(r.template.blocks); setSheet(r.template.style ?? {}); setSaved(false); setSel(null); if (!r.errors.length) setDlg(null); }}>Aplicar</Button>
      </BottomSheet>

      <Portal>
        <Dialog visible={dlg === 'leave'} onDismiss={() => setDlg(null)}>
          <Dialog.Title>Alterações não salvas</Dialog.Title>
          <Dialog.Content><Text>Salvar a ficha antes de sair?</Text></Dialog.Content>
          <Dialog.Actions><Button onPress={() => { setDlg(null); router.back(); }}>Descartar</Button><Button mode="contained" onPress={() => { save(); setDlg(null); router.back(); }}>Salvar e sair</Button></Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}
