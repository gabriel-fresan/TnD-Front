import { useLocalSearchParams } from 'expo-router';
import { can, canViewChannel, channelCan, chatConvId, findChannel, isMember, useApp, wikiScopeOf } from '@td/core';
import { Empty, Screen } from '../../../src/components/ui';
import { WikiWorkspace } from '../../../src/features/wiki/WikiWorkspace';
import { ChatThread } from '../../../src/components/ChatThread';
import { MapScreen } from '../../../src/features/session/SessionPanel';
import { VoiceRoom } from '../../../src/features/voice/VoiceRoom';
import { TableCharacters } from '../../../src/features/characters/TableCharacters';
import { NotesList } from '../../../src/features/notes/NotesList';
import { CalendarView } from '../../../src/features/calendar/CalendarView';

export default function Channel() {
  const { id = '', channel: channelParam = '' } = useLocalSearchParams<{ id: string; channel: string }>();
  const table = useApp((s) => s.tables.find((x) => x.id === id)), meId = useApp((s) => s.meId);
  const ch = findChannel(table, channelParam) ?? table?.channels.find((c) => c.kind === channelParam);
  if (!table || !isMember(table, meId) || !ch) return <Screen title="Canal" back><Empty>Sem acesso a este canal.</Empty></Screen>;
  if (!canViewChannel(table, meId, ch)) return <Screen title={ch.name} subtitle={table.name} back><Empty>Seu cargo não tem acesso a este canal.</Empty></Screen>;
  const P = (p: Parameters<typeof can>[2]) => can(table, meId, p);
  const write = channelCan(table, meId, ch, 'write');
  const wrap = (body: React.ReactNode, opts: { scroll?: boolean; padded?: boolean } = {}) => <Screen title={ch.name} subtitle={ch.description ?? table.name} back {...opts}>{body}</Screen>;
  switch (ch.kind) {
    case 'session': return <MapScreen table={table} channel={ch} />;
    case 'voice': return wrap(<VoiceRoom table={table} channel={ch} />, { scroll: false, padded: false });
    case 'chat': return wrap(<ChatThread tableId={table.id} conversationId={chatConvId(table.id, ch)} canSend={write && (ch.convId ? true : P('chat.send'))} />, { scroll: false, padded: false });
    case 'wiki': return wrap(<WikiWorkspace scope={wikiScopeOf(table.id, ch)} canWrite={write} />, { scroll: false, padded: false });
    case 'notes': return wrap(<NotesList tableId={table.id} channelId={ch.id} />);
    case 'calendar': return wrap(<CalendarView tableId={table.id} channelId={ch.id} />);
    case 'characters': return wrap(<TableCharacters table={table} section="pc" channel={ch} />);
    case 'npcs': return P('npcs.view') ? wrap(<TableCharacters table={table} section="npc" channel={ch} />) : wrap(<Empty>Seu cargo não pode ver NPCs.</Empty>);
  }
}
