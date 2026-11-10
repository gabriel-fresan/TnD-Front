import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, IconButton, Searchbar, Surface, Text, TextInput } from 'react-native-paper';
import { TABLE_COLORS } from '@td/theme';
import { Note, useApp } from '@td/core';
import { EmptyState, FormDialog, Select } from '../../components/ui';
import { useM3 } from '../../theme';

type Sort = 'manual' | 'recent' | 'created' | 'title';
const SORTS: { value: Sort; label: string }[] = [{ value: 'manual', label: 'Ordem manual' }, { value: 'recent', label: 'Mais recentes' }, { value: 'created', label: 'Criadas' }, { value: 'title', label: 'Título (A–Z)' }];

/** Notas organizáveis: pastas, tags, fixar, busca e ordem (manual com setas, recentes, criadas, título). */
export function NotesList({ tableId, channelId }: { tableId?: string; channelId?: string }) {
  const { c, accent } = useM3();
  const notes = useApp((s) => s.notes), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId);
  const { saveNote, deleteNote, togglePin, reorderNotes } = useApp.getState();
  const [scope, setScope] = useState('all'), [q, setQ] = useState(''), [folder, setFolder] = useState<string | null>(null), [tag, setTag] = useState<string | null>(null), [sort, setSort] = useState<Sort>('manual');
  const [edit, setEdit] = useState<Note | 'new' | null>(null);
  const [d, setD] = useState({ title: '', body: '', tableId: tableId ?? '', folder: '', tags: '', color: '' });
  const myTables = tables.filter((t) => t.members.some((m) => m.userId === meId));
  const base = useMemo(() => notes.filter((n) => n.ownerId === meId && (tableId ? n.tableId === tableId && (channelId ? (n.channelId ?? 'c-notes') === channelId : true) : scope === 'all' || (scope === 'free' ? !n.tableId : n.tableId === scope))), [notes, meId, tableId, channelId, scope]);
  const folders = useMemo(() => [...new Set(base.map((n) => n.folder).filter(Boolean) as string[])].sort(), [base]);
  const tags = useMemo(() => [...new Set(base.flatMap((n) => n.tags ?? []))].sort(), [base]);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return base.filter((x) => (!n || x.title.toLowerCase().includes(n) || x.body.toLowerCase().includes(n) || (x.tags ?? []).some((t) => t.toLowerCase().includes(n))) && (folder === null || (folder === '' ? !x.folder : x.folder === folder)) && (!tag || (x.tags ?? []).includes(tag)))
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (sort === 'title' ? a.title.localeCompare(b.title, 'pt-BR') : sort === 'recent' ? b.updatedAt - a.updatedAt : sort === 'created' ? b.createdAt - a.createdAt : a.order - b.order));
  }, [base, q, folder, tag, sort]);
  const open = (n: Note | 'new') => { setEdit(n); setD(n === 'new' ? { title: '', body: '', tableId: tableId ?? '', folder: folder ?? '', tags: tag ?? '', color: '' } : { title: n.title, body: n.body, tableId: n.tableId ?? '', folder: n.folder ?? '', tags: (n.tags ?? []).join(', '), color: n.color ?? '' }); };
  const move = (id: string, to: number) => { const ids = list.map((x) => x.id).filter((x) => x !== id); ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id); reorderNotes(ids); };
  const manual = sort === 'manual';
  return (
    <View style={{ gap: 12 }}>
      <Searchbar placeholder="Buscar notas" value={q} onChangeText={setQ} />
      <Select label="Ordem" value={sort} onChange={(v) => setSort(v as Sort)} options={SORTS} />
      {!tableId && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[['all', 'Todas'], ['free', 'Avulsas'], ...myTables.map((t) => [t.id, t.name])].map(([k, l]) => <Chip key={k} selected={scope === k} showSelectedCheck={false} onPress={() => setScope(k)}>{l}</Chip>)}
      </ScrollView>}
      {(folders.length > 0 || tags.length > 0) && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {folders.length > 0 && <Chip compact icon="folder-outline" selected={folder === null} showSelectedCheck={false} onPress={() => setFolder(null)}>Pastas</Chip>}
        {folders.map((f) => <Chip key={f} compact selected={folder === f} showSelectedCheck={false} onPress={() => setFolder(folder === f ? null : f)}>{f}</Chip>)}
        {tags.map((t) => <Chip key={t} compact selected={tag === t} showSelectedCheck={false} onPress={() => setTag(tag === t ? null : t)}>#{t}</Chip>)}
      </ScrollView>}
      {list.length === 0 ? <EmptyState title={base.length ? 'Nada encontrado' : 'Nenhuma nota'} body={base.length ? 'Tente outra busca.' : 'Anote ideias, pistas e planos de sessão.'} /> : list.map((n, i) => {
        const a = accent(n.id, n.color || undefined);
        return (
          <View key={n.id} style={{ borderRadius: 16, backgroundColor: a.container, padding: 14, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text variant="titleSmall" style={{ color: a.onContainer }} onPress={() => open(n)}>{n.pinned ? '📌 ' : ''}{n.title}</Text>
                {!!n.folder && <Text variant="labelSmall" style={{ color: a.onContainer, opacity: 0.7 }}>📁 {n.folder}</Text>}
              </View>
              <IconButton icon={n.pinned ? 'pin' : 'pin-outline'} size={18} iconColor={a.onContainer} accessibilityLabel={n.pinned ? `desafixar ${n.title}` : `fixar ${n.title}`} onPress={() => togglePin(n.id)} style={{ margin: 0 }} />
              {manual && !n.pinned && <><IconButton icon="arrow-up" size={18} iconColor={a.onContainer} disabled={i === 0} accessibilityLabel={`subir ${n.title}`} onPress={() => move(n.id, i - 1)} style={{ margin: 0 }} /><IconButton icon="arrow-down" size={18} iconColor={a.onContainer} disabled={i === list.length - 1} accessibilityLabel={`descer ${n.title}`} onPress={() => move(n.id, i + 1)} style={{ margin: 0 }} /></>}
            </View>
            <Text numberOfLines={4} style={{ color: a.onContainer, opacity: 0.85 }} onPress={() => open(n)}>{n.body}</Text>
            {(n.tags ?? []).length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>{n.tags.map((t) => <Chip key={t} compact onPress={() => setTag(t)}>#{t}</Chip>)}</View>}
          </View>
        );
      })}
      <Button mode="contained" icon="plus" onPress={() => open('new')}>Nova nota</Button>
      <FormDialog visible={edit !== null} title={edit === 'new' ? 'Nova nota' : 'Editar nota'} onDismiss={() => setEdit(null)}
        onSubmit={() => { saveNote({ id: edit && edit !== 'new' ? edit.id : undefined, tableId: d.tableId || null, channelId: tableId ? channelId ?? null : undefined, title: d.title || 'Sem título', body: d.body, folder: d.folder.trim(), tags: d.tags.split(',').map((t) => t.replace(/^#/, '').trim()).filter(Boolean), color: d.color }); setEdit(null); }}>
        <TextInput mode="outlined" label="Título" value={d.title} onChangeText={(v) => setD({ ...d, title: v })} />
        <TextInput mode="outlined" label="Pasta" value={d.folder} onChangeText={(v) => setD({ ...d, folder: v })} />
        <TextInput mode="outlined" label="Tags (separadas por vírgula)" value={d.tags} onChangeText={(v) => setD({ ...d, tags: v })} />
        {!tableId && <Select label="Mesa" value={d.tableId} onChange={(v) => setD({ ...d, tableId: v })} options={[{ value: '', label: 'Avulsa' }, ...myTables.map((t) => ({ value: t.id, label: t.name }))]} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Chip compact selected={!d.color} showSelectedCheck={false} onPress={() => setD({ ...d, color: '' })}>Auto</Chip>
          {TABLE_COLORS.map((col) => <View key={col} onTouchEnd={() => setD({ ...d, color: col })} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: col, borderWidth: d.color === col ? 3 : 1, borderColor: d.color === col ? c.onSurface : c.outlineVariant }} />)}
        </View>
        <TextInput mode="outlined" label="Texto" multiline numberOfLines={8} value={d.body} onChangeText={(v) => setD({ ...d, body: v })} />
        {edit && edit !== 'new' && <Button textColor="red" onPress={() => { deleteNote(edit.id); setEdit(null); }}>Excluir nota</Button>}
      </FormDialog>
    </View>
  );
}
