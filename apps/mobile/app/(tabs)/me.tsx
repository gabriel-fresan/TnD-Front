import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Divider, IconButton, List, Surface, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useApp } from '@td/core';
import { Screen, UserAvatar } from '../../src/components/ui';
import { useM3 } from '../../src/theme';

/** Conta: perfil resumido e atalhos para cada seção das configurações (um toque até o lugar certo). */
export default function Me() {
  const router = useRouter(); const { c } = useM3();
  const users = useApp((s) => s.users), meId = useApp((s) => s.meId), switchUser = useApp((s) => s.switchUser), pending = useApp((s) => s.outbox.length);
  const me = users.find((u) => u.id === meId)!;
  const [h, setH] = useState(me.handle ?? ''); const [msg, setMsg] = useState('');
  const save = () => { const r = useApp.getState().setHandle(h); setMsg(r === 'ok' ? 'Identificador atualizado.' : r === 'taken' ? 'Esse identificador já está em uso.' : 'Use 3–20 letras, números ou _.'); };
  const go = (sec: string) => router.push({ pathname: '/settings', params: { sec } });
  const items: [string, string, string, string][] = [
    ['conta', 'account-edit-outline', 'Perfil e foto', 'Nome, pronomes, sobre você e cor do avatar'],
    ['lib', 'emoticon-happy-outline', 'Biblioteca', 'Seus emojis e sons pessoais'],
    ['prefs', 'palette-outline', 'Preferências', 'Tema e notificações'],
    ['seg', 'shield-lock-outline', 'Segurança e dados', 'E-mail, senha e exportar seus dados'],
    ['sync', 'cloud-sync-outline', 'Sincronização', pending ? `${pending} ${pending === 1 ? 'alteração aguardando' : 'alterações aguardando'} conexão` : 'Tudo sincronizado'],
  ];
  return (
    <Screen title="Conta">
      <Surface elevation={0} style={{ borderRadius: 24, padding: 16, gap: 12, backgroundColor: c.surfaceContainerLow }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <UserAvatar id={meId} size={64} />
          <View style={{ flex: 1, minWidth: 0 }}><Text variant="titleLarge" numberOfLines={1}>{me.displayName || me.name}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>@{me.handle}{me.pronouns ? ` · ${me.pronouns}` : ''}</Text></View>
          <IconButton icon="pencil-outline" mode="contained-tonal" accessibilityLabel="editar perfil" onPress={() => go('conta')} />
        </View>
        <TextInput mode="outlined" dense label="Identificador (@)" autoCapitalize="none" value={h} onChangeText={(v) => { setH(v); setMsg(''); }} left={<TextInput.Affix text="@" />}
          right={h !== me.handle ? <TextInput.Icon icon="check" accessibilityLabel="salvar identificador" onPress={save} /> : undefined} onSubmitEditing={() => h !== me.handle && save()} />
        <Text variant="bodySmall" style={{ opacity: 0.7, marginTop: -6 }}>{msg || 'É como os amigos te encontram.'}</Text>
      </Surface>
      <Surface elevation={0} style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: c.surfaceContainerLow }}>
        {items.map(([sec, icon, title, desc], i) => (
          <View key={sec}>{i > 0 && <Divider style={{ marginLeft: 56 }} />}
            <List.Item title={title} description={desc} descriptionNumberOfLines={1} left={(p) => <List.Icon {...p} icon={icon} />} right={(p) => <List.Icon {...p} icon="chevron-right" />} onPress={() => go(sec)} />
          </View>
        ))}
      </Surface>
      <Surface elevation={0} style={{ borderRadius: 24, padding: 16, gap: 10, backgroundColor: c.surfaceContainerLow }}>
        <Text variant="titleSmall">Contas neste dispositivo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{users.map((u) => <Chip key={u.id} selected={u.id === meId} showSelectedCheck={false} avatar={<UserAvatar id={u.id} size={24} />} onPress={() => switchUser(u.id)}>{u.displayName || u.name}</Chip>)}</View>
        <Button compact mode="text" style={{ alignSelf: 'flex-start' }} onPress={() => go('conta')}>Gerenciar contas</Button>
      </Surface>
    </Screen>
  );
}
