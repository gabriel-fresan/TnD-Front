import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { Button, Checkbox, Divider, HelperText, Icon, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LEGAL_URLS, acceptLegal, authErrorText, legalAccepted, login, register, useApp, usePrefs } from '@td/core';
import { Choice } from '../../components/ui';
import { useM3 } from '../../theme';

/** Primeira tela do app com servidor: criar conta ou entrar. "Entrar sem conta" cria um perfil só neste aparelho. */
export function Welcome({ embedded, onClose }: { embedded?: boolean; onClose?: () => void } = {}) {
  const { c } = useM3();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [f, setF] = useState({ name: '', handle: '', email: '', password: '' });
  const [agree, setAgree] = useState(() => legalAccepted(usePrefs.getState()));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [show, setShow] = useState(false);
  const ok = mode === 'login' ? !!f.email.trim() && !!f.password : !!f.name.trim() && !!f.email.trim() && f.password.length >= 8;
  const submit = async () => {
    if (!ok || busy || (mode === 'register' && !agree)) return;
    setBusy(true); setErr(null);
    try {
      acceptLegal();
      if (mode === 'login') await login({ email: f.email.trim(), password: f.password });
      else await register({ name: f.name.trim(), email: f.email.trim(), password: f.password, ...(f.handle.trim() ? { handle: f.handle.trim().replace(/^@/, '') } : {}) });
    } catch (x) { setErr(authErrorText(x)); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <Surface elevation={0} style={{ borderRadius: 28, padding: 24, gap: 14, backgroundColor: c.surfaceContainerLow }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}><Icon source="dice-d20-outline" size={26} color={c.onPrimary} /></View>
              <Text variant="titleMedium" style={{ fontWeight: '700' }}>Tables and Dices</Text>
            </View>
            <View>
              <Text variant="headlineMedium" accessibilityRole="header">{mode === 'login' ? 'Entrar' : 'Criar sua conta'}</Text>
              <Text variant="bodyMedium" style={{ opacity: 0.7, marginTop: 2 }}>Para jogar com seus amigos em qualquer dispositivo.</Text>
            </View>
            <Surface elevation={0} accessibilityRole="alert" style={{ padding: 12, borderRadius: 14, backgroundColor: c.tertiaryContainer }}><Text variant="bodySmall" style={{ color: c.onTertiaryContainer }}><Text style={{ fontWeight: '700', color: c.onTertiaryContainer }}>Versão alfa:</Text> algumas funcionalidades ainda estão faltando ou não foram totalmente integradas. Podem ocorrer falhas e perda de dados.</Text></Surface>
            <Choice value={mode} onChange={(v) => { setMode(v as typeof mode); setErr(null); }} options={[{ value: 'register', label: 'Criar conta' }, { value: 'login', label: 'Já tenho conta' }]} />
            {mode === 'register' && <TextInput mode="outlined" label="Nome" autoComplete="name" value={f.name} onChangeText={set('name')} disabled={busy} />}
            {mode === 'register' && <TextInput mode="outlined" label="Identificador (opcional)" placeholder="como os amigos te acham" autoCapitalize="none" left={<TextInput.Affix text="@" />} value={f.handle} onChangeText={set('handle')} disabled={busy} />}
            <TextInput mode="outlined" label="E-mail" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={f.email} onChangeText={set('email')} disabled={busy} />
            <View>
              <TextInput mode="outlined" label="Senha" secureTextEntry={!show} autoCapitalize="none" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChangeText={set('password')} disabled={busy}
                right={<TextInput.Icon icon={show ? 'eye-off-outline' : 'eye-outline'} accessibilityLabel={show ? 'esconder senha' : 'mostrar senha'} onPress={() => setShow((v) => !v)} />} onSubmitEditing={submit} />
              {mode === 'register' && <HelperText type="info" visible>Pelo menos 8 caracteres</HelperText>}
            </View>
            {!!err && <Surface elevation={0} accessibilityRole="alert" style={{ padding: 12, borderRadius: 14, backgroundColor: c.errorContainer }}><Text variant="bodyMedium" style={{ color: c.onErrorContainer }}>{err}</Text></Surface>}
            {mode === 'register' && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: agree }} onPress={() => setAgree((v) => !v)} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
              <Checkbox status={agree ? 'checked' : 'unchecked'} onPress={() => setAgree((v) => !v)} />
              <Text variant="bodySmall" style={{ flex: 1, paddingTop: 8 }}>Tenho 13 anos ou mais e li e aceito os <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(LEGAL_URLS.terms)}>Termos de Uso</Text> e a <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(LEGAL_URLS.privacy)}>Política de Privacidade</Text>.</Text>
            </Pressable>}
            <Button mode="contained" disabled={!ok || busy || (mode === 'register' && !agree)} loading={busy} onPress={submit} contentStyle={{ height: 48 }}>{mode === 'login' ? 'Entrar' : 'Criar conta'}</Button>
            <Button mode="outlined" icon="google" disabled contentStyle={{ height: 48 }}>Continuar com Google (em breve)</Button>
            {!embedded && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Divider style={{ flex: 1 }} /><Text variant="labelMedium" style={{ opacity: 0.6 }}>ou</Text><Divider style={{ flex: 1 }} /></View>}
            {!embedded && <Button mode="outlined" onPress={() => { acceptLegal(); useApp.getState().createUser('Jogador'); }} contentStyle={{ height: 48 }}>Entrar sem conta (modo local)</Button>}
            {!embedded && <Text variant="bodySmall" style={{ opacity: 0.6, textAlign: 'center' }}>Experimente sem cadastro: seus dados ficam guardados no seu próprio dispositivo. Ao continuar, você concorda com os <Text style={{ textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(LEGAL_URLS.terms)}>Termos</Text> e a <Text style={{ textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(LEGAL_URLS.privacy)}>Privacidade</Text>.</Text>}
            {embedded && <Button onPress={onClose}>Agora não</Button>}
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
