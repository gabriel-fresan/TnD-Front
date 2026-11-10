import { useEffect, useState } from 'react';
import { Alert, Platform, Share, View } from 'react-native';
import { Modal, Portal } from 'react-native-paper';
import { Welcome } from '../src/features/onboarding/Welcome';
import { Button, Chip, Surface, Switch, Text, TextInput } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TABLE_COLORS } from '@td/theme';
import { hasSyncAdapter, isCleanMode, logout, remoteEnabled, REST_ONLY, useApp, usePrefs, useSession, changePassword, signedInRemote, importLocal, localLeftovers } from '@td/core';
import { FormDialog, Screen, UserAvatar, SegmentedButtons } from '../src/components/ui';
import { LibraryManager } from '../src/components/LibraryManager';
import { ScrollView } from 'react-native';
import { useM3 } from '../src/theme';
import { Pressable } from 'react-native';

export default function Settings() {
  const router = useRouter(); const { c } = useM3();
  const params = useLocalSearchParams<{ sec?: string }>();   // a aba Conta abre direto na seção escolhida
  const [sec, setSec] = useState(['conta', 'lib', 'prefs', 'seg', 'sync'].includes(params.sec ?? '') ? params.sec! : 'conta');
  const meId = useApp((s) => s.meId), me = useApp((s) => s.users.find((u) => u.id === s.meId))!, users = useApp((s) => s.users), outbox = useApp((s) => s.outbox);
  const { updateProfile, setEmail, setPassword, exportMyData, deleteAccount, flushOutbox, resetDemo } = useApp.getState();
  const p = usePrefs();
  const account = useSession((x) => (x.refreshToken ? x.email ?? 'conectada' : null)), status = useSession((x) => x.status);
  const restOnly = outbox.filter((o) => REST_ONLY.includes(o.entity)).length;
  const left = useSession((x) => x.legacyUserId) && account ? localLeftovers() : null;
  const [importing, setImporting] = useState(false), [impMsg, setImpMsg] = useState<string | null>(null), [auth, setAuth] = useState(false);
  useEffect(() => { if (account) setAuth(false); }, [account]);
  const [email, setMail] = useState(me.email ?? ''), [cur, setCur] = useState(''), [next, setNext] = useState(''), [rep, setRep] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [del, setDel] = useState(false), [confirm, setConfirm] = useState('');
  const pickPhoto = async () => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.4, base64: true, allowsEditing: true, aspect: [1, 1] }); const a = r.assets?.[0]; if (!r.canceled && a?.base64) updateProfile({ avatarUri: `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}` }); };
  const submitPw = async () => {
    if (next !== rep) return setMsg({ ok: false, t: 'A confirmação não é igual à nova senha.' });
    let r: 'ok' | 'weak' | 'wrong';
    try { r = await changePassword(me.credential || signedInRemote() ? cur : null, next); } catch { return setMsg({ ok: false, t: 'Sem conexão com o servidor.' }); }
    setMsg(r === 'ok' ? { ok: true, t: signedInRemote() ? 'Senha atualizada na sua conta.' : 'Senha atualizada neste dispositivo.' } : r === 'weak' ? { ok: false, t: 'Use pelo menos 8 caracteres.' } : { ok: false, t: 'A senha atual está incorreta.' });
    if (r === 'ok') { setCur(''); setNext(''); setRep(''); }
  };
  const card = (children: React.ReactNode) => <Surface elevation={1} style={{ borderRadius: 16, padding: 16, gap: 12 }}>{children}</Surface>;
  return (
    <Screen title="Configurações e conta" back>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}><SegmentedButtons value={sec} onValueChange={setSec} buttons={[{ value: 'conta', label: 'Perfil' }, { value: 'lib', label: 'Biblioteca' }, { value: 'prefs', label: 'Preferências' }, { value: 'seg', label: 'Segurança' }, { value: 'sync', label: 'Sync' }]} /></ScrollView>
      {sec === 'lib' && <LibraryManager target={{ kind: 'user', id: meId }} items={me.library ?? []} canEdit intro="Seus emojis e sons pessoais. Valem em conversas diretas e nas mesas cujos cargos permitem; os ligados a um personagem só valem nas mesas onde ele está." />}

      {sec === 'conta' && <>
        {card(<>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <UserAvatar id={meId} size={72} />
            <View style={{ gap: 6 }}><Button mode="outlined" compact onPress={pickPhoto}>{me.avatarUri ? 'Trocar foto' : 'Enviar foto'}</Button>{me.avatarUri && <Button compact onPress={() => updateProfile({ avatarUri: undefined })}>Remover foto</Button>}</View>
          </View>
          <Text variant="labelMedium" style={{ opacity: 0.7 }}>Cor do avatar (sem foto)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Chip compact selected={!me.avatarColor} showSelectedCheck={false} onPress={() => updateProfile({ avatarColor: undefined })}>Auto</Chip>
            {TABLE_COLORS.map((col) => <Pressable key={col} accessibilityLabel={`cor ${col}`} onPress={() => updateProfile({ avatarColor: col })} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: col, borderWidth: me.avatarColor === col ? 3 : 1, borderColor: me.avatarColor === col ? c.onSurface : c.outlineVariant }} />)}
          </View>
        </>)}
        {card(<>
          <TextInput mode="outlined" label="Nome" value={me.name} onChangeText={(v) => updateProfile({ name: v })} />
          <TextInput mode="outlined" label="Nome de exibição" value={me.displayName ?? ''} onChangeText={(v) => updateProfile({ displayName: v || undefined })} />
          <TextInput mode="outlined" label="Pronomes" value={me.pronouns ?? ''} onChangeText={(v) => updateProfile({ pronouns: v || undefined })} />
          <TextInput mode="outlined" label="Sobre você" multiline numberOfLines={3} value={me.bio ?? ''} onChangeText={(v) => updateProfile({ bio: v || undefined })} />
          <TextInput mode="outlined" label="Fuso horário (ex.: America/Sao_Paulo)" value={me.timezone ?? ''} onChangeText={(v) => updateProfile({ timezone: v || undefined })} autoCapitalize="none" />
        </>)}
        {!isCleanMode() && card(<><Text variant="titleSmall">Contas neste dispositivo</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{users.map((u) => <Chip key={u.id} selected={u.id === meId} avatar={<UserAvatar id={u.id} size={22} />} onPress={() => useApp.getState().switchUser(u.id)}>{u.displayName || u.name}</Chip>)}<Chip icon="plus" onPress={() => useApp.getState().createUser('Novo usuário')}>Adicionar conta</Chip></View></>)}
      </>}

      {sec === 'prefs' && <>
        {card(<>
          <Text variant="titleSmall">Tema</Text>
          <SegmentedButtons value={p.theme} onValueChange={(v) => p.set({ theme: v as 'system' })} buttons={[{ value: 'system', label: 'Sistema' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} />
          <Text variant="bodySmall" style={{ opacity: 0.7 }}>Cada mesa também pode ter a sua cor (Configurações da mesa → Geral).</Text>
        </>)}
        {card(<>
          <Text variant="titleSmall">Notificações</Text>
          {([['reminders', 'Lembretes de sessões agendadas'], ['invites', 'Convites para mesas'], ['mentions', 'Menções e respostas']] as const).map(([k, l]) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ flex: 1 }}>{l}</Text><Switch value={p[k]} onValueChange={(v) => p.set({ [k]: v })} /></View>
          ))}
          <Text variant="bodySmall" style={{ opacity: 0.7 }}>Lembretes aparecem dentro do app enquanto ele está aberto. Vale só para este dispositivo.</Text>
        </>)}
      </>}

      {sec === 'seg' && <>
        {card(<><Text variant="titleSmall">E-mail</Text><TextInput mode="outlined" label="E-mail" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setMail} /><Button mode="outlined" disabled={email.trim() === (me.email ?? '')} onPress={() => setEmail(email)}>Salvar e-mail</Button><Text variant="bodySmall" style={{ opacity: 0.7 }}>Confirmado quando o app estiver conectado.</Text></>)}
        {card(<>
          <Text variant="titleSmall">{me.credential ? 'Alterar senha' : 'Definir senha'}</Text>
          {me.credential && <TextInput mode="outlined" label="Senha atual" secureTextEntry value={cur} onChangeText={setCur} />}
          <TextInput mode="outlined" label="Nova senha (mín. 8 caracteres)" secureTextEntry value={next} onChangeText={setNext} />
          <TextInput mode="outlined" label="Confirmar nova senha" secureTextEntry value={rep} onChangeText={setRep} />
          {msg && <Text style={{ color: msg.ok ? c.primary : c.error }}>{msg.t}</Text>}
          <Button mode="contained" disabled={!next} onPress={submitPw}>{me.credential ? 'Alterar senha' : 'Definir senha'}</Button>
          <Text variant="bodySmall" style={{ opacity: 0.7 }}>Neste dispositivo guardamos só um resumo (hash com sal) para conferir a senha atual offline.</Text>
        </>)}
        {card(<><Text variant="titleSmall">Sair da conta</Text><Text variant="bodySmall" style={{ opacity: 0.8 }}>Desconecta este aparelho. As mesas continuam salvas na conta.</Text><Button mode="outlined" icon="logout" onPress={() => { const out = () => void logout(() => useApp.getState().resetDemo()); const msg = 'Os dados dela serão apagados deste aparelho (continuam no servidor).'; if (Platform.OS === 'web') { if (window.confirm(`Sair da conta? ${msg}`)) out(); } else Alert.alert('Sair da conta?', msg, [{ text: 'Cancelar' }, { text: 'Sair', style: 'destructive', onPress: out }]); }}>Sair da conta</Button></>)}
        {card(<><Text variant="titleSmall">Seus dados</Text><Text variant="bodySmall" style={{ opacity: 0.8 }}>Exporta perfil, personagens, notas, sistemas e eventos criados por você (sem a senha).</Text><Button mode="outlined" icon="export-variant" onPress={() => Share.share({ title: 'meus-dados-td.json', message: JSON.stringify(exportMyData(), null, 2) })}>Exportar meus dados</Button></>)}
        {card(<><Text variant="titleSmall" style={{ color: c.error }}>Apagar conta</Text><Text variant="bodySmall" style={{ opacity: 0.8 }}>Remove perfil, personagens, notas, conversas diretas e as mesas que você criou. Não dá para desfazer.</Text><Button mode="outlined" textColor={c.error} disabled={users.length < 2} onPress={() => { setConfirm(''); setDel(true); }}>Apagar minha conta…</Button>{users.length < 2 && <Text variant="bodySmall" style={{ opacity: 0.7 }}>Adicione outra conta antes (aba Perfil).</Text>}</>)}
        <FormDialog visible={del} title="Apagar conta?" submitLabel="Apagar definitivamente" disabled={confirm !== me.name} onDismiss={() => setDel(false)} onSubmit={() => { deleteAccount(); setDel(false); }}>
          <Text>Digite <Text style={{ fontWeight: 'bold' }}>{me.name}</Text> para confirmar.</Text>
          <TextInput mode="outlined" value={confirm} onChangeText={setConfirm} accessibilityLabel="confirmar nome" />
        </FormDialog>
      </>}

      {sec === 'sync' && <>
        {remoteEnabled() && card(account ? <>
          <Text variant="titleSmall">Conta online</Text>
          <Text>{status === 'online' ? 'Conectado' : status === 'connecting' ? 'Conectando…' : 'Sem conexão: as mudanças ficam guardadas e vão quando voltar'} · {account}</Text>
          {restOnly > 0 && <Text variant="bodySmall" style={{ opacity: 0.7 }}>{restOnly} alterações de mesas, sistemas ou perfil ainda só neste aparelho.</Text>}
          <Button textColor={c.error} onPress={() => { const out = () => void logout(() => useApp.getState().resetDemo()); const msg = 'Os dados dela serão apagados deste aparelho (continuam no servidor).'; if (Platform.OS === 'web') { if (window.confirm(`Sair da conta? ${msg}`)) out(); } else Alert.alert('Sair da conta?', msg, [{ text: 'Cancelar' }, { text: 'Sair', style: 'destructive', onPress: out }]); }}>Sair da conta</Button>
        </> : <><Text variant="titleSmall">Modo local</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>Você está sem conta: os dados ficam só neste aparelho.</Text><Button mode="contained" onPress={() => setAuth(true)}>Criar conta ou entrar</Button></>)}
        {left && card(<><Text variant="titleSmall">Importar dados deste aparelho</Text><Text variant="bodySmall" style={{ opacity: 0.8 }}>Há dados criados sem conta ({Object.entries(left.counts).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', ')}). Quer levá-los para a sua conta?</Text><Button mode="contained-tonal" loading={importing} disabled={importing} onPress={async () => { setImporting(true); try { const r = await importLocal(); setImpMsg(r.errors.length ? `${r.errors.length} itens não puderam ser importados.` : 'Dados importados para a sua conta.'); } catch { setImpMsg('Não foi possível importar agora.'); } finally { setImporting(false); } }}>Importar</Button></>)}
        {!!impMsg && <Text variant="bodySmall" style={{ color: c.primary }}>{impMsg}</Text>}
        {card(<><Text variant="titleSmall">Sincronização</Text><Text variant="displaySmall" style={{ color: c.primary }}>{outbox.length}</Text><Text>alterações aguardando o servidor</Text>{!hasSyncAdapter() && <Text variant="bodySmall" style={{ opacity: 0.7 }}>Nenhum servidor configurado: o app funciona 100% offline com os dados deste dispositivo.</Text>}<Button mode="outlined" disabled={!hasSyncAdapter() || !outbox.length} onPress={() => flushOutbox()}>Sincronizar agora</Button></>)}
        {!isCleanMode() && card(<><Text variant="titleSmall">Demonstração</Text><Text variant="bodySmall" style={{ opacity: 0.8 }}>Troque de conta na aba Perfil para testar mestre e jogador.</Text><Button textColor={c.error} onPress={() => Alert.alert('Restaurar dados de exemplo?', 'Apaga os dados locais.', [{ text: 'Cancelar' }, { text: 'Restaurar', onPress: resetDemo }])}>Restaurar dados de exemplo</Button></>)}
      </>}
      <Portal><Modal visible={auth} onDismiss={() => setAuth(false)} contentContainerStyle={{ margin: 12, borderRadius: 28, overflow: 'hidden', maxHeight: '92%' }}><Welcome embedded onClose={() => setAuth(false)} /></Modal></Portal>
    </Screen>
  );
}
