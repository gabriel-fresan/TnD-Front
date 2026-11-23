import type React from 'react';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Button, Icon, IconButton, Surface, Text } from 'react-native-paper';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Channel, Table, UsableItem, can, channelCan, channelKey, usableLibrary, useApp, useVoiceStore, userName, broadcastSound, useRoomPresence, roomOfChannel } from '@td/core';
import { useLibCtx } from '../../components/Emoji';
import { playSound } from '../../components/sound';
import { AvatarStack, BottomSheet, UserAvatar } from '../../components/ui';
import { MusicBrowser, PlayerBar } from './MusicUI';
import { useMusic } from './music';
import { useElapsed } from './elapsed';
import { playSfx } from './sfx';
import { useM3 } from '../../theme';

export { useElapsed } from './elapsed';

/** Soundpad (sons rápidos) em cima e o player de música embaixo, como um aparelho só (igual à web). */
export function SoundPanel({ table, enabled, onOpenMusic }: { table: Table; enabled: boolean; onOpenMusic: () => void }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId); const ctx = useLibCtx();
  const sounds = usableLibrary(ctx, table.id, meId, 'sound');
  const [last, setLast] = useState<string | null>(null);
  const play = (u: UsableItem) => { playSound(u.item.uri, u.item.volume ?? 1); broadcastSound(u); setLast(u.item.id); setTimeout(() => setLast((l) => (l === u.item.id ? null : l)), 600); };
  return (
    <Surface elevation={0} style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: c.surfaceContainerHigh }}>
      {sounds.length === 0 ? <Text variant="bodyMedium" style={{ padding: 16, opacity: 0.7 }}>Nenhum som disponível para o seu cargo. O sistema, a mesa e você podem adicionar sons nas bibliotecas.</Text> : (
        <View style={{ padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {sounds.map((u) => (
            <Pressable key={u.item.id} disabled={!enabled} accessibilityRole="button" accessibilityLabel={`tocar ${u.item.name}`} onPress={() => play(u)}
              style={{ width: '31.5%', height: 68, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4, opacity: enabled ? 1 : 0.4, backgroundColor: last === u.item.id ? c.primary : c.secondaryContainer }}>
              <Icon source="play" size={20} color={last === u.item.id ? c.onPrimary : c.onSecondaryContainer} />
              <Text variant="labelSmall" numberOfLines={1} style={{ color: last === u.item.id ? c.onPrimary : c.onSecondaryContainer, maxWidth: '100%' }}>{u.item.name}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <PlayerBar table={table} onOpen={onOpenMusic} style={{ borderRadius: 0, elevation: 0, shadowOpacity: 0 }} />
    </Surface>
  );
}

/** Sala de voz e vídeo: câmera (pré-visualização local) e microfone. Compartilhar tela só existe na versão web. */
export function VoiceRoom({ table, channel }: { table: Table; channel: Channel }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId), users = useApp((s) => s.users);
  const key = channelKey(table.id, channel.id);
  const v = useVoiceStore(); const joined = v.joinedKey === key;
  const speak = can(table, meId, 'voice.speak') && channelCan(table, meId, channel, 'write');
  const [perm, ask] = useCameraPermissions();
  const [front, setFront] = useState(true); const elapsed = useElapsed(joined ? v.startedAt : null);
  const toggleCam = async () => { if (v.camera) return v.setCamera(false); if (!perm?.granted && !(await ask()).granted) return v.setError('Permissão de câmera negada.'); v.setCamera(true); v.setError(null); };
  const others = table.members.filter((m) => m.userId !== meId);
  const [sound, setSound] = useState(false), [music, setMusic] = useState(false), [pin, setPin] = useState<string | null>(null);
  const musicOn = useMusic((s) => s.playing);

  const tile = (id: string, name: string, children: React.ReactNode, o: { dim?: boolean; big?: boolean; muted?: boolean } = {}) => (
    <Pressable key={id} onPress={() => setPin(pin === id ? null : id)} accessibilityRole="button" accessibilityLabel={`${pin === id ? 'soltar' : 'destacar'} ${name}`}
      style={{ width: o.big ? '100%' : '48.5%', aspectRatio: o.big ? 1.3 : 0.9, borderRadius: 24, overflow: 'hidden', backgroundColor: c.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', opacity: o.dim ? 0.6 : 1 }}>
      {children}
      <View style={{ position: 'absolute', left: 10, bottom: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: 'rgba(0,0,0,.55)', maxWidth: '100%' }}>
          {o.muted && <Icon source="microphone-off" size={12} color="#ff8a80" />}
          <Text variant="labelSmall" numberOfLines={1} style={{ color: '#fff', flexShrink: 1 }}>{name}{o.dim ? ' · aguardando' : ''}</Text>
        </View>
      </View>
    </Pressable>
  );
  const me = (big?: boolean) => tile(meId, 'Você', v.camera && perm?.granted ? <CameraView style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} facing={front ? 'front' : 'back'} /> : <UserAvatar id={meId} size={big ? 84 : 60} />, { big, muted: v.muted });
  const other = (userId: string, big?: boolean) => tile(userId, userName(users, userId), <UserAvatar id={userId} size={big ? 84 : 52} />, { dim: true, big });

  const present = useRoomPresence((s) => s.rooms[roomOfChannel(table.id, channel.id)]) ?? [];
  if (!joined) return (
    <View style={{ flex: 1, padding: 16, justifyContent: 'center', gap: 12 }}>
      {!v.available && <Surface elevation={0} style={{ padding: 12, borderRadius: 16, backgroundColor: c.secondaryContainer }}><Text variant="bodySmall" style={{ color: c.onSecondaryContainer }}>Sem servidor, a sala funciona em modo local: a câmera aparece só para você. Os outros entram quando o app estiver conectado.</Text></Surface>}
      {!speak && <Text style={{ color: c.error }}>Seu cargo não pode falar neste canal.</Text>}
      {!!v.error && <Text style={{ color: c.error }}>{v.error}</Text>}
      <Surface elevation={0} style={{ borderRadius: 28, padding: 24, alignItems: 'center', gap: 12, backgroundColor: c.surfaceContainerLow }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.primaryContainer, alignItems: 'center', justifyContent: 'center' }}><Icon source="volume-high" size={34} color={c.onPrimaryContainer} /></View>
        <Text variant="headlineSmall">{channel.name}</Text>
        {present.length > 0 && <AvatarStack ids={present.map((p) => p.userId)} size={32} max={5} />}
        <Text variant="bodyMedium" style={{ opacity: 0.7, textAlign: 'center' }}>{present.length ? `${present.slice(0, 3).map((p) => userName(users, p.userId)).join(', ')}${present.length > 3 ? ` e mais ${present.length - 3}` : ''} na chamada` : 'Ninguém na chamada agora'} · entre para falar ou abrir a câmera</Text>
        <Button mode="contained" icon="phone" disabled={!speak} onPress={() => { playSfx('dialing'); setTimeout(() => void v.join(key), 700); }} contentStyle={{ paddingHorizontal: 12 }}>Entrar na sala</Button>
      </Surface>
    </View>
  );

  const ids = [meId, ...others.map((m) => m.userId)];
  const stageId = pin && ids.includes(pin) ? pin : null;
  const rest = ids.filter((id) => id !== stageId);
  const render = (id: string, big?: boolean) => (id === meId ? me(big) : other(id, big));
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#2e7d32' }} />
        <Text variant="labelLarge" style={{ flex: 1 }}>Conectado · {elapsed}</Text>
        <Text variant="labelMedium" style={{ opacity: 0.7 }}>{ids.length} na sala{v.available ? '' : ' (local)'}</Text>
      </View>
      {!!v.error && <Text style={{ color: c.error, paddingHorizontal: 16 }}>{v.error}</Text>}
      <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 110, gap: 10 }}>
        {stageId && render(stageId, true)}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {rest.length === 1 && !stageId ? render(rest[0], true) : rest.map((id) => render(id))}
        </View>
        <Text variant="labelSmall" style={{ opacity: 0.55, textAlign: 'center' }}>Toque em um participante para destacar · compartilhar tela só na versão web</Text>
      </ScrollView>

      {/* controles em pílula flutuante (como a barra da web) */}
      <Surface elevation={3} style={{ position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', borderRadius: 32, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: c.surfaceContainerHigh }}>
        <IconButton icon={v.muted ? 'microphone-off' : 'microphone'} mode={v.muted ? 'contained' : 'contained-tonal'} containerColor={v.muted ? c.errorContainer : undefined} iconColor={v.muted ? c.onErrorContainer : undefined} disabled={!speak} accessibilityLabel={v.muted ? 'ligar microfone' : 'desligar microfone'} onPress={v.toggleMute} />
        <IconButton icon={v.deafened ? 'headphones-off' : 'headphones'} mode={v.deafened ? 'contained' : 'contained-tonal'} containerColor={v.deafened ? c.errorContainer : undefined} iconColor={v.deafened ? c.onErrorContainer : undefined} accessibilityLabel={v.deafened ? 'reativar áudio' : 'ensurdecer'} onPress={v.toggleDeafen} />
        <IconButton icon={v.camera ? 'video' : 'video-off'} mode={v.camera ? 'contained' : 'contained-tonal'} disabled={!speak} accessibilityLabel={v.camera ? 'desligar câmera' : 'abrir câmera'} onPress={toggleCam} />
        {v.camera && <IconButton icon="camera-flip-outline" mode="contained-tonal" accessibilityLabel="virar câmera" onPress={() => setFront((f) => !f)} />}
        <IconButton icon="equalizer" mode={sound || musicOn ? 'contained' : 'contained-tonal'} accessibilityLabel="soundboard e música" onPress={() => setSound(true)} />
        <IconButton icon="phone-hangup" mode="contained" containerColor={c.error} iconColor={c.onError} accessibilityLabel="sair da sala" onPress={() => v.leave()} />
      </Surface>

      <BottomSheet visible={sound} onDismiss={() => setSound(false)} title="Soundboard e música">
        <SoundPanel table={table} enabled={speak} onOpenMusic={() => { setSound(false); setMusic(true); }} />
      </BottomSheet>
      <MusicBrowser table={table} visible={music} onDismiss={() => setMusic(false)} />
    </View>
  );
}
