import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, IconButton, Slider, Menu, MenuItem, Paper, Popover, Stack, Switch, Tooltip, Typography, FormControlLabel, ListSubheader } from '@mui/material';
import Mic from '@mui/icons-material/Mic';
import MicOff from '@mui/icons-material/MicOff';
import Videocam from '@mui/icons-material/Videocam';
import VideocamOff from '@mui/icons-material/VideocamOff';
import ScreenShare from '@mui/icons-material/ScreenShare';
import StopScreenShare from '@mui/icons-material/StopScreenShare';
import CallEnd from '@mui/icons-material/CallEnd';
import Headset from '@mui/icons-material/Headset';
import HeadsetOff from '@mui/icons-material/HeadsetOff';
import PlayArrow from '@mui/icons-material/PlayArrow';
import GraphicEq from '@mui/icons-material/GraphicEq';
import EmojiEmotions from '@mui/icons-material/EmojiEmotionsOutlined';
import Settings from '@mui/icons-material/SettingsOutlined';
import PushPin from '@mui/icons-material/PushPin';
import { Channel, Conversation, conversationTitle, Table, UsableItem, can, channelCan, channelKey, usableLibrary, useApp, useVoiceStore, broadcastSound, api, friendRequest, isGm, useRoomPresence, roomOfChannel, roomOfConversation, userName } from '@td/core';
import { useLibCtx } from '../../components/Emoji';
import { playSound } from '../../components/sound';
import { UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';
import { joinCall, leaveCall, useMedia } from './callMedia';
import { setPeerVolume, useRemoteVoice } from './livekit';
import { useNavigate } from 'react-router-dom';
import VolumeUp from '@mui/icons-material/VolumeUp';
import { playSfx } from './sfx';
import { PlayerBar } from './MusicPanel';

const SRC_LABEL = { table: 'Mesa', system: 'Sistema', personal: 'Meus' } as const;
const EMOJIS = ['👍', '😂', '🎲', '🔥', '❤️', '😱', '👏', '💀'];

export function useElapsed(since: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!since) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [since]);
  if (!since) return '00:00';
  const s = Math.max(0, Math.floor((now - since) / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60, p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}

function VideoEl({ stream, muted, mirror, contain }: { stream: MediaStream; muted?: boolean; mirror?: boolean; contain?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} style={{ width: '100%', height: '100%', objectFit: contain ? 'contain' : 'cover', transform: mirror ? 'scaleX(-1)' : undefined, background: '#000' }} />;
}

interface TileProps { id: string; name: string; stream?: MediaStream | null; speaking?: boolean; muted?: boolean; label?: string; mirror?: boolean; screen?: boolean; pinned?: boolean; onPin?: () => void; waiting?: boolean; fill?: boolean; volume?: number; onMenu?: (e: React.MouseEvent) => void }
/** Menu de botão direito de um participante: volume só para mim, mensagem direta, amizade e (para o mestre) silenciar/expulsar. */
function PersonMenu({ menu, onClose, vols, isMod, room, users, onDm }: { menu: { x: number; y: number; uid: string } | null; onClose: () => void; vols: Record<string, number>; isMod: boolean; room: string | null; users: { id: string; name: string; displayName?: string }[]; onDm: (uid: string) => void }) {
  const [note, setNote] = useState<string | null>(null);
  if (!menu) return null;
  const u = users.find((x) => x.id === menu.uid), name = u?.displayName || u?.name || 'Participante', vol = vols[menu.uid] ?? 1;
  const mod = (what: 'mute' | 'kick') => { onClose(); if (room) void api(`/voice/${encodeURIComponent(room)}/${what}`, { body: { userId: menu.uid } }).catch(() => undefined); };
  return (
    <Menu open anchorReference="anchorPosition" anchorPosition={{ top: menu.y, left: menu.x }} onClose={onClose} slotProps={{ paper: { sx: { minWidth: 240 } } }}>
      <ListSubheader sx={{ lineHeight: '32px' }}>{name}</ListSubheader>
      <Box sx={{ px: 2, py: 0.5, display: 'flex', alignItems: 'center', gap: 1 }} onKeyDown={(e) => e.stopPropagation()}>
        <VolumeUp fontSize="small" /><Slider size="small" min={0} max={1} step={0.05} value={vol} onChange={(_, x) => setPeerVolume(menu.uid, x as number)} aria-label={`volume de ${name}`} />
        <Typography variant="caption" sx={{ width: 34, textAlign: 'right' }}>{Math.round(vol * 100)}%</Typography>
      </Box>
      <MenuItem onClick={() => { setPeerVolume(menu.uid, vol === 0 ? 1 : 0); onClose(); }}>{vol === 0 ? 'Reativar o som para mim' : 'Silenciar para mim'}</MenuItem>
      <MenuItem onClick={() => { onDm(menu.uid); onClose(); }}>Mensagem direta</MenuItem>
      <MenuItem onClick={() => { void friendRequest(menu.uid).then((r) => setNote(r)).catch(() => undefined); onClose(); }}>Adicionar como amigo</MenuItem>
      {isMod && <MenuItem onClick={() => mod('mute')} sx={{ color: 'error.main' }}>Silenciar na sala (mestre)</MenuItem>}
      {isMod && <MenuItem onClick={() => mod('kick')} sx={{ color: 'error.main' }}>Remover da chamada (mestre)</MenuItem>}
      {note && null}
    </Menu>
  );
}

function Tile({ id, name, stream, speaking, muted, label, mirror, screen, pinned, onPin, waiting, fill, onMenu }: TileProps) {
  const { c } = useM3();
  return (
    <Box onContextMenu={onMenu} sx={{ position: 'relative', aspectRatio: fill ? undefined : '16 / 9', height: fill ? '100%' : undefined, minHeight: 0, bgcolor: waiting ? c.surfaceContainerLow : c.surfaceContainerHighest, borderRadius: 3, overflow: 'hidden', outline: speaking ? `3px solid ${c.primary}` : `1px solid ${waiting ? c.outlineVariant : 'transparent'}`, outlineOffset: -1, transition: 'outline-color .15s', '&:hover .pin': { opacity: 1 } }}>
      {stream ? <VideoEl stream={stream} muted mirror={mirror} contain={screen} /> : (
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: waiting ? 0.55 : 1 }}>
          <Box sx={{ borderRadius: '50%', boxShadow: speaking ? `0 0 0 6px ${c.primary}55` : 'none', transition: 'box-shadow .15s' }}><UserAvatar id={id} size={fill ? 96 : 72} /></Box>
        </Box>
      )}
      <Box sx={{ position: 'absolute', left: 10, bottom: 10, display: 'flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.25, borderRadius: 4, bgcolor: 'rgba(0,0,0,.62)', color: '#fff', maxWidth: 'calc(100% - 20px)' }}>
        {muted ? <MicOff sx={{ fontSize: 14, color: '#ffb4ab' }} /> : speaking ? <GraphicEq sx={{ fontSize: 14, color: '#b7f0b0' }} /> : null}
        <Typography variant="caption" noWrap>{label ?? name}{waiting ? ' · aguardando' : ''}</Typography>
      </Box>
      {onPin && <Tooltip title={pinned ? 'Soltar destaque' : 'Destacar'}><IconButton className="pin" size="small" aria-label="destacar" onClick={onPin} sx={{ position: 'absolute', top: 8, right: 8, opacity: pinned ? 1 : 0, bgcolor: 'rgba(0,0,0,.55)', color: '#fff', '&:hover': { bgcolor: 'rgba(0,0,0,.75)' } }}><PushPin sx={{ fontSize: 16 }} /></IconButton></Tooltip>}
    </Box>
  );
}

/** Soundboard: sons do sistema, da mesa e pessoais que o cargo permite. */
/** Soundpad (sons rápidos) em cima e o player de música embaixo, como um aparelho só. */
export function SoundPanel({ table, enabled }: { table: Table; enabled: boolean }) {
  return (
    <Box sx={{ width: 360, maxWidth: '100%' }}>
      <QuickSounds table={table} enabled={enabled} />
      <PlayerBar tableId={table.id} />
    </Box>
  );
}

function QuickSounds({ table, enabled }: { table: Table; enabled: boolean }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId); const ctx = useLibCtx();
  const sounds = usableLibrary(ctx, table.id, meId, 'sound');
  const play = (u: UsableItem) => { playSound(u.item.uri, u.item.volume ?? 1); broadcastSound(u); };
  return sounds.length === 0 ? <Typography variant="body2" color="text.secondary" sx={{ p: 2, maxWidth: 260 }}>Nenhum som disponível para o seu cargo. O sistema, a mesa e você podem adicionar sons nas bibliotecas.</Typography> : (
    <Box sx={{ p: 1.5, display: 'grid', gap: 1, gridTemplateColumns: 'repeat(3, 1fr)', maxHeight: 260, overflow: 'auto' }}>
      {sounds.map((u) => (
        <Button key={u.item.id} variant="contained" disableElevation disabled={!enabled} onClick={() => play(u)} sx={{ flexDirection: 'column', gap: 0.25, height: 68, minWidth: 0, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer, borderRadius: 3, px: 0.5, '&:hover': { bgcolor: c.secondaryContainer, filter: 'brightness(.95)' } }}>
          <PlayArrow fontSize="small" /><Typography variant="caption" noWrap sx={{ fontWeight: 500, maxWidth: '100%' }}>{u.item.name}</Typography>
        </Button>
      ))}
    </Box>
  );
}

function Settings_({ anchor, onClose }: { anchor: HTMLElement | null; onClose: () => void }) {
  const m = useMedia();
  return (
    <Menu anchorEl={anchor} open={!!anchor} onClose={onClose} anchorOrigin={{ vertical: 'top', horizontal: 'center' }} transformOrigin={{ vertical: 'bottom', horizontal: 'center' }} slotProps={{ paper: { sx: { width: 320 } } }}>
      <ListSubheader sx={{ bgcolor: 'transparent' }}>Microfone</ListSubheader>
      {m.mics.length === 0 && <MenuItem disabled>Nenhum dispositivo encontrado</MenuItem>}
      {m.mics.map((d, i) => <MenuItem key={d.deviceId || i} dense selected={m.prefs.micId === d.deviceId} onClick={() => void m.setPrefs({ micId: d.deviceId })}>{d.label || `Microfone ${i + 1}`}</MenuItem>)}
      <ListSubheader sx={{ bgcolor: 'transparent' }}>Câmera</ListSubheader>
      {m.cams.length === 0 && <MenuItem disabled>Nenhum dispositivo encontrado</MenuItem>}
      {m.cams.map((d, i) => <MenuItem key={d.deviceId || i} dense selected={m.prefs.camId === d.deviceId} onClick={() => void m.setPrefs({ camId: d.deviceId })}>{d.label || `Câmera ${i + 1}`}</MenuItem>)}
      <Box sx={{ px: 2, pt: 1 }}>
        <FormControlLabel control={<Switch size="small" checked={m.prefs.echo} onChange={(_, v) => void m.setPrefs({ echo: v })} />} label={<Typography variant="body2">Cancelar eco</Typography>} sx={{ display: 'flex' }} />
        <FormControlLabel control={<Switch size="small" checked={m.prefs.noise} onChange={(_, v) => void m.setPrefs({ noise: v })} />} label={<Typography variant="body2">Reduzir ruído</Typography>} sx={{ display: 'flex' }} />
        <FormControlLabel control={<Switch size="small" checked={m.prefs.agc} onChange={(_, v) => void m.setPrefs({ agc: v })} />} label={<Typography variant="body2">Ajuste automático de ganho</Typography>} sx={{ display: 'flex' }} />
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>{m.applied ? `O navegador aplicou: eco ${m.applied.echo ? 'sim' : 'não'} · ruído ${m.applied.noise ? 'sim' : 'não'} · ganho ${m.applied.agc ? 'sim' : 'não'}. É a supressão nativa do navegador, não um filtro de IA.` : 'Entre na chamada para ver o que o navegador aplicou.'}</Typography>
        <FormControlLabel control={<Switch size="small" checked={m.prefs.sfx} onChange={(_, v) => void m.setPrefs({ sfx: v })} />} label={<Typography variant="body2">Efeitos sonoros da chamada</Typography>} sx={{ display: 'flex' }} />
        {m.prefs.sfx && <><Slider size="small" min={0} max={1} step={0.05} value={m.prefs.sfxVolume} onChange={(_, x) => void m.setPrefs({ sfxVolume: x as number })} aria-label="volume dos efeitos" /></>}
        <FormControlLabel control={<Switch size="small" checked={m.prefs.mirror} onChange={(_, v) => void m.setPrefs({ mirror: v })} />} label={<Typography variant="body2">Espelhar minha câmera</Typography>} sx={{ display: 'flex' }} />
      </Box>
    </Menu>
  );
}

/** Botões de controle da chamada (usados na sala e na barra flutuante). */
export function CallControls({ table, speak, compact }: { table?: Table; speak: boolean; compact?: boolean }) {
  const { c } = useM3();
  const v = useVoiceStore(); const m = useMedia();
  const bar = useRef<HTMLDivElement>(null);   // os pop-ups abrem centralizados na barra de controles, não no botão
  const [sound, setSound] = useState<HTMLElement | null>(null), [emo, setEmo] = useState<HTMLElement | null>(null), [set, setSet] = useState<HTMLElement | null>(null);
  const canScreen = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;
  const btn = (on: boolean, danger?: boolean) => ({ bgcolor: danger ? c.errorContainer : on ? c.primaryContainer : c.secondaryContainer, color: danger ? c.onErrorContainer : on ? c.onPrimaryContainer : c.onSecondaryContainer, '&:hover': { filter: 'brightness(.95)', bgcolor: danger ? c.errorContainer : on ? c.primaryContainer : c.secondaryContainer } });
  return (
    <Box ref={bar} sx={{ display: 'inline-flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
      <Tooltip title={v.muted ? 'Ligar microfone' : 'Desligar microfone'}><span><IconButton aria-label={v.muted ? 'ligar microfone' : 'desligar microfone'} aria-pressed={v.muted} disabled={!speak} onClick={v.toggleMute} sx={btn(false, v.muted)}>{v.muted ? <MicOff /> : <Mic />}</IconButton></span></Tooltip>
      <Tooltip title={v.deafened ? 'Reativar áudio' : 'Ensurdecer'}><IconButton aria-label={v.deafened ? 'reativar áudio' : 'ensurdecer'} aria-pressed={v.deafened} onClick={v.toggleDeafen} sx={btn(false, v.deafened)}>{v.deafened ? <HeadsetOff /> : <Headset />}</IconButton></Tooltip>
      <Tooltip title={m.cam ? 'Desligar câmera' : 'Abrir câmera'}><span><IconButton aria-label={m.cam ? 'desligar câmera' : 'abrir câmera'} aria-pressed={!!m.cam} disabled={!speak} onClick={() => void m.toggleCam()} sx={btn(!!m.cam)}>{m.cam ? <Videocam /> : <VideocamOff />}</IconButton></span></Tooltip>
      <Tooltip title={m.scr ? 'Parar de compartilhar' : 'Compartilhar tela'}><span><IconButton aria-label={m.scr ? 'parar compartilhamento' : 'compartilhar tela'} aria-pressed={!!m.scr} disabled={!speak || !canScreen} onClick={() => void m.toggleScreen()} sx={btn(!!m.scr)}>{m.scr ? <StopScreenShare /> : <ScreenShare />}</IconButton></span></Tooltip>
      {!compact && <Tooltip title="Reações"><IconButton aria-label="reações" onClick={() => setEmo(emo ? null : bar.current)} sx={btn(false)}><EmojiEmotions /></IconButton></Tooltip>}
      {table && <Tooltip title="Soundboard e música"><IconButton aria-label="soundboard" onClick={() => setSound(sound ? null : bar.current)} sx={btn(!!sound)}><GraphicEq /></IconButton></Tooltip>}
      {!compact && <>
        <Tooltip title="Dispositivos e áudio"><IconButton aria-label="configurações da chamada" onClick={() => { void m.refreshDevices(); setSet(set ? null : bar.current); }} sx={btn(!!set)}><Settings /></IconButton></Tooltip>
      </>}
      <Tooltip title="Sair da chamada"><IconButton aria-label="sair da chamada" onClick={() => void leaveCall()} sx={{ bgcolor: c.error, color: c.onError, px: 2, borderRadius: 6, '&:hover': { bgcolor: c.error, filter: 'brightness(.92)' } }}><CallEnd /></IconButton></Tooltip>
      <Popover open={!!emo} anchorEl={emo} onClose={() => setEmo(null)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }} transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Stack direction="row" sx={{ p: 0.5 }}>{EMOJIS.map((e) => <IconButton key={e} aria-label={`reagir ${e}`} onClick={() => { m.react(e); setEmo(null); }} sx={{ fontSize: 22 }}>{e}</IconButton>)}</Stack>
      </Popover>
      {table && <Popover open={!!sound} anchorEl={sound} onClose={() => setSound(null)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }} transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}><SoundPanel table={table} enabled={speak} /></Popover>}
      <Settings_ anchor={set} onClose={() => setSet(null)} />
    </Box>
  );
}

/** Sala de chamada de um canal: palco com destaque, grade de participantes, indicador de fala e controles flutuantes. A chamada continua ao sair da tela. */
export function VoiceRoom({ table, channel, conv, onBack }: { table?: Table; channel?: Channel; conv?: Conversation; onBack?: () => void }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId);
  const users = useApp((s) => s.users);
  const key = conv ? `conv/${conv.id}` : channelKey(table!.id, channel!.id);
  const memberIds = conv ? conv.memberIds : table!.members.map((x) => x.userId);
  const title = conv ? conversationTitle(conv, users, meId) : channel!.name;
  const v = useVoiceStore(), m = useMedia();
  const present = useRoomPresence((s) => s.rooms[conv ? roomOfConversation(conv.id) : roomOfChannel(table!.id, channel!.id)]) ?? [];   // quem já está na chamada
  const joined = v.joinedKey === key, elsewhere = !!v.joinedKey && !joined;
  const speak = conv ? true : can(table, meId, 'voice.speak') && channelCan(table!, meId, channel!, 'write');
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices;
  const elapsed = useElapsed(joined ? v.startedAt : null);
  const speaking = joined && !v.muted && m.level > 0.12;
  const [pin, setPin] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; uid: string } | null>(null);
  const nav = useNavigate(), isMod = !!table && isGm(table, meId), roomName = useRemoteVoice((s) => s.room);
  const remote = useRemoteVoice((s) => s.peers), vols = useRemoteVoice((s) => s.volumes);
  const others = memberIds.filter((id) => id !== meId && (!v.available || remote[id])).map((userId) => ({ userId }));   // só quem está na sala ocupa espaço

  type T = TileProps & { k: string };
  const tiles: T[] = [];
  if (m.scr) tiles.push({ k: 'scr', id: meId, name: 'Você', stream: m.scr, label: 'Sua tela', screen: true, muted: false });
  tiles.push({ k: 'me', id: meId, name: 'Você', stream: m.cam, speaking, muted: v.muted, mirror: m.prefs.mirror, label: 'Você' });
  for (const o of others) {
    const pr = remote[o.userId], nm = useApp.getState().users.find((u) => u.id === o.userId)?.displayName || useApp.getState().users.find((u) => u.id === o.userId)?.name || 'Membro';
    tiles.push({ k: o.userId, id: o.userId, name: nm, waiting: !pr, stream: pr?.stream, speaking: !!pr?.speaking, muted: pr ? pr.muted : undefined, volume: vols[o.userId] ?? 1, onMenu: (e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, uid: o.userId }); } });
    if (pr?.screen) tiles.push({ k: `${o.userId}:scr`, id: o.userId, name: nm, stream: pr.screen, label: `Tela de ${nm}`, screen: true, muted: false });
  }
  const stage = tiles.find((t) => t.k === pin) ?? (m.scr ? tiles[0] : null);
  const [hideNoCam, setHideNoCam] = useState(false);
  const rest0 = stage ? tiles.filter((t) => t.k !== stage.k) : tiles;
  const rest = hideNoCam ? rest0.filter((t) => !!t.stream) : rest0;          // opção: esconder quem está sem câmera
  const hidden = rest0.filter((t) => !rest.includes(t));
  const n = rest.length; const gcols = n <= 2 ? Math.max(1, n) : n <= 4 ? 2 : n <= 9 ? 3 : 4;

  if (!joined) return (
    <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 2, md: 6 }, textAlign: 'center' }}>
      <Paper elevation={0} sx={{ p: 4, borderRadius: 4, bgcolor: c.surfaceContainerLow }}>
        <Box sx={{ width: 72, height: 72, mx: 'auto', mb: 2, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: c.primaryContainer, color: c.onPrimaryContainer }}><GraphicEq sx={{ fontSize: 36 }} /></Box>
        <Typography variant="h5">{title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>{conv ? (conv.kind === 'dm' ? 'Chamada privada' : 'Chamada em grupo') : channel!.description || 'Canal de voz da mesa'}</Typography>
        {present.length > 0 ? <>
          <Stack direction="row" spacing={-1} sx={{ justifyContent: 'center', mb: 0.5 }} aria-label="na chamada agora">{present.slice(0, 8).map((p) => <Box key={p.userId} sx={{ border: `2px solid ${c.surfaceContainerLow}`, borderRadius: '50%' }}><UserAvatar id={p.userId} size={40} /></Box>)}</Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>{present.slice(0, 3).map((p) => userName(users, p.userId)).join(', ')}{present.length > 3 ? ` e mais ${present.length - 3}` : ''} {present.length === 1 ? 'está' : 'estão'} na chamada</Typography>
        </> : <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>Ninguém na chamada agora</Typography>}
        {!v.available && <Alert severity="info" sx={{ mb: 2, textAlign: 'left' }}>Sem servidor, a sala funciona em modo local: câmera e tela aparecem só para você. Os outros entram quando o app estiver conectado.</Alert>}
        {!speak && <Alert severity="warning" sx={{ mb: 2, textAlign: 'left' }}>Seu cargo não pode falar neste canal.</Alert>}
        {!supported && <Alert severity="error" sx={{ mb: 2, textAlign: 'left' }}>Este navegador não oferece acesso a câmera/microfone.</Alert>}
        {elsewhere && <Alert severity="warning" sx={{ mb: 2, textAlign: 'left' }}>Você já está em outra chamada. Ao entrar aqui, ela será encerrada.</Alert>}
        {v.error && <Alert severity="error" onClose={() => v.setError(null)} sx={{ mb: 2, textAlign: 'left' }}>{v.error}</Alert>}
        <Button variant="contained" size="large" disabled={!supported || !speak} onClick={async () => { if (elsewhere) await leaveCall(); await joinCall(key); }} startIcon={<Mic />}>Entrar na chamada</Button>
      </Paper>
    </Box>
  );

  return (
    <Box sx={{ height: '100%', minHeight: 420, display: 'flex', flexDirection: 'column', maxWidth: 1280, mx: 'auto', position: 'relative' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#2e7d32' }} />
        <Typography variant="body2" sx={{ fontWeight: 500 }}>Conectado · {elapsed}</Typography>
        {onBack && <Button size="small" onClick={onBack} sx={{ ml: 'auto' }}>Voltar ao chat</Button>}
        <FormControlLabel sx={{ ml: 'auto', mr: 0 }} control={<Switch size="small" checked={hideNoCam} onChange={(_, x) => setHideNoCam(x)} />} label={<Typography variant="caption">Ocultar quem está sem câmera</Typography>} />
        <Typography variant="body2" color="text.secondary">· {others.length + 1} na sala{v.available ? '' : ' (modo local)'}</Typography>
      </Stack>
      {v.error && <Alert severity="error" onClose={() => v.setError(null)} sx={{ mb: 1.5 }}>{v.error}</Alert>}
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: { xs: 'column', md: stage ? 'row' : 'column' }, gap: 1.5, overflow: 'auto', pb: 2.5 }}>
        <PersonMenu menu={menu} onClose={() => setMenu(null)} vols={vols} isMod={isMod} room={roomName} users={users} onDm={(uid) => { const id = useApp.getState().openDm(uid); nav(`/social?c=${id}`); }} />
        {stage && <Box sx={{ flex: 1, minHeight: 260, minWidth: 0 }}><Tile {...stage} fill pinned onPin={() => setPin(null)} /></Box>}
        <Box sx={{ display: 'grid', gap: 1.5, flex: stage ? { md: '0 0 240px' } : 1, minHeight: 0, alignContent: stage ? 'start' : 'stretch',
          gridTemplateColumns: stage ? { xs: 'repeat(auto-fill, minmax(150px, 1fr))', md: '1fr' } : { xs: n > 1 ? 'repeat(2, 1fr)' : '1fr', md: `repeat(${gcols}, 1fr)` }, gridAutoRows: stage ? undefined : 'minmax(150px, 1fr)' }}>
          {rest.map((t) => <Tile key={t.k} {...t} fill={!stage} onPin={() => setPin(t.k)} />)}
          {rest.length === 0 && <Typography color="text.secondary" sx={{ gridColumn: '1 / -1', textAlign: 'center', alignSelf: 'center' }}>Ninguém está com a câmera aberta.</Typography>}
        </Box>
      </Box>
      {hidden.length > 0 && <Stack direction="row" spacing={1} sx={{ alignItems: 'center', pb: 1, flexWrap: 'wrap', rowGap: 0.5 }}><Typography variant="caption" color="text.secondary">Sem câmera:</Typography>{hidden.map((t) => <Chip key={t.k} size="small" avatar={<UserAvatar id={t.id} size={20} />} label={t.k === 'me' ? 'Você' : t.name} />)}</Stack>}
      <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        {m.reactions.map((r, i) => <Box key={r.id} sx={{ position: 'absolute', bottom: 90, left: `${20 + ((i * 17) % 60)}%`, fontSize: 36, animation: 'tdfloat 2.4s ease-out forwards', '@keyframes tdfloat': { from: { transform: 'translateY(0)', opacity: 1 }, to: { transform: 'translateY(-160px)', opacity: 0 } } }}>{r.emoji}</Box>)}
      </Box>
      <Paper elevation={3} sx={{ alignSelf: 'center', position: 'sticky', bottom: 8, p: 1, px: 1.5, borderRadius: 8, bgcolor: c.surfaceContainerHigh }}>
        <CallControls table={table} speak={speak} />
      </Paper>
    </Box>
  );
}
