import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import { Link, useSearchParams } from 'react-router-dom';
import GraphicEq from '@mui/icons-material/GraphicEq';
import OpenInNew from '@mui/icons-material/OpenInNew';
import Mic from '@mui/icons-material/Mic';
import MicOff from '@mui/icons-material/MicOff';
import CallEnd from '@mui/icons-material/CallEnd';
import { conversationTitle, findChannel, useApp, useVoiceStore } from '@td/core';
import { useM3 } from '../theme';
import { leaveCall } from '../features/voice/callMedia';
import { useElapsed } from '../features/voice/VoiceRoom';
import { useRouteContext } from './routeContext';

/** Barra de chamada ativa, visível em todo o app (menos na própria sala). Toque para voltar à sala. */
export function CallBar() {
  const { c } = useM3();
  const v = useVoiceStore(); const ctx = useRouteContext();
  const tables = useApp((s) => s.tables), convs = useApp((s) => s.conversations), users = useApp((s) => s.users), meId = useApp((s) => s.meId); const [sp] = useSearchParams();
  const elapsed = useElapsed(v.startedAt);
  if (!v.joinedKey) return null;
  const isConv = v.joinedKey.startsWith('conv/'); const [tableId, channelId] = v.joinedKey.split('/');
  const conv = isConv ? convs.find((x) => x.id === channelId) : undefined;
  const back = isConv ? `/social?c=${channelId}&call=1` : `/tables/${tableId}/${channelId}`;
  if (!isConv && ctx.kind === 'table' && ctx.tableId === tableId && ctx.channelId === channelId) return null;
  if (isConv && ctx.kind === 'social' && ctx.page === 'chats' && sp.get('c') === channelId && sp.get('call') === '1') return null;
  const table = isConv ? undefined : tables.find((t) => t.id === tableId), ch = table ? findChannel(table, channelId) : undefined;
  return (
    <Box role="region" aria-label="chamada em andamento" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 1.5, pr: 0.5, height: 44, borderRadius: 7, bgcolor: c.primaryContainer, color: c.onPrimaryContainer, minWidth: 0, flexShrink: 1 }}>
      <GraphicEq fontSize="small" />
      <Box sx={{ minWidth: 0, mr: 0.5 }}>
        <Typography variant="body2" noWrap sx={{ fontWeight: 500, lineHeight: 1.2 }}>{conv ? conversationTitle(conv, users, meId) : ch?.name ?? 'Chamada'}</Typography>
        <Typography variant="caption" noWrap sx={{ opacity: 0.8, lineHeight: 1 }}>{conv ? (conv.kind === 'dm' ? 'Chamada privada' : 'Grupo') : table?.name} · {elapsed}</Typography>
      </Box>
      <Tooltip title={v.muted ? 'Ligar microfone' : 'Silenciar'}><IconButton size="small" aria-label={v.muted ? 'ligar microfone' : 'silenciar'} onClick={v.toggleMute} sx={{ color: 'inherit' }}>{v.muted ? <MicOff fontSize="small" /> : <Mic fontSize="small" />}</IconButton></Tooltip>
      <Tooltip title="Voltar à chamada"><IconButton size="small" component={Link} to={back} aria-label="voltar à chamada" sx={{ color: 'inherit' }}><OpenInNew fontSize="small" /></IconButton></Tooltip>
      <Tooltip title="Sair da chamada"><IconButton size="small" aria-label="sair da chamada" onClick={() => void leaveCall()} sx={{ bgcolor: c.error, color: c.onError, '&:hover': { bgcolor: c.error } }}><CallEnd fontSize="small" /></IconButton></Tooltip>
    </Box>
  );
}
