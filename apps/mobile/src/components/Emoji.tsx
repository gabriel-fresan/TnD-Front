import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { Chip, IconButton, Modal, Portal, Searchbar, Text } from 'react-native-paper';
import { EmojiGroup, ID, STANDARD_EMOJIS, UsableItem, loadEmojis, searchEmojis, resolveEmoji, splitEmoji, usableLibrary, useApp } from '@td/core';
import { useM3 } from '../theme';

export function useLibCtx() {
  const systems = useApp((s) => s.systems), tables = useApp((s) => s.tables), users = useApp((s) => s.users), characters = useApp((s) => s.characters);
  return useMemo(() => ({ systems, tables, users, characters }), [systems, tables, users, characters]);
}

export function EmojiGlyph({ u, size = 22 }: { u: UsableItem; size?: number }) {
  return u.item.glyph ? <Text style={{ fontSize: size, lineHeight: size + 4 }}>{u.item.glyph}</Text> : <Image source={{ uri: u.item.uri }} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel={`:${u.item.code}:`} />;
}

/** Texto com :atalhos: trocados pelos emojis do autor. Devolve nós inline (use dentro de <Text>). */
export function EmojiText({ text, tableId, authorId }: { text: string; tableId: ID | null; authorId: ID }) {
  const ctx = useLibCtx();
  const toks = splitEmoji(text);
  return <>{toks.map((t, i) => {
    if (t.t === 'text') return t.v;
    const u = resolveEmoji(ctx, tableId, authorId, t.code);
    return u ? (u.item.glyph ? <Text key={i} style={{ fontSize: 20 }}>{u.item.glyph}</Text> : <Image key={i} source={{ uri: u.item.uri }} style={{ width: 22, height: 22 }} />) : `:${t.code}:`;
  })}</>;
}

const SRC = { table: 'Mesa', system: 'Sistema', personal: 'Meus' } as const;

export function EmojiPicker({ tableId, onPick, disabled }: { tableId: ID | null; onPick: (text: string) => void; disabled?: boolean }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId); const ctx = useLibCtx();
  const [open, setOpen] = useState(false), [tab, setTab] = useState('Padrão'), [q, setQ] = useState('');
  const lib = useMemo(() => usableLibrary(ctx, tableId, meId, 'emoji'), [ctx, tableId, meId]);
  const tabs = ['Padrão', ...(['table', 'system', 'personal'] as const).filter((k) => lib.some((u) => u.source === k)).map((k) => SRC[k])];
  const cur = tabs.includes(tab) ? tab : 'Padrão';
  const items = cur === 'Padrão' ? [] : lib.filter((u) => SRC[u.source] === cur && (!q || u.item.code.includes(q.toLowerCase()) || u.item.name.toLowerCase().includes(q.toLowerCase())));
  const pick = (t: string) => { onPick(t); setOpen(false); };
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null), [cat, setCat] = useState(0), [qs, setQs] = useState('');
  useEffect(() => { if (open && !groups) void loadEmojis().then(setGroups).catch(() => undefined); }, [open, groups]);
  const found = useMemo(() => (groups && qs.trim() ? searchEmojis(groups, qs, 160) : null), [groups, qs]);
  return (
    <>
      <IconButton icon="emoticon-happy-outline" accessibilityLabel="emojis" disabled={disabled} onPress={() => setOpen(true)} />
      <Portal>
        <Modal visible={open} onDismiss={() => setOpen(false)} contentContainerStyle={{ backgroundColor: c.surfaceContainerHigh, marginHorizontal: 12, borderRadius: 28, padding: 12, maxHeight: '70%' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>{tabs.map((t) => <Chip key={t} selected={cur === t} showSelectedCheck={false} onPress={() => setTab(t)}>{t}</Chip>)}</ScrollView>
          {cur === 'Padrão' && <Searchbar placeholder="Buscar emoji (ex.: coração, gato)" value={qs} onChangeText={setQs} style={{ marginBottom: 8, height: 44 }} />}
          {cur === 'Padrão' && groups && !found && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 6 }} contentContainerStyle={{ gap: 4 }}>{groups.map((g, i) => <Pressable key={g.key} accessibilityLabel={g.name} onPress={() => setCat(i)} style={{ padding: 6, borderBottomWidth: 2, borderBottomColor: cat === i ? c.primary : 'transparent', opacity: cat === i ? 1 : 0.55 }}><Text style={{ fontSize: 20 }}>{g.icon}</Text></Pressable>)}</ScrollView>}
          {cur !== 'Padrão' && <Searchbar placeholder="Buscar pelo atalho" value={q} onChangeText={setQ} style={{ marginBottom: 8, height: 44 }} />}
          <ScrollView>
            {cur === 'Padrão' ? (groups ? (
              <View><Text variant="labelMedium" style={{ opacity: 0.7 }}>{found ? `${found.length} resultado(s)` : groups[Math.min(cat, groups.length - 1)].name}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{(found ?? groups[Math.min(cat, groups.length - 1)].items).map((x) => <Pressable key={x.e} accessibilityLabel={`inserir ${x.label}`} onPress={() => pick(x.e)} style={{ padding: 6 }}><Text style={{ fontSize: 26 }}>{x.e}</Text></Pressable>)}{found?.length === 0 && <Text style={{ opacity: 0.7 }}>Nenhum emoji encontrado.</Text>}</View></View>
            ) : STANDARD_EMOJIS.map((g) => (
              <View key={g.name} style={{ marginBottom: 8 }}><Text variant="labelMedium" style={{ opacity: 0.7 }}>{g.name}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{g.items.map((e) => <Pressable key={e} accessibilityLabel={`inserir ${e}`} onPress={() => pick(e)} style={{ padding: 6 }}><Text style={{ fontSize: 26 }}>{e}</Text></Pressable>)}</View></View>
            ))            ) : <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {items.map((u) => <Pressable key={u.item.id} accessibilityLabel={`inserir :${u.item.code}:`} onPress={() => pick(`:${u.item.code}:`)} style={{ padding: 8 }}><EmojiGlyph u={u} size={30} /></Pressable>)}
              {items.length === 0 && <Text style={{ opacity: 0.7 }}>Nada por aqui.</Text>}
            </View>}
          </ScrollView>
        </Modal>
      </Portal>
    </>
  );
}
