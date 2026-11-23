import { useRef, useState } from 'react';
import { Image, TextInput, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { Button, Checkbox, IconButton, Text } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { FieldValue, SHEET_W, SheetItem, SheetLayout, SheetStyle, bottomOf, formatNumber, isFlow, moveItem, setStyle, sheetGridTrack, sheetItemSize } from '@td/core';
import { useM3 } from '../theme';

const SHADOW = [0, 2, 5, 9];
const ALIGN = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch' } as const;
const JUSTIFY = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', around: 'space-around' } as const;
const flowStyle = (layout: SheetLayout): ViewStyle => ({
  flexDirection: layout.layout === 'column' ? 'column' : 'row',
  flexWrap: layout.layout === 'grid' || layout.wrap ? 'wrap' : 'nowrap',
  gap: layout.gap ?? 8, alignItems: ALIGN[layout.alignItems ?? 'stretch'],
  justifyContent: layout.layout === 'grid' ? undefined : JUSTIFY[layout.justify ?? 'start'],
});
const trackWidth = (width: number, layout: SheetLayout) => Math.floor(sheetGridTrack(width, layout) * 100) / 100;
const margins = (item: SheetItem): ViewStyle => {
  const [marginTop, marginRight, marginBottom, marginLeft] = item.style?.margin ?? [];
  return { marginTop, marginRight, marginBottom, marginLeft };
};
type Guides = { enabled?: boolean; selectedId?: string | null; scale: number };

function ItemOutline({ item, guides }: { item: SheetItem; guides?: Guides }) {
  const { c } = useM3();
  const selected = guides?.selectedId === item.id;
  if (!guides || (!selected && !guides.enabled)) return null;
  const inset = selected ? -2 / guides.scale : 0;
  return <View pointerEvents="none" style={{ position: 'absolute', top: inset, right: inset, bottom: inset, left: inset, borderRadius: (item.style?.radius ?? 12) - inset, borderWidth: (selected ? 2 : 1) / guides.scale, borderStyle: selected ? 'solid' : 'dashed', borderColor: selected ? c.primary : c.outline }} />;
}

function Tile({ values, item, value, onChange, readOnly, inert, onHelp, text, texts, onText, canEditLocked, guides }: { values?: Record<string, FieldValue>; item: SheetItem; value?: FieldValue; onChange?: (k: string, v: FieldValue) => void; readOnly?: boolean; inert?: boolean; onHelp?: (id: string) => void; text?: string; texts?: Record<string, string>; onText?: (id: string, t: string) => void; canEditLocked?: boolean; guides?: Guides }) {
  const { c, resolve } = useM3();
  const [contentWidth, setContentWidth] = useState(0);
  const st = item.style ?? {};
  const shell = {
    flex: 1, opacity: st.opacity, elevation: SHADOW[st.shadow ?? 0], overflow: (st.overflow === 'visible' ? 'visible' : 'hidden') as 'visible' | 'hidden',
    ...(st.pad ? { paddingTop: st.pad[0], paddingRight: st.pad[1], paddingBottom: st.pad[2], paddingLeft: st.pad[3] } : {}),
    ...(st.borderW ? { borderTopWidth: st.borderW[0], borderRightWidth: st.borderW[1], borderBottomWidth: st.borderW[2], borderLeftWidth: st.borderW[3] } : {}),
    borderWidth: st.borderW ? undefined : st.border ?? 0, borderColor: resolve(st.borderColor ?? 'm3:outline'), borderStyle: st.borderStyle ?? 'solid',
  };
  const just = st.align === 'center' ? 'center' : st.align === 'right' ? 'flex-end' : 'flex-start';
  const shown = (item.kind === 'heading' || item.kind === 'text') ? (text ?? item.text) : '';
  if (item.kind === 'group') {
    const flow = isFlow(item), grid = item.layout === 'grid';
    const track = grid && contentWidth ? trackWidth(contentWidth, item) : undefined;
    return (
      <View style={[shell, { overflow: st.overflow === 'visible' || (!st.overflow && (inert || item.autoSize)) ? 'visible' : 'hidden', borderRadius: st.radius ?? 12, backgroundColor: resolve(st.bg), padding: item.padding ?? (st.bg || st.border || st.borderW?.some(Boolean) ? 8 : 0) }]}>
        {!!item.title && <Text variant="titleSmall" numberOfLines={1} style={{ lineHeight: 24, marginBottom: 4, color: resolve(st.color) }}>{item.title}</Text>}
        <View onLayout={grid ? (event) => setContentWidth(event.nativeEvent.layout.width) : undefined} style={[{ flex: 1 }, flow ? flowStyle(item) : null]}>
          {item.children.map((ch) => {
            const { w, h } = sheetItemSize(ch);
            const tile = <>
              <Tile values={values} item={ch} value={ch.kind === 'field' ? values?.[ch.key] : undefined} onChange={onChange} readOnly={readOnly} inert={inert} onHelp={onHelp} text={texts?.[ch.id]} texts={texts} onText={onText} canEditLocked={canEditLocked} guides={guides} />
              <ItemOutline item={ch} guides={guides} />
            </>;
            const transform = ch.style?.rotate ? [{ rotate: `${ch.style.rotate}deg` }] : undefined;
            if (grid) {
              const available = Math.max(0, (track ?? w) - (ch.style?.margin?.[1] ?? 0) - (ch.style?.margin?.[3] ?? 0));
              return <View key={ch.id} style={{ width: track ?? w }}><View style={{ width: ch.fill ? available : Math.min(w, available), height: h, ...margins(ch), transform }}>{tile}</View></View>;
            }
            return <View key={ch.id} style={[{ width: w, height: h, transform, zIndex: ch.z ?? 1 }, flow ? { ...margins(ch), flexGrow: ch.fill ? 1 : 0 } : { position: 'absolute', left: ch.x, top: ch.y }]}>{tile}</View>;
          })}
        </View>
      </View>
    );
  }
  if (item.kind === 'table') return <View style={[shell, { borderRadius: st.radius ?? 12, backgroundColor: resolve(st.bg) ?? c.surfaceContainerHighest, padding: 8, justifyContent: 'center' }]}><Text variant="labelMedium" style={{ color: c.onSurfaceVariant }}>{item.label} · tabela (edite na web)</Text></View>;
  if (item.kind === 'html') return <View style={[shell, { borderRadius: st.radius ?? 0 }]} />;   // HTML livre só é desenhado na web
  const textEditable = (item.kind === 'heading' || item.kind === 'text') && !!item.editable && !readOnly && !inert && !!onText;
  if (item.kind === 'heading') return <View style={[shell, { justifyContent: 'flex-end', backgroundColor: resolve(st.bg), borderRadius: st.radius ?? 0, paddingHorizontal: st.bg || st.border ? 12 : 0, alignItems: just }]}>{textEditable ? <TextInput value={shown} onChangeText={(t) => onText!(item.id, t)} style={{ color: resolve(st.color) ?? c.primary, fontSize: st.fontSize ?? 18, fontWeight: '500', padding: 0 }} /> : <Text variant="titleMedium" numberOfLines={1} style={{ color: resolve(st.color) ?? c.primary, fontSize: st.fontSize }}>{shown}</Text>}</View>;
  if (item.kind === 'text') return <View style={[shell, { justifyContent: 'center', backgroundColor: resolve(st.bg), borderRadius: st.radius ?? 0, paddingHorizontal: st.bg || st.border ? 12 : 0, alignItems: just }]}>{textEditable ? <TextInput multiline value={shown} onChangeText={(t) => onText!(item.id, t)} style={{ color: resolve(st.color) ?? c.onSurfaceVariant, fontSize: st.fontSize ?? 13, padding: 0, textAlign: st.align }} /> : <Text variant="bodySmall" style={{ color: resolve(st.color) ?? c.onSurfaceVariant, fontSize: st.fontSize, textAlign: st.align }}>{shown}</Text>}</View>;
  if (item.kind === 'shape') {
    const line = item.shape === 'line';
    return <View style={[shell, { backgroundColor: resolve(st.bg) ?? (line ? c.outline : c.secondaryContainer), borderRadius: item.shape === 'ellipse' ? 9999 : st.radius ?? (line ? 2 : 12) }, line ? { flex: 0, height: st.border || 3, alignSelf: 'stretch', marginTop: '50%' } : null]} />;
  }
  if (item.kind === 'image') return item.uri
    ? <Image source={{ uri: item.uri }} style={[shell, { borderRadius: st.radius ?? 12 }]} resizeMode={item.fit ?? 'cover'} />
    : <View style={[shell, { backgroundColor: c.surfaceContainerHighest, borderRadius: st.radius ?? 12, alignItems: 'center', justifyContent: 'center' }]}><IconButton icon="image-outline" disabled /></View>;

  const lockedForMe = !!item.locked && !canEditLocked;
  const computed = !!item.formula;
  readOnly = readOnly || lockedForMe || computed;
  const big = item.h >= 56;
  const fs = st.fontSize ?? (big && item.type === 'number' ? 26 : 15);
  const pick = async () => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.4, base64: true }); const a = r.assets?.[0]; if (!r.canceled && a?.base64) onChange?.(item.key, `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`); };
  return (
    <View pointerEvents={inert ? 'none' : 'auto'} style={[shell, { borderRadius: st.radius ?? 12, backgroundColor: resolve(st.bg) ?? c.surfaceContainerHighest, paddingHorizontal: 12, paddingVertical: 8 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 20 }}>
        <Text variant="labelSmall" numberOfLines={1} style={{ flex: 1, color: resolve(st.color) ?? c.onSurfaceVariant, textAlign: st.align }}>{item.label}{item.locked ? ' 🔒' : ''}</Text>
        {item.wikiPageId && <IconButton icon="book-open-variant" size={14} style={{ margin: 0, width: 20, height: 20 }} accessibilityLabel={`Ajuda: ${item.label}`} onPress={() => onHelp?.(item.wikiPageId!)} />}
      </View>
      {item.type === 'checkbox' ? <Checkbox status={value ? 'checked' : 'unchecked'} disabled={readOnly || inert} onPress={() => onChange?.(item.key, !value)} />
        : item.type === 'image' ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            {typeof value === 'string' && value ? <Image source={{ uri: value }} style={{ position: 'absolute', width: '100%', height: '100%', borderRadius: (st.radius ?? 12) / 2 }} resizeMode="cover" /> : null}
            {!readOnly && !inert && <Button compact mode="contained-tonal" onPress={pick}>{value ? 'Trocar' : 'Adicionar imagem'}</Button>}
          </View>)
        : <TextInput editable={!readOnly && !inert} multiline={item.type === 'longtext'} keyboardType={item.type === 'number' ? 'numeric' : 'default'} value={computed ? formatNumber(Number(value), item.format) : value === undefined ? '' : String(value)} placeholder={inert ? '—' : ''} placeholderTextColor={c.outline}
            onChangeText={(x) => onChange?.(item.key, item.type === 'number' ? (x === '' ? '' : Number(x) || 0) : x)}
            style={{ flex: 1, color: resolve(st.color) ?? c.onSurface, padding: 0, fontSize: fs, fontWeight: item.type === 'number' ? '500' : '400', textAlign: st.align, textAlignVertical: item.type === 'longtext' ? 'top' : 'center' }} />}
    </View>
  );
}

interface Props { snap?: number; guides?: boolean; items: SheetItem[]; sheetStyle?: SheetStyle; values?: Record<string, FieldValue>; onValue?: (k: string, v: FieldValue) => void; readOnly?: boolean; editable?: boolean; selectedId?: string | null; onSelect?: (id: string | null) => void; onItems?: (items: SheetItem[], final: boolean) => void; onHelp?: (id: string) => void; texts?: Record<string, string>; onText?: (id: string, t: string) => void; canEditLocked?: boolean }

export function BentoCanvas({ items, sheetStyle, values = {}, onValue, readOnly, editable, selectedId, onSelect, onItems, onHelp, texts, onText, canEditLocked, snap = 0, guides }: Props) {
  const { c, resolve } = useM3();
  const [W, setW] = useState(0);
  const explicit = !!sheetStyle?.page;
  const LW = sheetStyle?.page?.w ?? SHEET_W;                 // a folha é toda em px e escalada para a largura da tela
  const s = W ? Math.min(explicit ? 4 : 1.6, W / LW) : 1;
  const ss = sheetStyle ?? {};
  const flow = isFlow(ss), grid = ss.layout === 'grid';
  const track = grid ? trackWidth(LW, ss) : 0;
  const [flowHeight, setFlowHeight] = useState(0);
  const bounds = useRef<Record<string, { left: number; top: number; width: number; height: number }>>({});
  const rect = (i: SheetItem) => {
    const { w, h } = sheetItemSize(i);
    return (flow ? bounds.current[i.id] : undefined) ?? { left: i.x, top: i.y, width: w, height: h };
  };
  const H = ss.page?.h ?? Math.max((flow ? flowHeight : bottomOf(items)) + (editable ? 160 : 24), editable ? 480 : 0);
  const frame = { backgroundColor: resolve(ss.background), borderRadius: ss.radius ?? 0, padding: ss.padding ?? 0, borderWidth: ss.border ?? 0, borderColor: resolve(ss.borderColor ?? 'm3:outline') };
  const editorGuides = editable ? { enabled: guides, selectedId, scale: s } : undefined;

  /* Gestos do editor: o canvas só "captura" o toque quando ele cai num card ou numa alça;
     em espaço vazio o toque passa para a rolagem (arrastar para mover a área, pinça para zoom). */
  const g = useRef<{ id: string; mode: 'move' | 'resize' | 'rotate'; sx: number; sy: number; base: SheetItem[]; at: SheetItem; moved: boolean } | null>(null);
  const claimed = useRef(false);
  const touch0 = useRef({ x: 0, y: 0 });
  const latest = useRef(items); latest.current = items;
  type Ev = { nativeEvent: { locationX: number; locationY: number; pageX: number; pageY: number } };
  const loc = (e: Ev) => ({ x: e.nativeEvent.locationX / s, y: e.nativeEvent.locationY / s });
  const hitAt = (p: { x: number; y: number }): { it: SheetItem; mode: 'move' | 'resize' | 'rotate' | 'select' } | null => {
    const sel = items.find((i) => i.id === selectedId);
    if (sel) {
      const r = rect(sel);
      if (!(sel.kind === 'group' && sel.autoSize) && Math.hypot(p.x - (r.left + r.width), p.y - (r.top + r.height)) < 26) return { it: sel, mode: 'resize' };
      if (Math.hypot(p.x - (r.left + r.width / 2), p.y - (r.top - 30)) < 26) return { it: sel, mode: 'rotate' };
    }
    const hit = [...items].reverse().find((i) => { const r = rect(i); return p.x >= r.left && p.x <= r.left + r.width && p.y >= r.top && p.y <= r.top + r.height; });
    return hit ? { it: hit, mode: flow ? 'select' : 'move' } : null;
  };
  const onStart = (e: Ev) => { const h = editable ? hitAt(loc(e)) : null; claimed.current = !!h; return !!h; };
  const onGrant = (e: Ev) => {
    const h = hitAt(loc(e)); if (!h) return;
    if (h.mode === 'move' || h.mode === 'select') onSelect?.(h.it.id);
    if (h.mode === 'select') return;
    g.current = { id: h.it.id, mode: h.mode, sx: e.nativeEvent.pageX, sy: e.nativeEvent.pageY, base: items, at: h.it, moved: false };
  };
  const onMove = (e: Ev) => {
    const d = g.current; if (!d) return;
    d.moved = true;
    if (d.mode === 'rotate') {
      const r = rect(d.at); const p = loc(e);
      let a = (Math.atan2(p.y - (r.top + r.height / 2), p.x - (r.left + r.width / 2)) * 180) / Math.PI + 90; a = Math.round(a / 5) * 5; if (a > 180) a -= 360;
      return onItems?.(setStyle(d.base, d.id, { rotate: a }), false);
    }
    const ddx = (e.nativeEvent.pageX - d.sx) / s, ddy = (e.nativeEvent.pageY - d.sy) / s, a = d.at;
    onItems?.(moveItem(d.base, d.id, d.mode === 'move' ? { x: a.x + ddx, y: a.y + ddy } : { w: a.w + ddx, h: a.h + ddy }, { snap }), false);
  };
  const onRelease = () => { if (g.current?.moved) onItems?.(latest.current, true); g.current = null; };
  const onTouchStart = (e: { nativeEvent: { pageX: number; pageY: number } }) => { touch0.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; };
  const onTouchEnd = (e: { nativeEvent: { pageX: number; pageY: number } }) => {
    const moved = Math.hypot(e.nativeEvent.pageX - touch0.current.x, e.nativeEvent.pageY - touch0.current.y) > 8;
    if (editable && !claimed.current && !moved) onSelect?.(null);   // toque em espaço vazio limpa a seleção
    claimed.current = false;
  };

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={frame}>
      <View style={{ width: '100%', height: H * s, overflow: editable ? 'visible' : 'hidden' }}
        onStartShouldSetResponder={onStart as never} onResponderTerminationRequest={() => false} onResponderGrant={onGrant as never} onResponderMove={onMove as never} onResponderRelease={onRelease} onResponderTerminate={onRelease}
        onTouchStart={onTouchStart as never} onTouchEnd={onTouchEnd as never}>
        <View style={[{ position: 'absolute', left: 0, top: 0, width: LW, height: flow ? ss.page?.h : H, transform: [{ scale: s }], transformOrigin: 'top left' }, flow ? flowStyle(ss) : null]}
          onLayout={flow && !ss.page?.h ? (e) => setFlowHeight(e.nativeEvent.layout.height) : undefined} pointerEvents={editable ? 'box-only' : 'auto'}>
          {items.map((it) => {
            const sel = editable && selectedId === it.id;
            const { w, h } = sheetItemSize(it);
            const [top, right, bottom, left] = it.style?.margin ?? [0, 0, 0, 0];
            const available = Math.max(1, track - left - right);
            const itemScale = grid && it.kind === 'group' ? Math.min(1, available / w) : 1;
            const tile = <Tile values={values} item={it} value={it.kind === 'field' ? values[it.key] : undefined} onChange={onValue} readOnly={readOnly} inert={editable} onHelp={onHelp} text={texts?.[it.id]} texts={texts} onText={onText} canEditLocked={canEditLocked} guides={editorGuides && { ...editorGuides, scale: s * itemScale }} />;
            const content = <>
              {itemScale < 1 ? <View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: [{ scale: itemScale }], transformOrigin: 'top left' }}>{tile}</View> : tile}
              <ItemOutline item={it} guides={editorGuides} />
              {sel && <>
                {!(it.kind === 'group' && it.autoSize) && <View style={{ position: 'absolute', right: -10, bottom: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: c.primary, borderWidth: 2, borderColor: c.surface }} />}
                <View style={{ position: 'absolute', left: '50%', top: -30, marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: c.tertiary, borderWidth: 2, borderColor: c.surface }} />
              </>}
            </>;
            const transform = it.style?.rotate ? [{ rotate: `${it.style.rotate}deg` }] : undefined;
            const zIndex = it.z ?? (sel ? 2 : 1);
            if (grid) {
              const width = it.fill ? available : Math.min(w, available), height = h * itemScale;
              return <View key={it.id} style={{ width: track, height: height + top + bottom, zIndex }} onLayout={editable ? (e) => {
                const { x, y } = e.nativeEvent.layout;
                bounds.current[it.id] = { left: x + left, top: y + top, width, height };
              } : undefined}><View style={{ width, height, marginLeft: left, marginTop: top, transform }}>{content}</View></View>;
            }
            const place: ViewStyle = flow ? { ...margins(it), flexGrow: it.fill ? 1 : 0 } : { position: 'absolute', left: it.x, top: it.y };
            return <View key={it.id} style={{ ...place, width: w, height: h, transform, zIndex }} onLayout={editable && flow ? (e) => {
              const { x, y, width, height } = e.nativeEvent.layout;
              bounds.current[it.id] = { left: x, top: y, width, height };
            } : undefined}>{content}</View>;
          })}
        </View>
      </View>
    </View>
  );
}
