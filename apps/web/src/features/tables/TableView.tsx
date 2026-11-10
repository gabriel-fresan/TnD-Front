import { Navigate, useParams } from 'react-router-dom';
import { Alert, Box, Typography } from '@mui/material';
import { can, canViewChannel, channelCan, chatConvId, findChannel, groupedChannels, isMember, useApp, wikiScopeOf } from '@td/core';
import { Empty } from '../../components/ui';
import { WikiWorkspace } from '../wiki/WikiWorkspace';
import { ChatThread } from '../../components/ChatThread';
import { SessionPanel } from '../session/SessionPanel';
import { VoiceRoom } from '../voice/VoiceRoom';
import { TableCharacters } from '../characters/TableCharacters';
import { NotesList } from '../notes/NotesPage';
import { CalendarView } from '../calendar/CalendarView';

/** Conteúdo de um canal da mesa (o cabeçalho e a navegação ficam no shell). */
export function TableView() {
  const { id = '', channelId } = useParams();
  const t = useApp((s) => s.tables.find((x) => x.id === id)), meId = useApp((s) => s.meId);
  if (!t) return <Empty>Mesa não encontrada.</Empty>;
  if (!isMember(t, meId)) return <Alert severity="warning">Você não participa desta mesa.</Alert>;
  if (!channelId) {
    const first = groupedChannels(t, meId).flatMap((g) => g.channels).find((c) => c.kind === 'session') ?? groupedChannels(t, meId).flatMap((g) => g.channels)[0];
    return first ? <Navigate to={`/tables/${id}/${first.id}`} replace /> : <Empty>Esta mesa ainda não tem canais.</Empty>;
  }
  const ch = findChannel(t, channelId) ?? t.channels.find((c) => c.kind === channelId);   // aceita links antigos (/session, /wiki…)
  if (!ch) return <Empty>Canal não encontrado.</Empty>;
  if (ch.id !== channelId) return <Navigate to={`/tables/${id}/${ch.id}`} replace />;
  if (!canViewChannel(t, meId, ch)) return <Alert severity="warning">Seu cargo não tem acesso a este canal.</Alert>;
  const P = (p: Parameters<typeof can>[2]) => can(t, meId, p);
  const write = channelCan(t, meId, ch, 'write');
  switch (ch.kind) {
    case 'session': return <SessionPanel table={t} channel={ch} />;
    case 'voice': return <VoiceRoom table={t} channel={ch} />;
    case 'chat': return <ChatThread tableId={t.id} conversationId={chatConvId(t.id, ch)} canSend={write && (ch.convId ? true : P('chat.send'))} height="100%" />;
    case 'wiki': return <WikiWorkspace scope={wikiScopeOf(t.id, ch)} canWrite={write} />;
    case 'notes': return <NotesList tableId={t.id} channelId={ch.id} />;
    case 'calendar': return <CalendarView tableId={t.id} channelId={ch.id} />;
    case 'characters': return <TableCharacters table={t} section="pc" channel={ch} />;
    case 'npcs': return P('npcs.view') ? <TableCharacters table={t} section="npc" channel={ch} /> : <Alert severity="warning">Seu cargo não pode ver NPCs e monstros.</Alert>;
    default: return <Box><Typography>Tipo de canal desconhecido.</Typography></Box>;
  }
}
