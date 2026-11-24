import { create } from 'zustand';
import { api, onRemoteEvent, useSession } from './remote';
import { useApp } from './app-store';
import type { ID } from './types';

/** Quem está em cada sala de voz, mesmo sem estar nela: estado inicial por GET /voice/rooms e depois pelos eventos voice.* da sala. */
export interface RoomPerson { userId: ID; muted?: boolean; deafened?: boolean; camera?: boolean; screen?: boolean; speaking?: boolean }
/** `room` é o nome do servidor: `voice:<mesa>/<canal>` ou `dm:<conversa>`. */
export const useRoomPresence = create<{ rooms: Record<string, RoomPerson[]> }>(() => ({ rooms: {} }));
export const roomOfChannel = (tableId: ID, channelId: ID) => `voice:${tableId}/${channelId}`;
export const roomOfConversation = (convId: ID) => `dm:${convId}`;
const set = (room: string, list: RoomPerson[]) => useRoomPresence.setState((s) => ({ rooms: { ...s.rooms, [room]: list } }));

interface RoomRow { room: string; participants?: RoomPerson[] }
/** Relê a presença das mesas e conversas deste usuário. */
export async function loadPresence(): Promise<void> {
  if (!useSession.getState().refreshToken) return;
  const s = useApp.getState(), tables = s.tables.filter((t) => t.members.some((m) => m.userId === s.meId) && t.channels.some((c) => c.kind === 'voice'));
  const convs = s.conversations.filter((c) => c.kind !== 'table' && c.memberIds.includes(s.meId)).map((c) => c.id).slice(0, 50);
  const jobs: Promise<unknown>[] = tables.map((t) => api<RoomRow[]>(`/voice/rooms?tableId=${encodeURIComponent(t.id)}`).then((rows) => rows.forEach((r) => set(r.room, r.participants ?? []))).catch(() => undefined));
  if (convs.length) jobs.push(api<RoomRow[]>(`/voice/rooms?conversationIds=${convs.map(encodeURIComponent).join(',')}`).then((rows) => rows.forEach((r) => set(r.room, r.participants ?? []))).catch(() => undefined));
  await Promise.all(jobs);
}

/** Liga a presença: carrega agora, a cada minuto e com os eventos ao vivo. Devolve a função que desliga. */
export function startPresence(): () => void {
  void loadPresence();
  const timer = setInterval(() => void loadPresence(), 60000);
  const off = onRemoteEvent((e) => {
    const room = typeof e.room === 'string' ? e.room : ''; if (!room) return;
    const cur = useRoomPresence.getState().rooms[room] ?? [];
    if (e.type === 'voice.joined' || e.type === 'voice.state') {
      const p = e as unknown as RoomPerson; if (!p.userId) return;
      set(room, cur.some((x) => x.userId === p.userId) ? cur.map((x) => (x.userId === p.userId ? { ...x, ...p } : x)) : [...cur, p]);
    } else if (e.type === 'voice.left' || e.type === 'voice.kicked') set(room, cur.filter((x) => x.userId !== e.userId));
  });
  return () => { clearInterval(timer); off(); };
}
