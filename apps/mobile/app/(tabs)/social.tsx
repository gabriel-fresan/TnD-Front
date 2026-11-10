import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Chip, Divider, List, Surface, Text, TextInput } from 'react-native-paper';
import { useM3 } from '../../src/theme';
import { useRouter } from 'expo-router';
import { conversationTitle, friendsOf, isMember, messagePreview, shortWhen, useApp } from '@td/core';
import { Friends } from '../../src/features/social/Friends';
import { EmptyState, FormDialog, Monogram, Screen, Select, UserAvatar, SegmentedButtons } from '../../src/components/ui';

export default function Chats() {
  const router = useRouter();
  const convs = useApp((s) => s.conversations), tables = useApp((s) => s.tables), users = useApp((s) => s.users), messages = useApp((s) => s.messages), meId = useApp((s) => s.meId);
  const { openDm, createGroup } = useApp.getState();
  const [view, setView] = useState('chats'); const [dlg, setDlg] = useState(false); const [mode, setMode] = useState('dm');
  const [f, setF] = useState({ name: '', tableId: '', members: [] as string[], dm: '' });
  const lastOf = useMemo(() => { const m = new Map<string, (typeof messages)[number]>(); for (const x of messages) { const p = m.get(x.conversationId); if (!p || x.at >= p.at) m.set(x.conversationId, x); } return m; }, [messages]);
  // da conversa mais recente para a mais antiga
  const list = useMemo(() => convs.filter((c) => c.kind === 'table' ? isMember(tables.find((t) => t.id === c.tableId), meId) : c.memberIds.includes(meId)).sort((a, b) => (lastOf.get(b.id)?.at ?? 0) - (lastOf.get(a.id)?.at ?? 0)), [convs, tables, meId, lastOf]);
  const { c: col } = useM3();
  const fr = useApp((s) => s.friendships);
  const friendIds = useMemo(() => fr.filter((x) => x.status === 'accepted' && (x.from === meId || x.to === meId)).map((x) => (x.from === meId ? x.to : x.from)), [fr, meId]);
  const mates = new Set(tables.filter((t) => isMember(t, meId)).flatMap((t) => t.members.map((m) => m.userId)));
  const others = users.filter((u) => u.id !== meId && (friendIds.includes(u.id) || mates.has(u.id)));
  const label = { dm: 'Privada', group: 'Grupo', table: 'Mesa' } as const;
  const toggle = (id: string) => setF((x) => ({ ...x, members: x.members.includes(id) ? x.members.filter((m) => m !== id) : [...x.members, id] }));
  return (
    <Screen title="Social" large fab={view === 'chats' ? { label: 'Nova conversa', icon: 'message-plus-outline', onPress: () => setDlg(true) } : undefined}>
      <SegmentedButtons value={view} onValueChange={setView} buttons={[{ value: 'chats', label: 'Chats e grupos', icon: 'forum-outline' }, { value: 'friends', label: 'Amigos', icon: 'account-plus-outline', badge: friendsOf(fr, meId).incoming.length || undefined }]} />
      {view === 'friends' ? <Friends /> : null}
      {view === 'friends' ? null : list.length === 0 ? <EmptyState title="Sem conversas" body="Fale com alguém ou crie um grupo." /> : (
        <Surface elevation={0} style={{ borderRadius: 12, overflow: 'hidden' }}>
          {list.map((c, i) => {
            const l = lastOf.get(c.id); const other = c.kind === 'dm' ? c.memberIds.find((m) => m !== meId) : null;
            return (
              <View key={c.id}>
                {i > 0 && <Divider />}
                <List.Item title={conversationTitle(c, users, meId)} titleStyle={{ fontWeight: '500' }} description={`${c.kind === 'dm' ? '' : `${label[c.kind]} · `}${messagePreview(l, users, meId)}`} descriptionNumberOfLines={1}
                  left={() => <View style={{ justifyContent: 'center', marginLeft: 8 }}>{other ? <UserAvatar id={other} size={44} /> : <Monogram seed={c.id} label={c.name} size={44} />}</View>}
                  right={() => (l ? <Text variant="labelSmall" style={{ alignSelf: 'flex-start', marginTop: 6, color: col.onSurfaceVariant }}>{shortWhen(l.at)}</Text> : null)} onPress={() => router.push(`/chats/${c.id}`)} />
              </View>
            );
          })}
        </Surface>
      )}
      <FormDialog visible={dlg} title="Nova conversa" submitLabel="Criar" onDismiss={() => setDlg(false)} disabled={mode === 'dm' ? !f.dm : !f.name.trim() || !f.members.length}
        onSubmit={() => { const id = mode === 'dm' ? openDm(f.dm) : createGroup({ name: f.name.trim(), memberIds: f.members, tableId: f.tableId || null }); setDlg(false); setF({ name: '', tableId: '', members: [], dm: '' }); router.push(`/chats/${id}`); }}>
        <SegmentedButtons value={mode} onValueChange={setMode} buttons={[{ value: 'dm', label: 'Privada' }, { value: 'group', label: 'Grupo' }]} />
        {mode === 'dm' ? <Select label="Com" value={f.dm} onChange={(v) => setF({ ...f, dm: v })} options={others.map((u) => ({ value: u.id, label: u.name }))} /> : <>
          <TextInput mode="outlined" label="Nome do grupo" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{others.map((u) => <Chip key={u.id} selected={f.members.includes(u.id)} onPress={() => toggle(u.id)}>{u.name}</Chip>)}</View>
          <Select label="Mesa" value={f.tableId} onChange={(v) => setF({ ...f, tableId: v })} options={[{ value: '', label: 'Nenhuma' }, ...tables.filter((t) => isMember(t, meId)).map((t) => ({ value: t.id, label: t.name }))]} />
        </>}
      </FormDialog>
    </Screen>
  );
}
