import type { Category, Channel, ChannelKind, ID, Table, WikiScope } from './types';
import { can } from './permissions';

/** IDs dos canais padrão (iguais em toda mesa; as chaves de dados incluem o id da mesa). */
export const DEFAULT_CH = { session: 'c-session', voice: 'c-voice', chat: 'c-chat', wiki: 'c-wiki', notes: 'c-notes', calendar: 'c-calendar', characters: 'c-characters', npcs: 'c-npcs' } as const;

export const CHANNEL_KINDS: { kind: ChannelKind; label: string; multiple: boolean; icon: string }[] = [
  { kind: 'session', label: 'Mapa e dados', multiple: true, icon: 'map' },
  { kind: 'voice', label: 'Voz e vídeo', multiple: true, icon: 'voice' },
  { kind: 'chat', label: 'Chat', multiple: true, icon: 'chat' },
  { kind: 'wiki', label: 'Wiki', multiple: true, icon: 'wiki' },
  { kind: 'notes', label: 'Notas', multiple: true, icon: 'notes' },
  { kind: 'calendar', label: 'Calendário', multiple: true, icon: 'calendar' },
  { kind: 'characters', label: 'Personagens dos jogadores', multiple: true, icon: 'person' },
  { kind: 'npcs', label: 'NPCs e monstros', multiple: true, icon: 'npc' },
];
export const kindLabel = (k: ChannelKind) => CHANNEL_KINDS.find((x) => x.kind === k)?.label ?? k;

export function defaultChannels(): { categories: Category[]; channels: Channel[] } {
  const C = DEFAULT_CH;
  return {
    categories: [
      { id: 'cat-session', name: 'Sessão' }, { id: 'cat-chat', name: 'Conversas' },
      { id: 'cat-know', name: 'Conhecimento' }, { id: 'cat-people', name: 'Personagens' },
    ],
    channels: [
      { id: C.session, categoryId: 'cat-session', kind: 'session', name: 'Mapa e dados' },
      { id: C.voice, categoryId: 'cat-session', kind: 'voice', name: 'Voz' },
      { id: C.calendar, categoryId: 'cat-session', kind: 'calendar', name: 'Calendário' },
      { id: C.chat, categoryId: 'cat-chat', kind: 'chat', name: 'Chat da mesa' },
      { id: C.wiki, categoryId: 'cat-know', kind: 'wiki', name: 'Wiki da mesa' },
      { id: C.notes, categoryId: 'cat-know', kind: 'notes', name: 'Minhas notas' },
      { id: C.characters, categoryId: 'cat-people', kind: 'characters', name: 'Jogadores' },
      { id: C.npcs, categoryId: 'cat-people', kind: 'npcs', name: 'NPCs e monstros' },
    ],
  };
}

/** Chave de dados do mapa/voz de um canal. */
export const channelKey = (tableId: ID, channelId: ID) => `${tableId}/${channelId}`;
/** Conversa de um canal de chat (o padrão mantém o id antigo `table:<id>`). */
export const chatConvId = (tableId: ID, ch: Channel) => ch.convId ?? (ch.id === DEFAULT_CH.chat ? `table:${tableId}` : `ch:${tableId}:${ch.id}`);
export const wikiScopeOf = (tableId: ID, ch: Channel): WikiScope => ({ kind: 'table', id: tableId, ...(ch.id === DEFAULT_CH.wiki ? {} : { ch: ch.id }) });

export const findChannel = (t: Table | undefined, id: ID | undefined) => t?.channels.find((c) => c.id === id);
/** Aceita id de canal ou o nome antigo do tipo (`session`, `wiki`…) → primeiro canal desse tipo. */
export const resolveChannel = (t: Table | undefined, param: string | undefined): Channel | undefined =>
  findChannel(t, param) ?? t?.channels.find((c) => c.kind === param);

export function channelCan(t: Table | undefined, userId: ID, ch: Channel, action: 'view' | 'write'): boolean {
  if (!t) return false;
  if (t.gmId === userId) return true;
  const m = t.members.find((x) => x.userId === userId);
  if (!m) return false;
  const list = ch.access?.[action];
  return !list || list.length === 0 || m.roleIds.some((r) => list.includes(r));
}
/** Está oculto para esse usuário (para todos, para um cargo ou para uma pessoa)? */
export const isHiddenFrom = (t: Table, userId: ID, e: { hidden?: boolean; hiddenFrom?: { roles?: ID[]; users?: ID[] } }) => {
  if (e.hidden) return true;
  if (e.hiddenFrom?.users?.includes(userId)) return true;
  const roles = t.members.find((m) => m.userId === userId)?.roleIds ?? [];
  return !!e.hiddenFrom?.roles?.some((r) => roles.includes(r));
};
export const canViewChannel = (t: Table | undefined, userId: ID, ch: Channel) => {
  if (!t || !channelCan(t, userId, ch, 'view')) return false;
  if (can(t, userId, 'channels.manage')) return true;
  const cat = t.categories.find((x) => x.id === ch.categoryId);
  return !isHiddenFrom(t, userId, ch) && !(cat && isHiddenFrom(t, userId, cat));
};

/** Categorias com seus canais visíveis para o usuário (categorias vazias somem para quem não gerencia). */
export function groupedChannels(t: Table | undefined, userId: ID) {
  if (!t) return [];
  const manage = can(t, userId, 'channels.manage');
  return t.categories
    .map((category) => ({ category, channels: t.channels.filter((c) => c.categoryId === category.id && canViewChannel(t, userId, c)) }))
    .filter((g) => manage || (g.channels.length > 0 && !isHiddenFrom(t, userId, g.category)));
}

/* ---------- Reordenação (funções puras) ---------- */
const swap = <T,>(a: T[], i: number, j: number) => { const n = [...a]; [n[i], n[j]] = [n[j], n[i]]; return n; };
export function moveCategoryBy(cats: Category[], id: ID, dir: -1 | 1): Category[] {
  const i = cats.findIndex((c) => c.id === id), j = i + dir;
  return i < 0 || j < 0 || j >= cats.length ? cats : swap(cats, i, j);
}
/** Sobe/desce um canal dentro da categoria; nas pontas passa para a categoria vizinha. */
export function moveChannelBy(cats: Category[], chs: Channel[], id: ID, dir: -1 | 1): Channel[] {
  const ch = chs.find((c) => c.id === id); if (!ch) return chs;
  const same = chs.filter((c) => c.categoryId === ch.categoryId), k = same.findIndex((c) => c.id === id), t = same[k + dir];
  if (t) { const i = chs.findIndex((c) => c.id === id), j = chs.findIndex((c) => c.id === t.id); return swap(chs, i, j); }
  const ci = cats.findIndex((c) => c.id === ch.categoryId), next = cats[ci + dir];
  return next ? placeChannel(chs, id, next.id, dir === -1 ? Number.MAX_SAFE_INTEGER : 0) : chs;
}
/** Coloca o canal na posição `index` (0..n) de uma categoria (usado por arrastar e soltar). */
export function placeChannel(chs: Channel[], id: ID, categoryId: ID, index: number): Channel[] {
  const ch = chs.find((c) => c.id === id); if (!ch) return chs;
  const rest = chs.filter((c) => c.id !== id);
  const inCat = rest.filter((c) => c.categoryId === categoryId);
  const idx = Math.max(0, Math.min(index, inCat.length));
  const anchor = inCat[idx]; // insere antes deste
  const moved = { ...ch, categoryId };
  if (anchor) { const at = rest.findIndex((c) => c.id === anchor.id); return [...rest.slice(0, at), moved, ...rest.slice(at)]; }
  const last = inCat.at(-1);
  if (last) { const at = rest.findIndex((c) => c.id === last.id); return [...rest.slice(0, at + 1), moved, ...rest.slice(at + 1)]; }
  return [...rest, moved];
}

/** Personagens/NPCs que pertencem a um canal. Sem canal definido (ou canal apagado), caem no primeiro canal daquele tipo: assim dá para ter um canal por grupo (party). */
export function charactersInChannel<C extends { channelId?: string | null; tableId: string | null }>(chars: C[], table: { id: string; channels: Channel[] }, channel: Channel): C[] {
  const same = table.channels.filter((c) => c.kind === channel.kind);
  const first = same[0]?.id === channel.id;
  return chars.filter((c) => c.tableId === table.id && (c.channelId === channel.id || (first && (!c.channelId || !same.some((s) => s.id === c.channelId)))));
}
