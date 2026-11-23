import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { usePathname, useRouter } from 'expo-router';
import { bindMusic, bindSounds, findChannel, useApp, useVoiceStore } from '@td/core';
import { useM3 } from '../../theme';
import { useElapsed } from './elapsed';
import { useMusic } from './music';
import { playSfx, silenceAll } from './sfx';
import { playSound } from '../../components/sound';

/**
 * Chamada ativa, dentro do layout da tela (não flutua por cima de nada):
 * - "strip": faixa logo abaixo da barra de título (usada pelo Screen em todas as telas);
 * - "pill": pílula compacta na pilha de baixo do mapa, acima da gaveta e da barra rápida.
 * Some na própria sala da chamada. Tocar no nome volta para a sala.
 */
export function CallStrip({ variant = 'strip' }: { variant?: 'strip' | 'pill' }) {
  const { c } = useM3(); const router = useRouter(); const pathname = usePathname();
  const v = useVoiceStore(); const tables = useApp((s) => s.tables);
  const elapsed = useElapsed(v.startedAt);
  if (!v.joinedKey) return null;
  const [tableId, channelId] = v.joinedKey.split('/');
  if (pathname.startsWith(`/tables/${tableId}/${channelId}`)) return null;
  const table = tables.find((t) => t.id === tableId), ch = table ? findChannel(table, channelId) : undefined;
  const open = () => router.push({ pathname: '/tables/[id]/[channel]', params: { id: tableId, channel: channelId } });
  const pill = variant === 'pill';
  return (
    <View accessibilityRole="toolbar" accessibilityLabel="chamada em andamento"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: pill ? 48 : 52, paddingLeft: 14, paddingRight: 4, borderRadius: pill ? 24 : 26, backgroundColor: c.primaryContainer, ...(pill ? { elevation: 3, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } } : { marginHorizontal: 12, marginBottom: 6 }) }}>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`voltar à chamada ${ch?.name ?? ''}`} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch' }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#43a047' }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="titleSmall" numberOfLines={1} style={{ color: c.onPrimaryContainer }}>{ch?.name ?? 'Chamada'} · {elapsed}</Text>
          {!pill && <Text variant="bodySmall" numberOfLines={1} style={{ color: c.onPrimaryContainer, opacity: 0.8 }}>{table?.name} · toque para voltar à sala</Text>}
        </View>
      </Pressable>
      <IconButton icon={v.muted ? 'microphone-off' : 'microphone'} size={20} iconColor={c.onPrimaryContainer} accessibilityLabel={v.muted ? 'ligar microfone' : 'silenciar'} onPress={v.toggleMute} style={{ margin: 0 }} />
      <IconButton icon="phone-hangup" mode="contained" size={20} containerColor={c.error} iconColor={c.onError} accessibilityLabel="sair da chamada" onPress={() => v.leave()} style={{ margin: 2 }} />
    </View>
  );
}

/** Mantém o áudio em sincronia com a chamada: efeitos de entrar/sair/mudo e, ao sair, corta música e sons ainda tocando. Monte uma vez, no layout raiz. */
export function CallHost() {
  useEffect(() => bindSounds((uri, v) => void playSound(uri, v)), []);   // sons rápidos tocados pelos outros
  useEffect(() => bindMusic(useMusic as never), []);   // música da chamada sincronizada com a sala
  useEffect(() => useVoiceStore.subscribe((s, o) => {
    if (!o.joinedKey && s.joinedKey) return playSfx('join');
    if (o.joinedKey && !s.joinedKey) { useMusic.getState().stop(); silenceAll(); return playSfx('leave', true); }
    if (!s.joinedKey) return;
    if (s.deafened !== o.deafened) return playSfx(s.deafened ? 'deafen' : 'undeafen');
    if (s.muted !== o.muted) return playSfx(s.muted ? 'mute' : 'unmute');
    if (s.camera !== o.camera) playSfx(s.camera ? 'camOn' : 'camOff');
  }), []);
  return null;
}
