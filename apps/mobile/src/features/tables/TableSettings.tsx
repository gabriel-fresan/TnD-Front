import { Alert, Platform, Pressable, Share, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Button, Chip, Surface, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { TABLE_COLORS } from '@td/theme';
import { Table, can, manageInvite, signedInRemote, useApp } from '@td/core';
import { Cover, Select, UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';

export function TableSettings({ table }: { table: Table }) {
  const router = useRouter(); const { c } = useM3();
  const users = useApp((s) => s.users), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId);
  const { inviteUser, setTableSystem, updateTable } = useApp.getState();
  const ask = (title: string, msg: string, ok: string, run: () => void) => { if (Platform.OS === 'web') { if (window.confirm(`${title} ${msg}`)) run(); } else Alert.alert(title, msg, [{ text: 'Cancelar' }, { text: ok, style: 'destructive', onPress: run }]); };
  const act = (a: 'rotate' | 'off') => manageInvite(table.id, a).catch(() => Alert.alert?.('Não foi possível agora', 'Confira a conexão e suas permissões.'));
  const manage = can(table, meId, 'table.manage'), invite = can(table, meId, 'members.invite');
  const candidates = users.filter((u) => !table.members.some((m) => m.userId === u.id) && !table.invites.some((i) => i.userId === u.id));
  return (
    <View style={{ gap: 12 }}>
      {manage ? (
        <Surface elevation={1} style={{ padding: 12, borderRadius: 16, gap: 12 }}>
          <TextInput mode="outlined" label="Nome da mesa" value={table.name} onChangeText={(v) => updateTable(table.id, { name: v })} />
          <TextInput mode="outlined" label="Descrição" multiline numberOfLines={2} value={table.description} onChangeText={(v) => updateTable(table.id, { description: v })} />
          <View style={{ gap: 8 }}>
            <Text variant="titleSmall">Banner da mesa</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>Aparece na lista de mesas e no topo dos canais.</Text>
            <View style={{ borderRadius: 12, overflow: 'hidden' }}><Cover seed={table.id} banner={table.banner} accentColor={table.color} height={96} /></View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Button mode="outlined" compact icon="image" onPress={async () => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.4, base64: true, allowsEditing: true, aspect: [16, 5] }); const a = r.assets?.[0]; if (!r.canceled && a?.base64) updateTable(table.id, { banner: { uri: `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}` } }); }}>{table.banner?.uri ? 'Trocar imagem' : 'Enviar imagem'}</Button>
              {TABLE_COLORS.map((col) => <Pressable key={col} accessibilityLabel={`banner cor ${col}`} onPress={() => updateTable(table.id, { banner: { color: col } })} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: col, borderWidth: table.banner?.color === col && !table.banner?.uri ? 3 : 1, borderColor: table.banner?.color === col && !table.banner?.uri ? c.onSurface : c.outlineVariant }} />)}
              {table.banner && <Button compact textColor="red" onPress={() => updateTable(table.id, { banner: undefined })}>Remover</Button>}
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Text variant="titleSmall">Cor da mesa</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>Muda a cor do app enquanto você está nesta mesa.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <Chip compact selected={!table.color} onPress={() => updateTable(table.id, { color: undefined })}>Padrão</Chip>
              {TABLE_COLORS.map((col) => <Pressable key={col} accessibilityLabel={`cor ${col}`} onPress={() => updateTable(table.id, { color: col })} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: col, borderWidth: table.color === col ? 3 : 1, borderColor: table.color === col ? c.onSurface : c.outlineVariant }} />)}
            </View>
          </View>
          <Select label="Sistema" value={table.systemId ?? ''} onChange={(v) => setTableSystem(table.id, v || null)} options={[{ value: '', label: '(nenhum)' }, ...systems.filter((s) => s.published).map((s) => ({ value: s.id, label: s.name }))]} />
          {table.systemId && <Button onPress={() => router.push(`/systems/${table.systemId}`)}>Ver sistema, ficha e presets</Button>}
        </Surface>
      ) : <Text style={{ opacity: 0.7 }}>Você não tem permissão para alterar nome, cor e sistema da mesa.</Text>}
      {invite && (
        <Surface elevation={1} style={{ padding: 12, borderRadius: 16, gap: 8, backgroundColor: c.secondaryContainer }}>
          <Text variant="titleSmall" style={{ color: c.onSecondaryContainer }}>Convidar pessoas</Text>
          {table.inviteCode ? <Text variant="headlineSmall" accessibilityLabel="código de convite" style={{ letterSpacing: 4, color: c.onSecondaryContainer }}>{table.inviteCode}</Text> : <Text style={{ color: c.onSecondaryContainer }}>Convite por código desligado.</Text>}
          {!!table.inviteCode && <Button mode="outlined" icon="share-variant" onPress={() => void Share.share({ message: `Entre na mesa "${table.name}" no T&D: https://tablesanddices.com.br/app/join/${table.inviteCode} (código ${table.inviteCode})` })}>Compartilhar convite</Button>}
          {signedInRemote() && <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button compact onPress={() => (table.inviteCode ? ask('Gerar novo código?', 'O código e o link atuais deixam de funcionar.', 'Gerar', () => void act('rotate')) : void act('rotate'))}>{table.inviteCode ? 'Gerar novo código' : 'Ligar convite'}</Button>
            {!!table.inviteCode && <Button compact textColor={c.error} onPress={() => ask('Desligar convite?', 'Ninguém mais entra pelo código ou link.', 'Desligar', () => void act('off'))}>Revogar e desligar</Button>}
          </View>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{candidates.map((u) => <Chip key={u.id} avatar={<UserAvatar id={u.id} size={24} />} onPress={() => inviteUser(table.id, u.id)}>Convidar {u.displayName || u.name}</Chip>)}</View>
        </Surface>
      )}
      {table.gmId === meId && (
        <Surface elevation={0} style={{ padding: 12, borderRadius: 16, gap: 8, borderWidth: 1, borderColor: c.error }}>
          <Text variant="titleSmall" style={{ color: c.error }}>Apagar mesa</Text>
          <Text variant="bodySmall" style={{ opacity: 0.7 }}>Remove a mesa e tudo dela para todos os membros. Não dá para desfazer.</Text>
          <Button textColor={c.error} mode="outlined" onPress={() => ask('Apagar a mesa?', `"${table.name}" e tudo dela serão apagados para todos.`, 'Apagar', () => { useApp.getState().deleteTable(table.id); router.replace('/'); })}>Apagar mesa</Button>
        </Surface>
      )}
    </View>
  );
}
