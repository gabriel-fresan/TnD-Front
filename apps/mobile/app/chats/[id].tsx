import { useState } from 'react';
import { View } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { conversationTitle, useApp } from '@td/core';
import { Screen, UserAvatar } from '../../src/components/ui';
import { ChatThread } from '../../src/components/ChatThread';

export default function ChatScreen() {
  const router = useRouter();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const convs = useApp((s) => s.conversations), users = useApp((s) => s.users), meId = useApp((s) => s.meId), tables = useApp((s) => s.tables);
  const c = convs.find((x) => x.id === id);
  const [open, setOpen] = useState(false);
  const ids = !c ? [] : c.kind === 'table' ? (tables.find((t) => t.id === c.tableId)?.members.map((m) => m.userId) ?? []) : c.memberIds;
  return (
    <Screen title={c ? conversationTitle(c, users, meId) : 'Conversa'} subtitle={c && c.kind !== 'dm' ? `${ids.length} membros` : undefined} back scroll={false} padded={false}
      actions={c && c.kind !== 'dm' ? <Button compact icon="account-group-outline" onPress={() => setOpen(true)}>Membros</Button> : undefined}>
      <ChatThread conversationId={id} tableId={c?.tableId ?? null} />
      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)}>
          <Dialog.Title>Membros · {ids.length}</Dialog.Title>
          <Dialog.Content style={{ gap: 8 }}>
            {ids.map((u) => <View key={u} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><UserAvatar id={u} size={32} /><View><Text variant="bodyMedium">{users.find((x) => x.id === u)?.displayName || users.find((x) => x.id === u)?.name}{u === meId ? ' (você)' : ''}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>@{users.find((x) => x.id === u)?.handle}</Text></View></View>)}
          </Dialog.Content>
          <Dialog.Actions>
            {c?.kind === 'group' && <Button textColor="red" icon="exit-to-app" onPress={() => { useApp.getState().leaveConversation(id); setOpen(false); router.back(); }}>Sair do grupo</Button>}
            <Button onPress={() => setOpen(false)}>Fechar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </Screen>
  );
}
