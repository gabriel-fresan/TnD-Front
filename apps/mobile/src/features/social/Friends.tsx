import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Divider, Icon, IconButton, Surface, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { friendsOf, isMember, useApp, friendRequest } from '@td/core';
import { EmptyState, Section, UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';

const MSG = { ok: 'Pedido enviado.', accepted: 'Vocês agora são amigos!', unknown: 'Não encontrei ninguém com esse identificador.', self: 'Esse é o seu próprio identificador.', exists: 'Já existe um pedido ou amizade com essa pessoa.' } as const;

/** Social → Amigos: seu @, adicionar por identificador, pedidos, sugestões das mesas e lista de amigos. */
export function Friends() {
  const { c } = useM3(); const router = useRouter();
  const meId = useApp((s) => s.meId), users = useApp((s) => s.users), fr = useApp((s) => s.friendships), tables = useApp((s) => s.tables);
  const { respondFriend, removeFriend, openDm } = useApp.getState();
  const me = users.find((u) => u.id === meId)!;
  const { friends, incoming, outgoing } = useMemo(() => friendsOf(fr, meId), [fr, meId]);
  const [q, setQ] = useState(''); const [msg, setMsg] = useState('');
  const user = (id: string) => users.find((u) => u.id === id);
  const related = new Set(fr.flatMap((f) => [f.from, f.to]));
  const suggestions = useMemo(() => [...new Set(tables.filter((t) => isMember(t, meId)).flatMap((t) => t.members.map((m) => m.userId)))].filter((id) => id !== meId && !related.has(id)), [tables, meId, fr]);
  const send = (key: string) => { void friendRequest(key).then((r) => { setMsg(MSG[r]); if (r === 'ok' || r === 'accepted') setQ(''); }).catch(() => setMsg('Sem conexão com o servidor.')); };
  const row = (id: string, actions: React.ReactNode) => (
    <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
      <UserAvatar id={id} size={40} /><View style={{ flex: 1 }}><Text variant="titleSmall">{user(id)?.displayName || user(id)?.name}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>@{user(id)?.handle}</Text></View>{actions}
    </View>
  );
  return (
    <View style={{ gap: 16 }}>
      <Surface elevation={0} style={{ borderRadius: 20, padding: 12, gap: 8, backgroundColor: c.surfaceContainerLow }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="labelMedium" style={{ opacity: 0.7 }}>Seu identificador</Text>
          <Text variant="titleSmall" style={{ color: c.primary }}>@{me.handle}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 48, borderRadius: 24, paddingLeft: 16, paddingRight: 4, backgroundColor: c.surfaceContainerHigh }}>
          <Text style={{ opacity: 0.6 }}>@</Text>
          <TextInput dense mode="flat" placeholder="Adicionar amigo" autoCapitalize="none" value={q} onChangeText={setQ} onSubmitEditing={() => q.trim() && send(q)} underlineStyle={{ display: 'none' }} style={{ flex: 1, backgroundColor: 'transparent', height: 44 }} />
          <IconButton icon="account-plus-outline" mode="contained" size={20} disabled={!q.trim()} accessibilityLabel="enviar pedido" onPress={() => send(q)} />
        </View>
        {!!msg && <Text variant="bodySmall" style={{ color: c.onSurfaceVariant }}>{msg}</Text>}
      </Surface>
      {incoming.length > 0 && <Section title={`Pedidos (${incoming.length})`}>{incoming.map((f) => row(f.from, <View style={{ flexDirection: 'row' }}><IconButton icon="close" accessibilityLabel="recusar" onPress={() => respondFriend(f.id, false)} /><IconButton icon="check" mode="contained" accessibilityLabel="aceitar" onPress={() => respondFriend(f.id, true)} /></View>))}</Section>}
      {outgoing.length > 0 && <Text variant="bodySmall" style={{ opacity: 0.7 }}>Enviados: {outgoing.map((f) => user(f.to)?.displayName || user(f.to)?.name).join(', ')} · <Text variant="bodySmall" style={{ color: c.primary }} onPress={() => outgoing.forEach((f) => respondFriend(f.id, false))}>cancelar</Text></Text>}
      <Section title={`Amigos (${friends.length})`}>
        {friends.length === 0 ? <EmptyState title="Você ainda não tem amigos" body="Envie um pedido usando o identificador de alguém." /> : friends.map((id, i) => <View key={id}>{i > 0 && <Divider />}{row(id, <View style={{ flexDirection: 'row' }}><IconButton icon="message-outline" accessibilityLabel="conversar" onPress={() => router.push(`/chats/${openDm(id)}`)} /><IconButton icon="account-remove-outline" accessibilityLabel="remover amigo" onPress={() => removeFriend(id)} /></View>)}</View>)}
      </Section>
      {suggestions.length > 0 && (
        <Section title="Pessoas das suas mesas">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {suggestions.slice(0, 6).map((id) => (
              <Pressable key={id} onPress={() => send(user(id)!.handle ?? id)} accessibilityRole="button" accessibilityLabel={`adicionar ${user(id)?.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, height: 36, borderRadius: 18, backgroundColor: c.surfaceContainerHigh }}>
                <UserAvatar id={id} size={28} /><Text variant="labelMedium">{user(id)?.displayName || user(id)?.name}</Text><Icon source="plus" size={16} color={c.primary} />
              </Pressable>
            ))}
          </View>
        </Section>
      )}
    </View>
  );
}
