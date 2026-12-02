import type React from 'react';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Button, Icon, Surface, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const [sound, setSound] = useState(false), [music, setMusic] = useState(false), [pin, setPin] = useState<string | null>(null);
  const musicOn = useMusic((s) => s.playing);

  const insets = useSafeAreaInsets();
  const present = useRoomPresence((s) => s.rooms[roomOfChannel(table.id, channel.id)]) ?? [];
  const here = new Set(present.map((p) => p.userId));
  const tile = (id: string, name: string, children: React.ReactNode, o: { big?: boolean; wide?: boolean; muted?: boolean } = {}) => (
    <Pressable key={id} onPress={() => setPin(pin === id ? null : id)} accessibilityRole="button" accessibilityLabel={`${pin === id ? 'soltar' : 'destacar'} ${name}`}
      style={{ width: o.big || o.wide ? '100%' : '48.5%', aspectRatio: o.big ? 1.2 : o.wide ? 1.45 : 1, borderRadius: 28, overflow: 'hidden', backgroundColor: c.surfaceContainerHigh }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      {o.muted && <View style={{ position: 'absolute', top: 10, right: 10, width: 28, height: 28, borderRadius: 14, backgroundColor: c.errorContainer, alignItems: 'center', justifyContent: 'center' }}><Icon source="microphone-off" size={16} color={c.onErrorContainer} /></View>}
      <View style={{ position: 'absolute', left: 12, bottom: 12, right: 12, flexDirection: 'row' }}>
        <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: 'rgba(0,0,0,.5)', maxWidth: '100%' }}>
          <Text variant="labelMedium" numberOfLines={1} style={{ color: '#fff' }}>{name}</Text>
        </View>
      </View>
    </Pressable>
  );
  const me = (o: { big?: boolean; wide?: boolean }) => tile(meId, 'Você', v.camera && perm?.granted ? <CameraView style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} facing={front ? 'front' : 'back'} /> : <UserAvatar id={meId} size={o.big || o.wide ? 96 : 64} />, { ...o, muted: v.muted });
  const other = (userId: string, o: { big?: boolean; wide?: boolean }) => tile(userId, userName(users, userId), <UserAvatar id={userId} size={o.big || o.wide ? 96 : 64} />, o);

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

  const ids = [meId, ...present.map((p) => p.userId).filter((id) => id !== meId)];
  const stageId = pin && ids.includes(pin) ? pin : null;
  const rest = ids.filter((id) => id !== stageId);
  const wide = rest.length <= 2 && !stageId;
  const render = (id: string, o: { big?: boolean; wide?: boolean } = {}) => (id === meId ? me(o) : other(id, o));
  const Round = ({ icon, onPress, label, on, off, disabled }: { icon: string; onPress: () => void; label: string; on?: boolean; off?: boolean; disabled?: boolean }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.8 : 1, backgroundColor: off ? c.errorContainer : on ? c.primary : c.surfaceContainerHighest })}>
      <Icon source={icon} size={24} color={off ? c.onErrorContainer : on ? c.onPrimary : c.onSurface} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: c.surfaceContainerHigh }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#43a047' }} />
          <Text variant="labelLarge">{elapsed}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon source="account-multiple-outline" size={18} color={c.onSurfaceVariant} />
          <Text variant="labelLarge" style={{ color: c.onSurfaceVariant }}>{ids.length}{v.available ? '' : ' · local'}</Text>
        </View>
      </View>
      {!!v.error && <Text style={{ color: c.error, paddingHorizontal: 16 }}>{v.error}</Text>}
      <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 120 + insets.bottom, gap: 10 }}>
        {stageId && render(stageId, { big: true })}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{rest.map((id) => render(id, wide ? { wide: true } : {}))}</View>
        {ids.length > 1 && <Text variant="labelSmall" style={{ opacity: 0.5, textAlign: 'center' }}>Toque em alguém para destacar</Text>}
      </ScrollView>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, 12), alignItems: 'center' }}>
        <Surface elevation={3} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 40, padding: 8, backgroundColor: c.surfaceContainer }}>
          <Round icon={v.muted ? 'microphone-off' : 'microphone'} off={v.muted} disabled={!speak} label={v.muted ? 'ligar microfone' : 'desligar microfone'} onPress={v.toggleMute} />
          <Round icon={v.deafened ? 'headphones-off' : 'headphones'} off={v.deafened} label={v.deafened ? 'reativar áudio' : 'ensurdecer'} onPress={v.toggleDeafen} />
          <Round icon={v.camera ? 'video' : 'video-off'} on={v.camera} disabled={!speak} label={v.camera ? 'desligar câmera' : 'abrir câmera'} onPress={toggleCam} />
          {v.camera && <Round icon="camera-flip-outline" label="virar câmera" onPress={() => setFront((f) => !f)} />}
          <Round icon="music-note" on={sound || musicOn} label="soundboard e música" onPress={() => setSound(true)} />
          <Pressable accessibilityRole="button" accessibilityLabel="sair da sala" onPress={() => v.leave()} style={({ pressed }) => ({ height: 54, paddingHorizontal: 22, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: c.error, opacity: pressed ? 0.85 : 1 })}>
            <Icon source="phone-hangup" size={26} color={c.onError} />
          </Pressable>
        </Surface>
      </View>

      <BottomSheet visible={sound} onDismiss={() => setSound(false)} title="Soundboard e música">
        <SoundPanel table={table} enabled={speak} onOpenMusic={() => { setSound(false); setMusic(true); }} />
      </BottomSheet>
      <MusicBrowser table={table} visible={music} onDismiss={() => setMusic(false)} />
    </View>
  );
}
