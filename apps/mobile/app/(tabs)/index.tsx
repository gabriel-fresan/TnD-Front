import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Pressable, View as RNView } from 'react-native';
import { Appbar, Button, Icon, IconButton, Surface, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { audienceMembers, friendsOf, isGm, isMember, nextOccurrence, useApp, userName, joinTable, remoteEnabled } from '@td/core';
import { AvatarStack, Cover, EmptyState, FormDialog, Grid, Screen, Section, Select, UserAvatar, SegmentedButtons } from '../../src/components/ui';
import { useM3 } from '../../src/theme';

export default function Tables() {
  const router = useRouter(); const { c, accent } = useM3();
  const tables = useApp((s) => s.tables), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId), users = useApp((s) => s.users);
  const { createTable, respondInvite, togglePinTable } = useApp.getState();
  const pinned = useApp((s) => s.users.find((u) => u.id === meId)?.pinnedTables ?? []), events = useApp((s) => s.events), fr = useApp((s) => s.friendships);
  const mine = useMemo(() => tables.filter((t) => isMember(t, meId)).sort((a, b) => Number(pinned.includes(b.id)) - Number(pinned.includes(a.id))), [tables, meId, pinned]);
  const upcoming = useMemo(() => events.filter((e) => audienceMembers(tables.find((t) => t.id === e.tableId), e).includes(meId)).map((ev) => ({ ev, at: nextOccurrence(ev, Date.now()) })).filter((x) => x.at).sort((a, b) => a.at! - b.at!).slice(0, 3), [events, tables, meId]);
  const invites = useMemo(() => tables.filter((t) => t.invites.some((i) => i.userId === meId && i.status === 'pending')), [tables, meId]);
  const [dlg, setDlg] = useState<'new' | 'join' | null>(null);
  const [f, setF] = useState({ name: '', description: '', systemId: '' });
  const [code, setCode] = useState(''); const [err, setErr] = useState('');
  const sysName = (id: string | null) => systems.find((s) => s.id === id)?.name ?? 'Sem sistema';
  const next = upcoming[0];
  const when = (t: number) => new Date(t).toLocaleString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <Screen title="Início" actions={<><Appbar.Action icon="calendar-month-outline" accessibilityLabel="calendário" onPress={() => router.push('/calendar' as never)} /><Appbar.Action icon="key-variant" accessibilityLabel="entrar com código" onPress={() => { setErr(''); setDlg('join'); }} /></>} fab={{ label: 'Nova mesa', onPress: () => setDlg('new') }}>
      {invites.map((t) => (
        <Surface key={t.id} elevation={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: c.tertiaryContainer }}>
          <UserAvatar id={t.gmId} size={40} />
          <Text variant="bodyMedium" style={{ flex: 1, color: c.onTertiaryContainer }}><Text style={{ fontWeight: 'bold' }}>{userName(users, t.gmId)}</Text> convidou você para <Text style={{ fontWeight: 'bold' }}>{t.name}</Text></Text>
          <View style={{ gap: 2 }}><Button compact mode="contained" onPress={() => respondInvite(t.id, true)}>Aceitar</Button><Button compact onPress={() => respondInvite(t.id, false)}>Recusar</Button></View>
        </Surface>
      ))}
      {next && (
        <Pressable accessibilityRole="button" accessibilityLabel={`próxima sessão: ${next.ev.title}`} onPress={() => router.push(`/tables/${next.ev.tableId}`)}>
          <Surface elevation={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: c.primaryContainer }}>
            <Icon source="calendar-clock" size={26} color={c.onPrimaryContainer} />
            <View style={{ flex: 1, minWidth: 0 }}><Text variant="labelSmall" style={{ color: c.onPrimaryContainer, opacity: 0.8 }}>PRÓXIMA SESSÃO</Text><Text variant="titleMedium" numberOfLines={1} style={{ color: c.onPrimaryContainer }}>{next.ev.title}</Text><Text variant="bodySmall" numberOfLines={1} style={{ color: c.onPrimaryContainer, opacity: 0.8 }}>{when(next.at!)}</Text></View>
            <Icon source="chevron-right" size={22} color={c.onPrimaryContainer} />
          </Surface>
        </Pressable>
      )}
      {mine.length === 0 ? <EmptyState title="Nenhuma mesa ainda" body="Crie a sua como mestre ou entre com o código de um convite." /> : (
        <View style={{ gap: 10 }}>
          <Text variant="titleSmall" style={{ marginLeft: 4, opacity: 0.7 }}>Suas mesas</Text>
          {mine.map((t) => (
            <Surface key={t.id} elevation={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 10, borderRadius: 20, backgroundColor: c.surfaceContainer }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`abrir ${t.name}`} onPress={() => router.push(`/tables/${t.id}`)} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 56, height: 56, borderRadius: 16, overflow: 'hidden' }}><Cover seed={t.id} banner={t.banner} accentColor={t.color} height={56} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="titleMedium" numberOfLines={1}>{t.name}</Text>
                  <Text variant="bodySmall" numberOfLines={1} style={{ opacity: 0.7 }}>{isGm(t, meId) ? 'Mestre' : 'Jogador'} · {sysName(t.systemId)} · {t.members.length} {t.members.length === 1 ? 'membro' : 'membros'}</Text>
                </View>
              </Pressable>
              <IconButton icon={pinned.includes(t.id) ? 'pin' : 'pin-outline'} size={20} accessibilityLabel={pinned.includes(t.id) ? 'desafixar mesa' : 'fixar mesa'} onPress={() => togglePinTable(t.id)} style={{ margin: 0 }} />
            </Surface>
          ))}
        </View>
      )}
      <FormDialog visible={dlg === 'new'} title="Nova mesa" onDismiss={() => setDlg(null)} submitLabel="Criar" disabled={!f.name.trim()}
        onSubmit={() => { const id = createTable({ name: f.name.trim(), description: f.description, systemId: f.systemId || null }); setDlg(null); setF({ name: '', description: '', systemId: '' }); router.push(`/tables/${id}`); }}>
        <TextInput mode="outlined" label="Nome" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <TextInput mode="outlined" label="Descrição" multiline numberOfLines={2} value={f.description} onChangeText={(v) => setF({ ...f, description: v })} />
        <Select label="Sistema" value={f.systemId} onChange={(v) => setF({ ...f, systemId: v })} options={[{ value: '', label: '(escolher depois)' }, ...systems.filter((s) => s.published).map((s) => ({ value: s.id, label: s.name }))]} />
      </FormDialog>
      <FormDialog visible={dlg === 'join'} title="Entrar com código" submitLabel="Entrar" onDismiss={() => setDlg(null)}
        onSubmit={() => { void joinTable(code).then((id) => { if (id) { setDlg(null); setCode(''); router.push(`/tables/${id}`); } else setErr(remoteEnabled() ? 'Código inválido.' : 'Código não encontrado neste dispositivo (requer servidor para mesas de outros).'); }).catch(() => setErr('Sem conexão com o servidor.')); }}>
        <TextInput mode="outlined" label="Código de convite" autoCapitalize="characters" value={code} onChangeText={setCode} error={!!err} />
        {!!err && <Text style={{ color: 'red' }}>{err}</Text>}
      </FormDialog>
    </Screen>
  );
}
