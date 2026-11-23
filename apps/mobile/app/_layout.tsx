import 'react-native-gesture-handler';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PaperProvider, Snackbar } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { configureRemote, describeRejection, onRejected, dueReminders, hydrateApp, remoteEnabled, resumeRemote, setStorage, useApp, usePrefs } from '@td/core';
import { Welcome } from '../src/features/onboarding/Welcome';
import { LegalGate } from '../src/features/onboarding/LegalGate';
import { buildPaperTheme } from '../src/theme';
import { CallHost } from '../src/features/voice/CallBar';

setStorage(AsyncStorage);
// Servidor (opcional): EXPO_PUBLIC_TD_API=https://api.exemplo.com. Sem ele, o app é 100% local com dados de exemplo.
configureRemote(process.env.EXPO_PUBLIC_TD_API);

/** Lembretes de sessão enquanto o app está aberto (aviso dentro do app). */
function Reminders() {
  const router = useRouter();
  const events = useApp((s) => s.events), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId), on = usePrefs((s) => s.reminders);
  const [seen] = useState(() => new Set<string>());
  const [msg, setMsg] = useState<{ text: string; to: string } | null>(null);
  useEffect(() => {
    if (!on) return;
    const tick = () => {
      for (const r of dueReminders(events, tables, meId, Date.now())) {
        const k = `${r.ev.id}:${r.occ}:${meId}`; if (seen.has(k)) continue; seen.add(k);
        setMsg({ text: r.minutes <= 0 ? `${r.ev.title} está começando` : `${r.ev.title} começa em ${r.minutes} min`, to: `/tables/${r.ev.tableId}` });
      }
    };
    tick(); const id = setInterval(tick, 30000); return () => clearInterval(id);
  }, [events, tables, meId, on]);
  return <Snackbar visible={!!msg} onDismiss={() => setMsg(null)} duration={15000} action={{ label: 'Abrir', onPress: () => msg && router.push(msg.to as never) }}>{msg?.text ?? ''}</Snackbar>;
}

/** Quando o servidor recusa uma mudança, mostra o motivo. */
function SyncNotice() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => onRejected((r) => setMsg(describeRejection(r))), []);
  return <Snackbar visible={!!msg} onDismiss={() => setMsg(null)} duration={12000} action={{ label: 'Ok', onPress: () => setMsg(null) }}>{msg ?? ''}</Snackbar>;
}

export default function RootLayout() {
  const systemDark = useColorScheme() === 'dark';
  const pref = usePrefs((s) => s.theme);
  const pathname = usePathname();
  const tableId = /^\/tables\/([^/]+)/.exec(pathname)?.[1];
  const seed = useApp((s) => s.tables.find((t) => t.id === tableId)?.color);
  const dark = pref === 'system' ? systemDark : pref === 'dark';
  const theme = useMemo(() => buildPaperTheme(dark, seed), [dark, seed]);
  const [ready, setReady] = useState(false);
  const signedIn = useApp((s) => s.users.some((u) => u.id === s.meId));   // com servidor: sem perfil ainda → tela de conta
  useEffect(() => { hydrateApp({ clean: remoteEnabled() }).then(() => { void resumeRemote().catch(() => undefined); }).finally(() => setReady(true)); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider theme={theme}>
          {ready && remoteEnabled() && !signedIn ? <Welcome />
            : ready ? <><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} /><Reminders /><CallHost /><SyncNotice /><LegalGate /></>
            : <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>}
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
