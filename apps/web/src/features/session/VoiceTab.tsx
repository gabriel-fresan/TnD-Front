import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import GraphicEq from '@mui/icons-material/GraphicEq';
import MicOff from '@mui/icons-material/MicOff';
import { Table, canViewChannel, can, channelCan, channelKey, userName, useApp, useVoiceStore, useRoomPresence, roomOfChannel } from '@td/core';
import { UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';
import { CallControls, useElapsed } from '../voice/VoiceRoom';
import { joinCall, leaveCall, useMedia } from '../voice/callMedia';
import { Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useRemoteVoice } from '../voice/livekit';

function PeerVideo({ stream, label }: { stream: MediaStream; label: string }) {
  const r = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (r.current) r.current.srcObject = stream; }, [stream]);
  return <Box sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', bgcolor: '#000', aspectRatio: '16/9' }}><video ref={r} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} aria-label={`câmera de ${label}`} /><Typography variant="caption" sx={{ position: 'absolute', left: 6, bottom: 4, color: '#fff', textShadow: '0 0 3px #000' }}>{label}</Typography></Box>;
}

/** Aba “Voz” do mapa: quem está na sala, estado da sua chamada e atalhos, sem sair do mapa. */
export function VoiceTab({ table }: { table: Table }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId), users = useApp((s) => s.users);
  const rooms = useRoomPresence((s) => s.rooms);
  const v = useVoiceStore(), m = useMedia(), peers = useRemoteVoice((s) => s.peers);
  const voices = table.channels.filter((ch) => ch.kind === 'voice' && canViewChannel(table, meId, ch));
  const here = v.joinedKey?.startsWith(`${table.id}/`) ? voices.find((ch) => channelKey(table.id, ch.id) === v.joinedKey) : undefined;
  const elsewhere = !!v.joinedKey && !here;
  const elapsed = useElapsed(here ? v.startedAt : null);
  const speak = (chId: string) => { const ch = voices.find((x) => x.id === chId); return !!ch && can(table, meId, 'voice.speak') && channelCan(table, meId, ch, 'write'); };
  const speaking = !!here && !v.muted && m.level > 0.12;

  if (voices.length === 0) return <Box sx={{ p: 2 }}><Typography variant="body2" color="text.secondary">Esta mesa não tem canal de voz visível para você.</Typography></Box>;
  if (!here) return (
    <Box sx={{ p: 1.5 }}>
      <Typography variant="caption" color="text.secondary">Canais de voz</Typography>
      <Stack spacing={0.75} sx={{ mt: 0.5 }}>
        {voices.map((ch) => (
          <Box key={ch.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: 2, bgcolor: c.surfaceContainer }}>
            <GraphicEq fontSize="small" /><Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>{ch.name}</Typography><Typography variant="caption" color="text.secondary" noWrap component="div">{(rooms[roomOfChannel(table.id, ch.id)] ?? []).length ? `${(rooms[roomOfChannel(table.id, ch.id)] ?? []).map((p) => userName(users, p.userId)).join(', ')} na chamada` : 'Ninguém na chamada'}</Typography></Box>
            <Button size="small" variant="contained" disabled={!speak(ch.id)} onClick={async () => { if (elsewhere) await leaveCall(); await joinCall(channelKey(table.id, ch.id)); }}>Entrar</Button>
          </Box>
        ))}
      </Stack>
      {elsewhere && <Alert severity="warning" sx={{ mt: 1, py: 0 }}>Você está em outra chamada; entrar aqui a encerra.</Alert>}
      {!v.available && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Sem servidor: a sala funciona em modo local.</Typography>}
    </Box>
  );
  return (
    <Box sx={{ p: 1.5 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#2e7d32', flexShrink: 0 }} />
        <Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>{here.name}</Typography><Typography variant="caption" color="text.secondary">Conectado · {elapsed}{v.available ? '' : ' · modo local'}</Typography></Box>
      </Stack>
      <Stack spacing={0.5} sx={{ mb: 1.5 }}>
        {table.members.map((mm) => {
          const me = mm.userId === meId;
          return (
            <Box key={mm.userId} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ borderRadius: '50%', outline: me && speaking ? `2px solid ${c.primary}` : 'none', outlineOffset: 1, display: 'flex' }}><UserAvatar id={mm.userId} size={26} /></Box>
              <Typography variant="body2" noWrap sx={{ flex: 1 }}>{userName(users, mm.userId)}{me ? ' (você)' : ''}</Typography>
              {me ? <>{v.muted && <MicOff sx={{ fontSize: 16, color: c.error }} />}{speaking && <GraphicEq sx={{ fontSize: 16, color: c.primary }} />}{m.cam && <Chip size="small" label="câmera" sx={{ height: 18, fontSize: 10 }} />}</> : <Typography variant="caption" color="text.secondary">{peers[mm.userId] ? (peers[mm.userId].muted ? 'mudo' : 'na sala') : 'aguardando'}</Typography>}
            </Box>
          );
        })}
      </Stack>
      {(m.cam || table.members.some((mm) => peers[mm.userId]?.stream || peers[mm.userId]?.screen)) && <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 0.75, mb: 1.5 }}>
        {m.cam && <PeerVideo stream={m.cam} label="Você" />}
        {table.members.map((mm) => { const p = peers[mm.userId]; return mm.userId !== meId && (p?.screen ?? p?.stream) ? <PeerVideo key={mm.userId} stream={(p.screen ?? p.stream)!} label={userName(users, mm.userId)} /> : null; })}
      </Box>}
      <Box sx={{ display: 'flex', justifyContent: 'center' }}><CallControls table={table} speak={speak(here.id)} compact /></Box>
      <Button size="small" component={Link} to={`/tables/${table.id}/${here.id}`} sx={{ mt: 1, width: '100%' }}>Abrir a sala completa</Button>
    </Box>
  );
}
