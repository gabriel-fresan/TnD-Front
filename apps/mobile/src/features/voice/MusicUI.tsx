import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Pressable, ScrollView, TextInput as RNInput, View } from 'react-native';
import { Button, Divider, Icon, IconButton, Menu, Modal, Portal, Surface, Text, TextInput } from 'react-native-paper';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Playlist, Table, Track, can, useApp } from '@td/core';
import { FormDialog, Tabs } from '../../components/ui';
import { useM3 } from '../../theme';
import { addFileTrack, useMusic } from './music';

/* ---------- arte gerada (mesma lógica de cor da web) ---------- */
const hue = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const hsl = (h: number, s: number, l: number) => { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + h / 30) % 12; const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * v).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const fmt = (t: number) => (isFinite(t) && t > 0 ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '0:00');
const AMB_ICON = { rain: 'weather-rainy', wind: 'weather-windy', fire: 'fire', drone: 'waveform' } as const;
const iconOf = (t: Track) => (t.src.kind === 'ambient' ? AMB_ICON[t.src.preset] : 'music-note');

function Art({ name, k = 0, round, children, style }: { name: string; k?: number; round?: boolean; children?: React.ReactNode; style?: object }) {
  const h = hue(name);
  return (
    <View style={[{ overflow: 'hidden', borderRadius: round ? 999 : 20 }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute' }}>
        <Defs><LinearGradient id={`g${h}${k}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={hsl(h, 60 - k, 40)} /><Stop offset="1" stopColor={hsl((h + 70) % 360, 65 - k, 55)} /></LinearGradient></Defs>
        <Rect width="100" height="100" fill={`url(#g${h}${k})`} />
      </Svg>
      {children}
    </View>
  );
}

/** Disco redondo; gira enquanto a música toca. */
export function Disc({ name, ambient, playing, size = 44 }: { name?: string; ambient?: boolean; playing: boolean; size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!playing) { spin.stopAnimation(); return; }
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true })); loop.start(); return () => loop.stop();
  }, [playing, spin]);
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ rotate: rot }] }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Art name={name ?? 'td'} round style={{ flex: 1, alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: size * 0.1 }}><Icon source={ambient ? 'cloud-outline' : 'music-note'} size={size * 0.38} color="rgba(255,255,255,.88)" /></View>
        <View style={{ position: 'absolute', top: size * 0.4, width: size * 0.2, height: size * 0.2, borderRadius: size, backgroundColor: 'rgba(0,0,0,.55)' }} />
      </Art>
    </Animated.View>
  );
}

/** Barra de posição: toque para ir a um ponto. */
function Seek({ pos, dur, disabled, onSeek }: { pos: number; dur: number; disabled?: boolean; onSeek: (s: number) => void }) {
  const { c } = useM3(); const [w, setW] = useState(1); const f = dur > 0 ? Math.min(1, pos / dur) : 0;
  return (
    <View>
      <Pressable disabled={disabled || !dur} accessibilityRole="adjustable" accessibilityLabel="posição da música" onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} onPress={(e) => onSeek((e.nativeEvent.locationX / w) * dur)} style={{ height: 22, justifyContent: 'center' }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.outlineVariant }}><View style={{ width: `${f * 100}%`, height: 4, borderRadius: 2, backgroundColor: disabled ? c.outline : c.primary }} /></View>
        <View style={{ position: 'absolute', left: `${f * 100}%`, marginLeft: -6, width: 12, height: 12, borderRadius: 6, backgroundColor: disabled ? c.outline : c.primary }} />
      </Pressable>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text variant="labelSmall" style={{ opacity: 0.7 }}>{fmt(pos)}</Text><Text variant="labelSmall" style={{ opacity: 0.7 }}>{dur ? fmt(dur) : ''}</Text></View>
    </View>
  );
}

/** Controles completos (anterior, play, próxima, aleatório, repetir, volume): usados no navegador de músicas. */
function Controls({ table }: { table: Table }) {
  const { c } = useM3(); const m = useMusic(); const meId = useApp((s) => s.meId); const ctl = can(table, meId, 'music.control');
  const mine = m.tableId === table.id && m.queue.length > 0; const lib = table.tracks ?? [];
  return (
    <View style={{ gap: 0 }}>
      <Seek pos={m.position} dur={m.duration} disabled={!ctl || !mine || m.queue[m.index]?.src.kind !== 'file'} onSeek={m.seek} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="shuffle-variant" accessibilityLabel="aleatório" disabled={!ctl} iconColor={m.shuffle ? c.primary : c.onSecondaryContainer} onPress={() => m.setShuffle(!m.shuffle)} style={{ margin: 0 }} />
        <IconButton icon="skip-previous" accessibilityLabel="faixa anterior" disabled={!ctl || !mine} iconColor={c.onSecondaryContainer} onPress={m.prev} style={{ margin: 0 }} />
        <IconButton icon={m.playing ? 'pause' : 'play'} mode="contained" size={28} accessibilityLabel={m.playing ? 'pausar' : 'tocar'} disabled={!ctl} containerColor={c.primary} iconColor={c.onPrimary} onPress={() => (mine ? m.toggle() : lib.length ? void m.play(table.id, lib, 0) : undefined)} style={{ margin: 0 }} />
        <IconButton icon="skip-next" accessibilityLabel="próxima faixa" disabled={!ctl || !mine} iconColor={c.onSecondaryContainer} onPress={m.next} style={{ margin: 0 }} />
        <IconButton icon={m.repeat === 'one' ? 'repeat-once' : 'repeat'} accessibilityLabel="repetir" disabled={!ctl} iconColor={m.repeat !== 'off' ? c.primary : c.onSecondaryContainer} onPress={m.cycleRepeat} style={{ margin: 0 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
        <IconButton icon="volume-low" size={18} accessibilityLabel="diminuir volume" disabled={!ctl} iconColor={c.onSecondaryContainer} onPress={() => m.setVolume(Math.max(0, +(m.volume - 0.1).toFixed(2)))} style={{ margin: 0 }} />
        <View style={{ flex: 1, maxWidth: 150, height: 4, borderRadius: 2, backgroundColor: c.outlineVariant }}><View style={{ width: `${m.volume * 100}%`, height: 4, borderRadius: 2, backgroundColor: c.primary }} /></View>
        <IconButton icon="volume-high" size={18} accessibilityLabel="aumentar volume" disabled={!ctl} iconColor={c.onSecondaryContainer} onPress={() => m.setVolume(Math.min(1, +(m.volume + 0.1).toFixed(2)))} style={{ margin: 0 }} />
      </View>
    </View>
  );
}

/** Barra compacta do player (como a da web): menu, título com posição, play/próxima e o disco girando. */
export function PlayerBar({ table, onOpen, style }: { table: Table; onOpen: () => void; style?: object }) {
  const { c } = useM3(); const m = useMusic(); const meId = useApp((s) => s.meId);
  const ctl = can(table, meId, 'music.control'); const mine = m.tableId === table.id && m.queue.length > 0; const cur = mine ? m.queue[m.index] : undefined;
  const f = m.duration > 0 ? Math.min(1, m.position / m.duration) : 0;
  return (
    <Surface elevation={2} style={[{ flexDirection: 'row', alignItems: 'center', gap: 2, height: 56, borderRadius: 28, backgroundColor: c.secondaryContainer, paddingLeft: 2, paddingRight: 8, overflow: 'hidden' }, style]}>
      <IconButton icon="playlist-music" accessibilityLabel="abrir músicas e fila" onPress={onOpen} iconColor={c.onSecondaryContainer} style={{ margin: 0 }} />
      <Pressable accessibilityRole="button" accessibilityLabel="abrir o player de música" onPress={onOpen} style={{ flex: 1, minWidth: 0, justifyContent: 'center', gap: 4 }}>
        <Text variant="labelLarge" numberOfLines={1} style={{ color: c.onSecondaryContainer }}>{cur?.name ?? (ctl ? 'Nada tocando' : 'Sem permissão')}</Text>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: c.outlineVariant }}><View style={{ width: `${f * 100}%`, height: 3, borderRadius: 2, backgroundColor: c.primary }} /></View>
      </Pressable>
      <IconButton icon={m.playing ? 'pause' : 'play'} accessibilityLabel={m.playing ? 'pausar' : 'tocar'} disabled={!ctl} onPress={() => (mine ? m.toggle() : (table.tracks ?? []).length ? void m.play(table.id, table.tracks!, 0) : onOpen())} iconColor={c.onSecondaryContainer} style={{ margin: 0 }} />
      <IconButton icon="skip-next" accessibilityLabel="próxima faixa" disabled={!ctl || !mine} onPress={m.next} iconColor={c.onSecondaryContainer} style={{ margin: 0 }} />
      <Disc name={cur?.name} ambient={cur?.src.kind === 'ambient'} playing={m.playing} size={40} />
    </Surface>
  );
}

/* ---------- navegador: biblioteca, playlists e fila ---------- */
function TrackTile({ t, on, playing, memberOf, ctl, onPlay, onQueue, menu }: { t: Track; on: boolean; playing: boolean; memberOf: number; ctl: boolean; onPlay: () => void; onQueue: () => void; menu: React.ReactNode }) {
  const { c } = useM3();
  return (
    <View style={{ width: '47%', aspectRatio: 1, borderRadius: 20, borderWidth: on ? 3 : 0, borderColor: c.primary, overflow: 'hidden' }}>
      <Pressable disabled={!ctl} onPress={onPlay} accessibilityRole="button" accessibilityLabel={`tocar ${t.name}`} style={{ flex: 1 }}>
        <Art name={t.name} style={{ flex: 1, borderRadius: 0 }}>
          <View style={{ position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,.4)', alignItems: 'center', justifyContent: 'center' }}><Icon source={t.src.kind === 'ambient' ? 'cloud-outline' : 'music-note'} size={14} color="#fff" /></View>
            {on && <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: c.primary, justifyContent: 'center' }}><Text style={{ color: c.onPrimary, fontSize: 11 }}>{playing ? 'tocando' : 'pausada'}</Text></View>}
          </View>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,.35)' }}>
            <Text variant="labelLarge" numberOfLines={1} style={{ color: '#fff' }}>{t.name}</Text>
            <Text variant="labelSmall" numberOfLines={1} style={{ color: 'rgba(255,255,255,.85)' }}>{t.artist ?? (t.src.kind === 'ambient' ? 'Ambiência' : '—')}{memberOf ? ` · ${memberOf} playlist${memberOf > 1 ? 's' : ''}` : ''}</Text>
          </View>
        </Art>
      </Pressable>
      <View style={{ position: 'absolute', top: 4, right: 4, flexDirection: 'row' }}>
        <IconButton icon="playlist-plus" size={18} accessibilityLabel={`adicionar ${t.name} à fila`} disabled={!ctl} onPress={onQueue} iconColor="#fff" containerColor="rgba(0,0,0,.45)" style={{ margin: 2, width: 30, height: 30 }} />
        {menu}
      </View>
    </View>
  );
}

export function MusicBrowser({ table, visible, onDismiss }: { table: Table; visible: boolean; onDismiss: () => void }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId);
  const st = useApp.getState();
  const tb = useApp((s) => s.tables.find((t) => t.id === table.id)) ?? table;
  const m = useMusic(); const ctl = can(tb, meId, 'music.control');
  const lib = tb.tracks ?? [], lists = tb.playlists ?? [];
  const [tab, setTab] = useState<'lib' | 'lists' | 'queue'>('lib'); const [q, setQ] = useState(''); const [openPl, setOpenPl] = useState<string | null>(null);
  const [name, setName] = useState(''); const [nameFor, setNameFor] = useState<null | { kind: 'new' | 'queue' | 'rename'; id?: string }>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const mine = m.tableId === tb.id && m.queue.length > 0; const cur = mine ? m.queue[m.index] : undefined;
  const byId = (ids: string[]) => ids.map((id) => lib.find((x) => x.id === id)).filter((x): x is Track => !!x);
  const pl = lists.find((p) => p.id === openPl);
  const shown = useMemo(() => { const base = pl ? byId(pl.trackIds) : lib; const n = q.trim().toLowerCase(); return n ? base.filter((t) => [t.name, t.artist, t.album].some((v) => v?.toLowerCase().includes(n))) : base; }, [lib, pl, q]);   // eslint-disable-line react-hooks/exhaustive-deps
  const memberOf = (id: string) => lists.filter((p) => p.trackIds.includes(id)).length;
  const play = (t: Track, list: Track[], src: string | null) => void m.play(tb.id, list, Math.max(0, list.findIndex((x) => x.id === t.id)), src);

  const trackMenu = (t: Track) => (
    <Menu visible={menuFor === t.id} onDismiss={() => setMenuFor(null)} anchor={<IconButton icon="dots-vertical" size={18} accessibilityLabel={`mais ações de ${t.name}`} disabled={!ctl} onPress={() => setMenuFor(t.id)} iconColor="#fff" containerColor="rgba(0,0,0,.45)" style={{ margin: 2, width: 30, height: 30 }} />}>
      {lists.map((p) => { const has = p.trackIds.includes(t.id); return <Menu.Item key={p.id} leadingIcon={has ? 'check' : 'playlist-plus'} title={p.name} onPress={() => { has ? st.removeFromPlaylist(tb.id, p.id, t.id) : st.addToPlaylist(tb.id, p.id, [t.id]); setMenuFor(null); }} />; })}
      {lists.length > 0 && <Divider />}
      {pl && <Menu.Item leadingIcon="arrow-left" title="Mover para antes" onPress={() => { st.moveInPlaylist(tb.id, pl.id, t.id, -1); setMenuFor(null); }} />}
      {pl && <Menu.Item leadingIcon="arrow-right" title="Mover para depois" onPress={() => { st.moveInPlaylist(tb.id, pl.id, t.id, 1); setMenuFor(null); }} />}
      {pl ? <Menu.Item leadingIcon="playlist-remove" title="Tirar da playlist" onPress={() => { st.removeFromPlaylist(tb.id, pl.id, t.id); setMenuFor(null); }} />
        : t.src.kind === 'file' && <Menu.Item leadingIcon="delete-outline" title="Excluir da biblioteca" onPress={() => { st.removeTrack(tb.id, t.id); setMenuFor(null); }} />}
    </Menu>
  );
  const plTile = (p: Playlist) => {
    const tracks = byId(p.trackIds); const on = m.source === p.id && mine;
    return (
      <View key={p.id} style={{ width: '47%', aspectRatio: 1, borderRadius: 20, borderWidth: on ? 3 : 0, borderColor: c.primary, overflow: 'hidden' }}>
        <Pressable onPress={() => setOpenPl(p.id)} accessibilityRole="button" accessibilityLabel={`abrir playlist ${p.name}`} style={{ flex: 1 }}>
          <Art name={p.name} k={25} style={{ flex: 1, borderRadius: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Icon source="playlist-music" size={46} color="rgba(255,255,255,.88)" />
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,.35)' }}><Text variant="labelLarge" numberOfLines={1} style={{ color: '#fff' }}>{p.name}</Text><Text variant="labelSmall" style={{ color: 'rgba(255,255,255,.85)' }}>{tracks.length} {tracks.length === 1 ? 'faixa' : 'faixas'}</Text></View>
          </Art>
        </Pressable>
        <View style={{ position: 'absolute', top: 4, right: 4, flexDirection: 'row' }}>
          <IconButton icon="play" size={18} accessibilityLabel={`tocar playlist ${p.name}`} disabled={!ctl || !tracks.length} onPress={() => void m.play(tb.id, tracks, 0, p.id)} iconColor="#fff" containerColor="rgba(0,0,0,.45)" style={{ margin: 2, width: 30, height: 30 }} />
          <Menu visible={menuFor === `p:${p.id}`} onDismiss={() => setMenuFor(null)} anchor={<IconButton icon="dots-vertical" size={18} accessibilityLabel={`mais ações da playlist ${p.name}`} onPress={() => setMenuFor(`p:${p.id}`)} iconColor="#fff" containerColor="rgba(0,0,0,.45)" style={{ margin: 2, width: 30, height: 30 }} />}>
            <Menu.Item leadingIcon="playlist-plus" title="Adicionar à fila" disabled={!tracks.length} onPress={() => { m.enqueue(tb.id, tracks); setMenuFor(null); }} />
            {ctl && <Menu.Item leadingIcon="pencil-outline" title="Renomear" onPress={() => { setMenuFor(null); setName(p.name); setNameFor({ kind: 'rename', id: p.id }); }} />}
            {ctl && <Menu.Item leadingIcon="arrow-left" title="Mover para antes" onPress={() => { st.movePlaylist(tb.id, p.id, -1); setMenuFor(null); }} />}
            {ctl && <Menu.Item leadingIcon="arrow-right" title="Mover para depois" onPress={() => { st.movePlaylist(tb.id, p.id, 1); setMenuFor(null); }} />}
            {ctl && <Menu.Item leadingIcon="delete-outline" title="Excluir playlist" onPress={() => { st.deletePlaylist(tb.id, p.id); setMenuFor(null); }} />}
          </Menu>
        </View>
      </View>
    );
  };
  const empty = (txt: string) => <Text style={{ textAlign: 'center', opacity: 0.7, padding: 28, width: '100%' }}>{txt}</Text>;

  return (
    <Portal>
      <Modal visible={visible} onDismiss={onDismiss} style={{ justifyContent: 'flex-end', margin: 0 }} contentContainerStyle={{ backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '92%', overflow: 'hidden' }}>
        <View style={{ alignItems: 'center', paddingTop: 8 }}><View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: c.outlineVariant }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 4, paddingTop: 4, gap: 4 }}>
          {pl ? <IconButton icon="arrow-left" accessibilityLabel="voltar às playlists" onPress={() => setOpenPl(null)} style={{ margin: 0 }} /> : null}
          <Text variant="titleLarge" numberOfLines={1} style={{ flex: 1, marginLeft: pl ? 0 : 8 }}>{pl ? pl.name : 'Músicas'}</Text>
          {pl && <IconButton icon="play-circle-outline" accessibilityLabel="tocar playlist" disabled={!ctl || !pl.trackIds.length} onPress={() => void m.play(tb.id, byId(pl.trackIds), 0, pl.id)} />}
          <IconButton icon="close" accessibilityLabel="fechar músicas" onPress={onDismiss} />
        </View>
        {!pl && <Tabs value={tab} onChange={(v) => setTab(v as typeof tab)} tabs={[{ value: 'lib', label: 'Músicas', icon: 'music-note' }, { value: 'lists', label: 'Playlists', icon: 'playlist-music' }, { value: 'queue', label: 'Fila', icon: 'format-list-numbered', badge: m.tableId === tb.id ? m.queue.length : 0 }]} />}
        {(tab === 'lib' || pl) && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 10, paddingHorizontal: 14, height: 44, borderRadius: 22, backgroundColor: c.surfaceContainerHigh }}>
            <Icon source="magnify" size={20} color={c.onSurfaceVariant} />
            <RNInput value={q} onChangeText={setQ} placeholder="Buscar por título, artista ou álbum" placeholderTextColor={c.onSurfaceVariant} accessibilityLabel="buscar músicas" style={{ flex: 1, color: c.onSurface, fontSize: 15, height: 44 }} />
            {!!q && <IconButton icon="close-circle" size={18} accessibilityLabel="limpar busca" onPress={() => setQ('')} style={{ margin: 0 }} />}
          </View>
        )}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignContent: 'flex-start' }}>
          {(tab === 'lib' || pl) && <>
            {shown.length === 0 && empty(pl ? 'Esta playlist está vazia. Use ⋮ nas músicas para adicioná-las.' : q ? 'Nada encontrado.' : 'A biblioteca desta mesa está vazia.')}
            {shown.map((t) => <TrackTile key={t.id} t={t} ctl={ctl} on={mine && cur?.id === t.id} playing={m.playing} memberOf={memberOf(t.id)} onPlay={() => play(t, shown, pl?.id ?? null)} onQueue={() => m.enqueue(tb.id, [t])} menu={trackMenu(t)} />)}
            {!pl && ctl && <Button mode="contained-tonal" icon="folder-music-outline" loading={busy} disabled={busy} onPress={async () => { setBusy(true); try { await addFileTrack(tb.id); } finally { setBusy(false); } }} style={{ width: '100%', marginTop: 6 }}>Adicionar música do aparelho</Button>}
          </>}
          {tab === 'lists' && !pl && <>
            {lists.length === 0 && empty('Nenhuma playlist ainda.')}
            {lists.map(plTile)}
            {ctl && <Button mode="contained-tonal" icon="plus" onPress={() => { setName(''); setNameFor({ kind: 'new' }); }} style={{ width: '100%', marginTop: 6 }}>Nova playlist</Button>}
          </>}
          {tab === 'queue' && !pl && <View style={{ width: '100%', gap: 2 }}>
            {!(m.tableId === tb.id && m.queue.length) && empty('A fila está vazia. Use “adicionar à fila” nas músicas e playlists.')}
            {m.tableId === tb.id && m.queue.map((t, i) => {
              const active = i === m.index;
              return (
                <View key={`${t.id}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, borderRadius: 14, backgroundColor: active ? c.secondaryContainer : undefined }}>
                  <Pressable disabled={!ctl} onPress={() => void m.play(tb.id, m.queue, i, m.source)} accessibilityRole="button" accessibilityLabel={`tocar ${t.name}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <Art name={t.name} style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}><Icon source={active && m.playing ? 'equalizer' : iconOf(t)} size={20} color="#fff" /></Art>
                    <View style={{ flex: 1, minWidth: 0 }}><Text variant="bodyMedium" numberOfLines={1} style={{ fontWeight: active ? '700' : '400' }}>{t.name}</Text><Text variant="bodySmall" numberOfLines={1} style={{ opacity: 0.7 }}>{t.artist ?? (t.src.kind === 'ambient' ? 'Ambiência' : '—')}</Text></View>
                  </Pressable>
                  {ctl && <>
                    <IconButton icon="arrow-up" size={18} accessibilityLabel={`subir ${t.name}`} disabled={i === 0} onPress={() => m.moveQueue(i, -1)} style={{ margin: 0 }} />
                    <IconButton icon="arrow-down" size={18} accessibilityLabel={`descer ${t.name}`} disabled={i === m.queue.length - 1} onPress={() => m.moveQueue(i, 1)} style={{ margin: 0 }} />
                    <IconButton icon="close" size={18} accessibilityLabel={`tirar ${t.name} da fila`} onPress={() => m.dequeue(i)} style={{ margin: 0 }} />
                  </>}
                </View>
              );
            })}
            {m.tableId === tb.id && m.queue.length > 0 && ctl && <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Button mode="contained-tonal" icon="content-save-outline" onPress={() => { setName(`Fila de ${new Date().toLocaleDateString('pt-BR')}`); setNameFor({ kind: 'queue' }); }} style={{ flex: 1 }}>Salvar como playlist</Button>
              <Button icon="close-circle-outline" onPress={m.clearQueue}>Limpar</Button>
            </View>}
          </View>}
        </ScrollView>

        {/* player completo embaixo, como no navegador da web */}
        <View style={{ backgroundColor: c.secondaryContainer, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Disc name={cur?.name} ambient={cur?.src.kind === 'ambient'} playing={m.playing} size={48} />
            <View style={{ flex: 1, minWidth: 0 }}><Text variant="titleSmall" numberOfLines={1} style={{ color: c.onSecondaryContainer }}>{cur?.name ?? (ctl ? 'Nada tocando' : 'Sem permissão para controlar')}</Text><Text variant="bodySmall" numberOfLines={1} style={{ color: c.onSecondaryContainer, opacity: 0.75 }}>{cur ? (cur.artist ?? (cur.src.kind === 'ambient' ? 'Ambiência' : tb.name)) : 'Escolha uma faixa acima'}</Text></View>
          </View>
          {!!m.error && <Text variant="labelSmall" style={{ color: c.error }}>{m.error}</Text>}
          <Controls table={tb} />
        </View>
      </Modal>
      <FormDialog visible={!!nameFor} title={nameFor?.kind === 'rename' ? 'Renomear playlist' : nameFor?.kind === 'queue' ? 'Salvar fila como playlist' : 'Nova playlist'} submitLabel={nameFor?.kind === 'rename' ? 'Salvar' : 'Criar'} disabled={!name.trim()} onDismiss={() => setNameFor(null)}
        onSubmit={() => { if (nameFor?.kind === 'rename' && nameFor.id) st.renamePlaylist(tb.id, nameFor.id, name.trim()); else st.addPlaylist(tb.id, name.trim(), nameFor?.kind === 'queue' && m.tableId === tb.id ? m.queue.map((t) => t.id) : []); setNameFor(null); setTab('lists'); }}>
        <TextInput mode="outlined" label="Nome" value={name} onChangeText={setName} autoFocus />
      </FormDialog>
    </Portal>
  );
}
