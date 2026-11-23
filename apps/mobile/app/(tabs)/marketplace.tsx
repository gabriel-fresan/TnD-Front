import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput as RNInput, View } from 'react-native';
import { Button, Icon, IconButton, Menu, Snackbar, Surface, Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { countFields, isGm, libraryMapData, normMap, useApp, useMapStore, userName } from '@td/core';
import { BottomSheet, Choice, Cover, EmptyState, Screen, Tabs, UserAvatar } from '../../src/components/ui';
import { useM3 } from '../../src/theme';

type Kind = 'all' | 'systems' | 'sheets' | 'maps';
type Item = { id: string; kind: Exclude<Kind, 'all'>; name: string; summary: string; tags: string[]; authorId: string; at: number; systemId?: string | null; mine: boolean; used: boolean };
const KIND_LABEL = { systems: 'Sistema', sheets: 'Ficha', maps: 'Mapa' } as const;
const KIND_ICON = { systems: 'book-open-variant', sheets: 'card-account-details-outline', maps: 'map-outline' } as const;
const SHELF = { systems: 'Sistemas', sheets: 'Fichas', maps: 'Mapas' } as const;

/** Explorar: mesma estrutura do Marketplace da web (busca, abas por tipo, filtros, prateleiras e cards iguais). */
export default function Explore() {
  const router = useRouter(); const { c } = useM3();
  const systems = useApp((s) => s.systems), users = useApp((s) => s.users), tables = useApp((s) => s.tables), pages = useApp((s) => s.pages), meId = useApp((s) => s.meId);
  const sheets = useApp((s) => s.savedSheets), maps = useApp((s) => s.savedMaps), mapData = useMapStore((s) => s.maps);
  const { setTableSystem, importPublishedSheet, importPublishedMap } = useApp.getState();
  const [kind, setKind] = useState<Kind>('all'); const [q, setQ] = useState(''); const [scope, setScope] = useState('all'); const [sort, setSort] = useState('recent');
  const [tags, setTags] = useState<string[]>([]); const [tagQ, setTagQ] = useState(''); const [filters, setFilters] = useState(false); const [shown, setShown] = useState(12);
  const [menu, setMenu] = useState<string | null>(null); const [toast, setToast] = useState<{ msg: string; to?: string } | null>(null);
  const gmTables = tables.filter((t) => isGm(t, meId));
  const usedIds = useMemo(() => new Set(tables.filter((t) => t.members.some((m) => m.userId === meId)).map((t) => t.systemId)), [tables, meId]);

  const all = useMemo<Item[]>(() => [
    ...systems.filter((s) => s.published).map((s): Item => ({ id: s.id, kind: 'systems', name: s.name, summary: s.summary, tags: s.tags ?? [], authorId: s.authorId, at: s.updatedAt, mine: s.authorId === meId, used: usedIds.has(s.id) })),
    ...sheets.filter((s) => s.published).map((s): Item => ({ id: s.id, kind: 'sheets', name: s.name, summary: s.summary ?? '', tags: s.tags ?? [], authorId: s.ownerId, at: s.updatedAt, mine: s.ownerId === meId, used: false })),
    ...maps.filter((s) => s.published).map((s): Item => ({ id: s.id, kind: 'maps', name: s.name, summary: s.summary ?? '', tags: s.tags ?? [], authorId: s.ownerId, at: s.updatedAt, systemId: s.systemId, mine: s.ownerId === meId, used: false })),
  ], [systems, sheets, maps, meId, usedIds]);
  const ofKind = kind === 'all' ? all : all.filter((i) => i.kind === kind);
  const count = (k: Kind) => (k === 'all' ? all.length : all.filter((i) => i.kind === k).length);
  const filtered = !!(q || scope !== 'all' || tags.length);
  const tagCounts = useMemo(() => { const m = new Map<string, number>(); ofKind.forEach((i) => i.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1))); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [ofKind]);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const r = ofKind.filter((i) => (!ql || `${i.name} ${i.summary} ${i.tags.join(' ')} ${userName(users, i.authorId)}`.toLowerCase().includes(ql))
      && (scope === 'all' || (scope === 'mine' ? i.mine : scope === 'others' ? !i.mine : i.used)) && tags.every((t) => i.tags.includes(t)));
    return r.sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.at - a.at));
  }, [ofKind, q, scope, tags, sort, users]);
  const reset = () => { setQ(''); setScope('all'); setTags([]); setShown(12); };
  const toggleTag = (t: string) => { setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t])); setShown(12); };
  const nFilters = (scope !== 'all' ? 1 : 0) + tags.length + (sort !== 'recent' ? 1 : 0);

  const meta = (i: Item) => {
    if (i.kind === 'systems') { const s = systems.find((x) => x.id === i.id)!; const n = pages.filter((p) => p.scope.kind === 'system' && p.scope.id === i.id && p.status === 'published').length; return `${n} página${n === 1 ? '' : 's'} · ${countFields(s.template)} campos`; }
    if (i.kind === 'sheets') return `${countFields(sheets.find((x) => x.id === i.id)!.template)} campos`;
    const d = normMap(mapData[`lib/${i.id}`] ?? libraryMapData[i.id]); return `${d.tokens.length} tokens · ${d.walls.length + d.strokes.length} traços`;
  };
  const link = (i: Item) => (i.kind === 'systems' ? `/systems/${i.id}` : i.mine ? (i.kind === 'maps' ? `/maps/${i.id}` : `/sheets/${i.id}`) : '');
  const importIt = (i: Item) => {
    if (i.kind === 'sheets') { const id = importPublishedSheet(i.id); if (id) setToast({ msg: `“${i.name}” foi para as suas fichas`, to: `/sheets/${id}` }); }
    else { const id = importPublishedMap(i.id); if (id) setToast({ msg: `“${i.name}” foi para os seus mapas`, to: `/maps/${id}` }); }
  };
  const open = (i: Item) => { const to = link(i); if (to) router.push(to as never); else importIt(i); };
  const action = (i: Item) => i.kind === 'systems' ? (
    <Menu visible={menu === i.id} onDismiss={() => setMenu(null)} anchor={<Button compact mode="contained-tonal" disabled={!gmTables.length} onPress={() => setMenu(i.id)}>Usar</Button>}>
      {gmTables.map((t) => <Menu.Item key={t.id} title={t.name} leadingIcon={t.systemId === i.id ? 'check' : undefined} onPress={() => { setTableSystem(t.id, i.id); setMenu(null); router.push(`/tables/${t.id}`); }} />)}
    </Menu>
  ) : i.mine ? <Button compact mode="contained-tonal" onPress={() => open(i)}>Abrir</Button> : <Button compact mode="contained-tonal" onPress={() => importIt(i)}>Copiar</Button>;

  const card = (i: Item, w?: number) => (
    <Surface key={`${i.kind}-${i.id}`} elevation={0} style={{ width: w, borderRadius: 20, overflow: 'hidden', backgroundColor: c.surfaceContainerLow }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`abrir ${i.name}`} onPress={() => open(i)}>
        <Cover seed={i.id} height={84}>
          <View style={{ position: 'absolute', left: 10, top: 10, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center' }}><Icon source={KIND_ICON[i.kind]} size={16} color="#fff" /></View>
        </Cover>
        <View style={{ padding: 12, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="titleSmall" numberOfLines={1} style={{ flex: 1 }}>{i.name}</Text>
            {kind === 'all' && <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: c.secondaryContainer, justifyContent: 'center' }}><Text variant="labelSmall" style={{ color: c.onSecondaryContainer }}>{KIND_LABEL[i.kind]}</Text></View>}
          </View>
          <Text variant="bodySmall" numberOfLines={2} style={{ opacity: 0.75, minHeight: 34 }}>{i.summary || 'Sem resumo.'}</Text>
          <Text variant="labelSmall" style={{ opacity: 0.6 }}>{meta(i)}</Text>
          {i.tags.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>{i.tags.slice(0, 3).map((t) => <Pressable key={t} onPress={() => toggleTag(t)} style={{ paddingHorizontal: 10, height: 24, borderRadius: 8, borderWidth: 1, borderColor: c.outlineVariant, justifyContent: 'center' }}><Text variant="labelSmall">{t}</Text></Pressable>)}</View>}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 12 }}>
        <UserAvatar id={i.authorId} size={24} /><Text variant="labelSmall" numberOfLines={1} style={{ flex: 1 }}>{userName(users, i.authorId)}</Text>
        <Text variant="labelSmall" style={{ opacity: 0.6 }}>Grátis</Text>{action(i)}
      </View>
    </Surface>
  );
  const shelf = (k: Exclude<Kind, 'all'>) => {
    const items = all.filter((i) => i.kind === k).sort((a, b) => b.at - a.at); if (!items.length) return null;
    return (
      <View key={k} style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text variant="titleMedium" style={{ flex: 1 }}>{SHELF[k]}</Text><Button compact onPress={() => { setKind(k); setTags([]); }}>Ver todos ({items.length})</Button></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>{items.slice(0, 12).map((i) => card(i, 250))}</ScrollView>
      </View>
    );
  };
  const tagsShown = [...tagCounts.filter(([t]) => tags.includes(t)), ...tagCounts.filter(([t]) => !tags.includes(t) && t.toLowerCase().includes(tagQ.toLowerCase()))].slice(0, 30);
  const chip = (on: boolean, label: string, onPress: () => void) => <Pressable key={label} onPress={onPress} style={{ paddingHorizontal: 12, height: 32, borderRadius: 10, justifyContent: 'center', backgroundColor: on ? c.secondaryContainer : 'transparent', borderWidth: on ? 0 : 1, borderColor: c.outlineVariant }}><Text variant="labelMedium" style={{ color: on ? c.onSecondaryContainer : c.onSurface }}>{label}</Text></Pressable>;

  return (
    <Screen title="Explorar" subtitle="Sistemas, fichas e mapas da comunidade">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 48, borderRadius: 24, backgroundColor: c.surfaceContainerHigh }}>
          <Icon source="magnify" size={20} color={c.onSurfaceVariant} />
          <RNInput value={q} onChangeText={(v: string) => { setQ(v); setShown(12); }} placeholder="Buscar por nome, etiqueta ou autor" placeholderTextColor={c.onSurfaceVariant} style={{ flex: 1, color: c.onSurface, fontSize: 15, outlineStyle: 'none' } as never} accessibilityLabel="buscar" />
          {!!q && <IconButton icon="close" size={18} accessibilityLabel="limpar busca" onPress={() => setQ('')} style={{ margin: 0 }} />}
        </View>
        <IconButton icon="tune-variant" mode={nFilters ? 'contained-tonal' : 'outlined'} accessibilityLabel="filtros" onPress={() => setFilters(true)} />
      </View>
      <View style={{ marginHorizontal: -16 }}>
        <Tabs scroll value={kind} onChange={(v) => { setKind(v as Kind); setTags([]); setShown(12); }} tabs={([['all', 'Tudo'], ['systems', 'Sistemas'], ['sheets', 'Fichas'], ['maps', 'Mapas']] as const).map(([v, l]) => ({ value: v, label: `${l} · ${count(v)}` }))} />
      </View>
      {filtered && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <Text variant="bodySmall" style={{ opacity: 0.7 }}>{list.length} resultado{list.length === 1 ? '' : 's'}</Text>
          {tags.map((t) => chip(true, `${t} ✕`, () => toggleTag(t)))}
          <Button compact onPress={reset}>Limpar</Button>
        </View>
      )}
      {kind === 'all' && !filtered ? (all.length === 0 ? <EmptyState title="Explorar vazio" body="Publique um sistema, ficha ou mapa pela aba Criar." /> : <>{shelf('systems')}{shelf('sheets')}{shelf('maps')}</>)
        : list.length === 0 ? <EmptyState title="Nada encontrado" body={filtered ? 'Nada combina com esses filtros.' : 'Publique o seu pela aba Criar.'} action={filtered ? <Button onClick={reset}>Limpar filtros</Button> : undefined} />
        : <View style={{ gap: 12 }}>{list.slice(0, shown).map((i) => card(i))}{list.length > shown && <Button mode="outlined" onPress={() => setShown(shown + 12)}>Mostrar mais ({list.length - shown})</Button>}</View>}

      <BottomSheet visible={filters} onDismiss={() => setFilters(false)} title="Filtros">
        <View style={{ gap: 6 }}><Text variant="titleSmall">Origem</Text>
          <Choice value={scope} onChange={(v) => { setScope(v); setShown(12); }} options={[{ value: 'all', label: 'Todos' }, { value: 'others', label: 'Da comunidade' }, { value: 'mine', label: 'Meus' }, ...(kind === 'systems' || kind === 'all' ? [{ value: 'used', label: 'Em uso' }] : [])]} /></View>
        <View style={{ gap: 6 }}><Text variant="titleSmall">Ordenar</Text>
          <Choice value={sort} onChange={setSort} options={[{ value: 'recent', label: 'Mais recentes' }, { value: 'name', label: 'Nome (A–Z)' }]} /></View>
        <View style={{ gap: 6 }}><Text variant="titleSmall">Etiquetas{tags.length > 0 ? ` · ${tags.length} ativas` : ''}</Text>
          <View style={{ height: 40, borderRadius: 12, backgroundColor: c.surfaceContainerHigh, paddingHorizontal: 12, justifyContent: 'center' }}>
            <RNInput value={tagQ} onChangeText={setTagQ} placeholder="Procurar etiqueta" placeholderTextColor={c.onSurfaceVariant} style={{ color: c.onSurface, outlineStyle: 'none' } as never} accessibilityLabel="procurar etiqueta" />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{tagsShown.map(([t, n]) => chip(tags.includes(t), `${t} · ${n}`, () => toggleTag(t)))}{tagCounts.length === 0 && <Text variant="bodySmall" style={{ opacity: 0.7 }}>Nenhuma etiqueta aqui.</Text>}</View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}><Button style={{ flex: 1 }} onPress={() => { reset(); setSort('recent'); }}>Limpar</Button><Button mode="contained" style={{ flex: 1 }} onPress={() => setFilters(false)}>Ver {list.length}</Button></View>
      </BottomSheet>
      <Snackbar visible={!!toast} onDismiss={() => setToast(null)} duration={5000} action={toast?.to ? { label: 'Abrir', onPress: () => { router.push(toast.to as never); setToast(null); } } : undefined}>{toast?.msg ?? ''}</Snackbar>
    </Screen>
  );
}
