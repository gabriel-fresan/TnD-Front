import { useMemo } from 'react';
import { View } from 'react-native';
import { Appbar, Divider, List, Surface, Text } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { can, groupedChannels, isMember, useApp } from '@td/core';
import { AvatarStack, Cover, Empty, Screen } from '../../../src/components/ui';
import { useM3 } from '../../../src/theme';
import { CHANNEL_ICON } from '../../../src/features/tables/channelIcons';

/** Canais da mesa, agrupados por categoria (a estrutura é editável em Configurações). */
export default function TableChannels() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter(); const { c, accent } = useM3();
  const table = useApp((s) => s.tables.find((x) => x.id === id)), meId = useApp((s) => s.meId), systems = useApp((s) => s.systems);
  const allChars = useApp((s) => s.characters), notes = useApp((s) => s.notes);
  const mine = useMemo(() => allChars.filter((x) => x.tableId === id && x.ownerId === meId && x.kind === 'pc'), [allChars, id, meId]);
  const myNotes = useMemo(() => notes.filter((n) => n.tableId === id && n.ownerId === meId).length, [notes, id, meId]);
  if (!table) return <Screen title="Mesa" back><Empty>Mesa não encontrada.</Empty></Screen>;
  if (!isMember(table, meId)) return <Screen title={table.name} back><Empty>Você não participa desta mesa.</Empty></Screen>;
  const groups = groupedChannels(table, meId);
  const admin = can(table, meId, 'table.manage') || can(table, meId, 'members.invite') || can(table, meId, 'members.manage') || can(table, meId, 'channels.manage');
  const a = accent(table.id, table.color);
  const notesChannel = groups.flatMap((g) => g.channels).find((ch) => ch.kind === 'notes');
  const go = (ch: string) => router.push({ pathname: '/tables/[id]/[channel]', params: { id, channel: ch } });
  return (
    <Screen title={table.name} back actions={admin ? <Appbar.Action icon="cog-outline" accessibilityLabel="configurações da mesa" onPress={() => router.push({ pathname: '/tables/[id]/settings', params: { id } })} /> : undefined}>
      <View style={{ borderRadius: 16, overflow: 'hidden' }}>
        <Cover seed={table.id} banner={table.banner} accentColor={table.color} height={110}><View style={{ flex: 1, padding: 16, justifyContent: 'flex-end', gap: 6 }}><Text variant="bodyMedium" style={{ color: table.banner?.uri ? '#fff' : a.onContainer }}>{systems.find((s) => s.id === table.systemId)?.name ?? 'Sem sistema'}</Text><AvatarStack ids={table.members.map((m) => m.userId)} /></View></Cover>
      </View>
      {/* acesso rápido: meus personagens e minhas notas nesta mesa */}
      {/* com um canal de notas visível, a contagem aparece nele (sem item repetido) */}
      {(mine.length > 0 || (myNotes > 0 && !notesChannel)) && (
        <View style={{ gap: 6 }}>
          <Text variant="titleSmall" style={{ marginLeft: 8, opacity: 0.7 }}>Meus nesta mesa</Text>
          <Surface elevation={0} style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: c.surfaceContainerLow }}>
            {mine.map((ch, i) => <View key={ch.id}>{i > 0 && <Divider />}<List.Item title={ch.name} description="Meu personagem" left={(p) => <List.Icon {...p} icon="account-outline" />} right={(p) => <List.Icon {...p} icon="chevron-right" />} onPress={() => router.push(`/characters/${ch.id}` as never)} /></View>)}
            {myNotes > 0 && !notesChannel && <View>{mine.length > 0 && <Divider />}<List.Item title={`Minhas notas (${myNotes})`} left={(p) => <List.Icon {...p} icon="note-text-outline" />} right={(p) => <List.Icon {...p} icon="chevron-right" />} onPress={() => router.push('/notes' as never)} /></View>}
          </Surface>
        </View>
      )}
      {groups.map((g) => (
        <View key={g.category.id} style={{ gap: 6 }}>
          <Text variant="titleSmall" style={{ marginLeft: 8, opacity: 0.7 }}>{g.category.name}</Text>
          <Surface elevation={0} style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: c.surfaceContainerLow }}>
            {g.channels.length === 0 && <Text style={{ padding: 16, opacity: 0.6 }}>Categoria vazia</Text>}
            {g.channels.map((ch, i) => (
              <View key={ch.id}>
                {i > 0 && <Divider style={{ marginLeft: 68 }} />}
                <List.Item title={ch.name} description={ch.description} left={() => <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.secondaryContainer, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginLeft: 12 }}><List.Icon icon={CHANNEL_ICON[ch.kind]} color={c.onSecondaryContainer} style={{ margin: 0 }} /></View>}
                  right={(p) => <View style={{ flexDirection: 'row', alignItems: 'center' }}>{ch.kind === 'notes' && myNotes > 0 && <View accessibilityLabel={`${myNotes} notas suas`} style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: c.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}><Text variant="labelSmall" style={{ color: c.onSecondaryContainer }}>{myNotes}</Text></View>}{ch.hidden && <List.Icon {...p} icon="eye-off-outline" />}{(ch.access?.view?.length || ch.access?.write?.length) ? <List.Icon {...p} icon="lock-outline" /> : null}<List.Icon {...p} icon="chevron-right" /></View>} onPress={() => go(ch.id)} />
              </View>
            ))}
          </Surface>
        </View>
      ))}
    </Screen>
  );
}
