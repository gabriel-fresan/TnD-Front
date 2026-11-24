import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import * as seed from './seed';
import { seedAssets } from './seed';
import { storageProxy } from './storage';
import { pushOutbox } from './sync';
import { fromLegacy, LegacyBlock, normTemplate, templateFields } from './sheet';
import { ALL_PERMISSIONS, ROLE_CO, ROLE_GM, ROLE_PLAYER, can, defaultRoles } from './permissions';
import { DEFAULT_CH, defaultChannels, moveCategoryBy, moveChannelBy, placeChannel } from './channels';
import { hashPassword, newSalt } from './hash';
import { hideSampleSounds, normCode, uniqueCode } from './library';
import { useMapStore } from './map-store';
import type {
  Category, Track, Friendship, SavedMap, SavedSheet, LibItem, AssetPreset, CalEvent, Channel, ChannelKind, Character, CharacterKind, Permission, RoleDef, Conversation, FieldValue, ID, Message, Note, OutboxItem, Rsvp, System, SystemSheet, Table, User, WikiPage, WikiScope, SheetTemplate,
  Attachment,
} from './types';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
export const isGm = (t: Table | undefined, userId: ID) => !!t && t.gmId === userId;
export const isMember = (t: Table | undefined, userId: ID) => !!t && t.members.some((m) => m.userId === userId);

interface Data {
  meId: ID; users: User[]; systems: System[]; tables: Table[]; pages: WikiPage[];
  characters: Character[]; notes: Note[]; conversations: Conversation[]; messages: Message[]; outbox: OutboxItem[]; events: CalEvent[]; friendships: Friendship[]; savedMaps: SavedMap[]; savedSheets: SavedSheet[];
}
const initial = (): Data => ({
  meId: 'u1', users: seed.users, systems: seed.systems, tables: seed.tables, pages: seed.wikiPages,
  characters: seed.characters, notes: seed.notes, conversations: seed.conversations, messages: seed.messages, outbox: [], events: seed.events, friendships: seed.friendships, savedMaps: seed.libraryMaps, savedSheets: seed.librarySheets,
});

/** Autor do conteúdo oficial (sistemas, fichas e mapas que já vêm no Explorar) no modo limpo. */
/** Próxima posição de nota do dono (cabe no inteiro de 32 bits do servidor). */
export const nextOrder = (notes: Note[], ownerId: ID) => notes.filter((n) => n.ownerId === ownerId).reduce((m, n) => Math.max(m, n.order ?? 0), 0) + 1;
/** Renumera as notas de cada dono na ordem atual, quando alguma posição não cabe em 32 bits. */
export function renumberNotes(notes: Note[]): Note[] {
  if (!notes.some((n) => (n.order ?? 0) > 2147483647)) return notes;
  const rank = new Map<ID, number>();
  for (const owner of new Set(notes.map((n) => n.ownerId))) notes.filter((n) => n.ownerId === owner).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).forEach((n, i) => rank.set(n.id, i + 1));
  return notes.map((n) => ({ ...n, order: rank.get(n.id) ?? 1 }));
}
export const OFFICIAL_ID = 'td-oficial';
let clean = false;
/** Modo limpo (site público): começa sem mesas, conversas nem contas de exemplo; só o catálogo do Explorar. */
export const isCleanMode = () => clean;
export function cleanData(): Data {
  const by = <T extends object>(x: T, k: 'authorId' | 'ownerId'): T => ({ ...x, [k]: OFFICIAL_ID });
  return {
    meId: '', users: [{ id: OFFICIAL_ID, name: 'Tables and Dices', handle: 'tablesanddices', pinnedTables: [], createdAt: Date.now() }],
    systems: seed.systems.map((x) => by(x, 'authorId')), pages: seed.wikiPages.filter((x) => x.scope.kind === 'system').map((x) => by(x, 'authorId')),
    tables: [], characters: [], notes: [], conversations: [], messages: [], outbox: [], events: [], friendships: [],
    savedMaps: seed.libraryMaps.map((x) => by(x, 'ownerId')), savedSheets: seed.librarySheets.map((x) => by(x, 'ownerId')),
  };
}

interface Actions {
  switchUser: (id: ID) => void;
  resetDemo: () => void;
  flushOutbox: () => Promise<boolean>;
  // sistemas
  createSystem: (name: string, summary: string) => ID;
  updateSystem: (id: ID, patch: Partial<Pick<System, 'name' | 'summary' | 'published' | 'tags'>>) => void;
  setTemplate: (id: ID, t: SheetTemplate) => void;
  // mesas
  updateTable: (tableId: ID, patch: Partial<Pick<Table, 'name' | 'description' | 'color' | 'banner'>>) => void;
  // música da chamada: biblioteca de faixas da mesa + playlists (que só referenciam faixas)
  addTrack: (tableId: ID, track: Omit<Track, 'id'> & { id?: ID }, playlistId?: ID | null) => ID | null;
  updateTrack: (tableId: ID, id: ID, patch: Partial<Pick<Track, 'name' | 'artist' | 'album'>>) => void;
  removeTrack: (tableId: ID, trackId: ID) => void;
  addPlaylist: (tableId: ID, name: string, trackIds?: ID[]) => ID | null;
  renamePlaylist: (tableId: ID, id: ID, name: string) => void;
  deletePlaylist: (tableId: ID, id: ID) => void;
  movePlaylist: (tableId: ID, id: ID, dir: -1 | 1) => void;
  addToPlaylist: (tableId: ID, playlistId: ID, trackIds: ID[]) => void;
  removeFromPlaylist: (tableId: ID, playlistId: ID, trackId: ID) => void;
  moveInPlaylist: (tableId: ID, playlistId: ID, trackId: ID, dir: -1 | 1) => void;
  // biblioteca de emojis e sons (sistema, mesa ou pessoal)
  addLibItem: (target: { kind: 'system' | 'table' | 'user'; id: ID }, item: Omit<LibItem, 'id' | 'code'> & { code?: string }) => ID | null;
  updateLibItem: (target: { kind: 'system' | 'table' | 'user'; id: ID }, itemId: ID, patch: Partial<Pick<LibItem, 'name' | 'code' | 'volume' | 'characterId'>>) => void;
  removeLibItem: (target: { kind: 'system' | 'table' | 'user'; id: ID }, itemId: ID) => void;
  // canais e categorias
  addCategory: (tableId: ID, name: string) => ID;
  renameCategory: (tableId: ID, id: ID, name: string) => void;
  updateCategory: (tableId: ID, id: ID, patch: Partial<Omit<Category, 'id'>>) => void;
  deleteCategory: (tableId: ID, id: ID) => void;
  moveCategory: (tableId: ID, id: ID, dir: -1 | 1) => void;
  addChannel: (i: { tableId: ID; categoryId: ID; kind: ChannelKind; name: string }) => ID;
  updateChannel: (tableId: ID, id: ID, patch: Partial<Omit<Channel, 'id' | 'kind'>>) => void;
  deleteChannel: (tableId: ID, id: ID) => void;
  moveChannel: (tableId: ID, id: ID, dir: -1 | 1) => void;
  placeChannel: (tableId: ID, id: ID, categoryId: ID, index: number) => void;
  // calendário
  saveEvent: (e: Omit<CalEvent, 'id' | 'rsvp' | 'createdBy'> & { id?: ID }) => ID;
  deleteEvent: (id: ID) => void;
  setRsvp: (eventId: ID, occurrence: number, rsvp: Rsvp | null) => void;
  // conta
  updateProfile: (patch: Partial<Pick<User, 'name' | 'displayName' | 'pronouns' | 'bio' | 'timezone' | 'avatarColor' | 'avatarUri'>>) => void;
  setEmail: (email: string) => void;
  setPassword: (current: string | null, next: string) => 'ok' | 'wrong' | 'weak';
  createUser: (name: string) => ID;
  setHandle: (handle: string) => 'ok' | 'taken' | 'invalid';
  // amigos
  sendFriendRequest: (handleOrId: string) => 'ok' | 'self' | 'unknown' | 'exists' | 'accepted';
  respondFriend: (id: ID, accept: boolean) => void;
  removeFriend: (userId: ID) => void;
  // mesas fixadas na barra lateral
  togglePinTable: (tableId: ID) => void;
  // biblioteca de mapas
  createLibraryMap: (name: string, systemId: ID | null, fromKey?: ID) => ID;
  updateLibraryMap: (id: ID, patch: Partial<Pick<SavedMap, 'name' | 'systemId' | 'published' | 'summary' | 'tags'>>) => void;
  /** Copia um mapa publicado (de qualquer autor) para a minha biblioteca. */
  importPublishedMap: (mapId: ID) => ID | null;
  deleteLibraryMap: (id: ID) => void;
  importLibraryMap: (mapId: ID, toKey: ID) => void;
  deleteAccount: () => boolean;
  exportMyData: () => Record<string, unknown>;
  setCharacterText: (id: ID, itemId: ID, text: string) => void;
  togglePin: (id: ID) => void;
  reorderNotes: (ids: ID[]) => void;
  /** Apaga a mesa (só o mestre) e tudo que é dela; no servidor vira DELETE /tables/:id. */
  deleteTable: (id: ID) => void;
  createTable: (i: { name: string; description: string; systemId: ID | null }) => ID;
  joinByCode: (code: string) => ID | null;
  inviteUser: (tableId: ID, userId: ID) => void;
  respondInvite: (tableId: ID, accept: boolean) => void;
  setTableSystem: (tableId: ID, systemId: ID | null) => void;
  // cargos e membros
  createRole: (tableId: ID, name: string) => ID;
  updateRole: (tableId: ID, roleId: ID, patch: Partial<Pick<RoleDef, 'name' | 'color' | 'permissions'>>) => void;
  deleteRole: (tableId: ID, roleId: ID) => void;
  moveRole: (tableId: ID, roleId: ID, dir: -1 | 1) => void;
  setMemberRoles: (tableId: ID, userId: ID, roleIds: ID[]) => void;
  removeMember: (tableId: ID, userId: ID) => void;
  // recursos (presets de mapa)
  addAsset: (target: { kind: 'system' | 'table'; id: ID }, asset: Omit<AssetPreset, 'id'>) => ID;
  removeAsset: (target: { kind: 'system' | 'table'; id: ID }, assetId: ID) => void;
  // wiki
  savePage: (i: { id?: ID; scope: WikiScope; title: string; body: string; folder?: string }) => ID;
  reviewPage: (id: ID, approve: boolean) => void;
  deletePage: (id: ID) => void;
  // personagens
  createCharacter: (i: { name: string; kind: CharacterKind; tableId: ID | null; systemId: ID | null; channelId?: ID | null; sheetId?: ID | null; variantId?: ID | null }) => ID;
  setCharacterValue: (id: ID, key: string, v: FieldValue) => void;
  renameCharacter: (id: ID, name: string) => void;
  deleteCharacter: (id: ID) => void;
  // notas
  saveNote: (i: { id?: ID; tableId: ID | null; channelId?: ID | null; title: string; body: string; folder?: string; tags?: string[]; color?: string }) => ID;
  deleteNote: (id: ID) => void;
  // chat
  openDm: (userId: ID) => ID;
  addSystemSheet: (systemId: ID, name: string, kind: SystemSheet['kind'], fromSheetId?: ID | null) => ID;
  updateSystemSheet: (systemId: ID, sheetId: ID, patch: Partial<Pick<SystemSheet, 'name' | 'kind' | 'description' | 'template'>>) => void;
  deleteSystemSheet: (systemId: ID, sheetId: ID) => void;
  setCharacterVariant: (id: ID, variantId: ID | null) => void;
  toggleCharacterExpansion: (id: ID, expansionId: ID) => void;
  createSheet: (name: string, fromSystemId?: ID | null) => ID;
  updateSheet: (id: ID, patch: Partial<Pick<SavedSheet, 'name' | 'template' | 'published' | 'summary' | 'tags'>>) => void;
  /** Copia uma ficha publicada (de qualquer autor) para as minhas fichas avulsas. */
  importPublishedSheet: (id: ID) => ID | null;
  deleteSheet: (id: ID) => void;
  moveCharacter: (id: ID, channelId: ID | null) => void;
  setCharacterSheet: (id: ID, sheetId: ID | null) => void;
  leaveConversation: (id: ID) => boolean;
  createGroup: (i: { name: string; memberIds: ID[]; tableId: ID | null }) => ID;
  /** Envia texto e/ou anexos (a mensagem não precisa ter texto se houver anexo). */
  sendMessage: (conversationId: ID, text: string, attachments?: Attachment[]) => void;
}

export type AppState = Data & Actions;

/** Tira de um estado a mesa e tudo que tem o id dela (personagens, notas, eventos, páginas, conversas, mapas guardados). */
export function purgeTable(s: Pick<AppState, 'tables' | 'characters' | 'notes' | 'events' | 'pages' | 'conversations' | 'messages' | 'outbox'>, id: ID) {
  const gone = new Set<ID>(); for (const k of ['characters', 'notes', 'events', 'pages'] as const) for (const x of s[k] as { id: ID; tableId?: ID | null }[]) if (x.tableId === id) gone.add(x.id);
  const convs = new Set(s.conversations.filter((c) => c.tableId === id || c.id === `table:${id}`).map((c) => c.id));
  const keep = <T extends { id: ID; tableId?: ID | null }>(l: T[]) => l.filter((x) => x.tableId !== id);
  return {
    tables: s.tables.filter((t) => t.id !== id), characters: keep(s.characters), notes: keep(s.notes), events: keep(s.events), pages: keep(s.pages),
    conversations: s.conversations.filter((c) => !convs.has(c.id)), messages: s.messages.filter((m) => !convs.has(m.conversationId)),
    outbox: s.outbox.filter((o) => !gone.has(o.entityId)),
  };
}

export const useApp = create<AppState>()(persist((set, get) => {
  const log = (entity: string, entityId: ID, op: 'upsert' | 'delete' = 'upsert') =>
    set((s) => ({ outbox: [...s.outbox, { id: uid(), entity, entityId, op, at: Date.now() }] }));
  const upd = <K extends 'systems' | 'tables' | 'pages' | 'characters' | 'notes' | 'events'>(k: K, id: ID, fn: (x: Data[K][number]) => Data[K][number]) =>
    set((s) => ({ [k]: (s[k] as { id: ID }[]).map((x) => (x.id === id ? fn(x as Data[K][number]) : x)) } as Partial<Data>));

  const pinFor = (userId: ID, tableId: ID) => set((s) => ({ users: s.users.map((u) => (u.id === userId && !(u.pinnedTables ?? []).includes(tableId) ? { ...u, pinnedTables: [...(u.pinnedTables ?? []), tableId] } : u)) }));
  const allow = (tableId: ID, perm: Permission) => can(get().tables.find((t) => t.id === tableId), get().meId, perm);
  return {
    ...initial(),
    switchUser: (meId) => set({ meId }),
    resetDemo: () => set(clean ? cleanData() : initial()),
    flushOutbox: async () => {
      const items = get().outbox;
      if (!items.length) return false;
      const done = await pushOutbox(items); if (!done) return false;
      // só sai da fila o que o servidor confirmou; só vira "enviada" a mensagem confirmada
      const ids = new Set(done.map((o) => o.id)), sent = new Set(done.filter((o) => o.entity === 'message').map((o) => o.entityId));
      set((s) => ({ outbox: s.outbox.filter((o) => !ids.has(o.id)), messages: s.messages.map((m) => (sent.has(m.id) ? { ...m, synced: true } : m)) }));
      return done.length > 0;
    },

    createSystem: (name, summary) => {
      const id = uid();
      set((s) => ({ systems: [...s.systems, { id, name, summary, authorId: s.meId, published: false, updatedAt: Date.now(), assets: [], library: [],
        template: { blocks: fromLegacy([{ kind: 'heading', text: 'Ficha' }, { kind: 'field', key: 'nome', label: 'Nome', type: 'text', cols: 4 }]) } }] }));
      log('system', id); return id;
    },
    updateSystem: (id, patch) => { upd('systems', id, (x) => ({ ...x, ...patch, updatedAt: Date.now() })); log('system', id); },
    setTemplate: (id, template) => { upd('systems', id, (x) => ({ ...x, template, updatedAt: Date.now() })); log('system', id); },

    deleteTable: (id) => {
      const t = get().tables.find((x) => x.id === id); if (!t || t.gmId !== get().meId) return;
      set((s) => ({ ...purgeTable(s, id), users: s.users.map((u) => (u.pinnedTables?.includes(id) ? { ...u, pinnedTables: u.pinnedTables.filter((p) => p !== id) } : u)) }));
      log('table', id, 'delete');
    },
    createTable: ({ name, description, systemId }) => {
      const id = uid(); const me = get().meId;
      set((s) => ({
        tables: [...s.tables, { id, name, description, gmId: me, systemId, members: [{ userId: me, roleIds: [ROLE_GM] }], roles: defaultRoles(), assets: [], library: [], invites: [], inviteCode: code(), createdAt: Date.now(), ...seed.ambientMusic(me), ...defaultChannels() }],
        conversations: [...s.conversations, { id: `table:${id}`, kind: 'table', name, memberIds: [], tableId: id }],
      }));
      pinFor(get().meId, id); log('table', id); return id;
    },
    joinByCode: (c) => {
      const { tables, meId } = get();
      const t = tables.find((x) => x.inviteCode === c.trim().toUpperCase());
      if (!t) return null;
      if (!isMember(t, meId)) {
        upd('tables', t.id, (x) => ({ ...x, members: [...x.members, { userId: meId, roleIds: [ROLE_PLAYER] }], invites: x.invites.filter((i) => i.userId !== meId) }));
        pinFor(meId, t.id); log('table', t.id);
      }
      return t.id;
    },
    inviteUser: (tableId, userId) => {
      upd('tables', tableId, (t) => (t.members.some((m) => m.userId === userId) || t.invites.some((i) => i.userId === userId)
        ? t : { ...t, invites: [...t.invites, { userId, status: 'pending' }] }));
      log('table', tableId);
    },
    respondInvite: (tableId, accept) => {
      const me = get().meId;
      upd('tables', tableId, (t) => accept
        ? { ...t, members: [...t.members, { userId: me, roleIds: [ROLE_PLAYER] }], invites: t.invites.filter((i) => i.userId !== me) }
        : { ...t, invites: t.invites.map((i) => (i.userId === me ? { ...i, status: 'declined' as const } : i)) });
      if (accept) pinFor(me, tableId);
      log('table', tableId);
    },
    setTableSystem: (tableId, systemId) => { upd('tables', tableId, (t) => ({ ...t, systemId })); log('table', tableId); },

    addLibItem: (target, item) => {
      const s = get(); const allowed = target.kind === 'system' ? s.systems.find((x) => x.id === target.id)?.authorId === s.meId
        : target.kind === 'table' ? allow(target.id, 'library.manage') : target.id === s.meId;
      if (!allowed) return null;
      const list = target.kind === 'system' ? s.systems.find((x) => x.id === target.id)?.library ?? [] : target.kind === 'table' ? s.tables.find((x) => x.id === target.id)?.library ?? [] : s.users.find((x) => x.id === target.id)?.library ?? [];
      const id = uid(); const full: LibItem = { ...item, id, code: uniqueCode(list, item.code ?? item.name) };
      if (target.kind === 'system') upd('systems', target.id, (x) => ({ ...x, library: [...x.library, full] }));
      else if (target.kind === 'table') upd('tables', target.id, (x) => ({ ...x, library: [...x.library, full] }));
      else set((st) => ({ users: st.users.map((u) => (u.id === target.id ? { ...u, library: [...(u.library ?? []), full] } : u)) }));
      log(target.kind, target.id); return id;
    },
    updateLibItem: (target, itemId, patch) => {
      const map = (l: LibItem[]) => l.map((i) => (i.id === itemId ? { ...i, ...patch, ...(patch.code !== undefined ? { code: normCode(patch.code) || i.code } : {}) } : i));
      if (target.kind === 'system') upd('systems', target.id, (x) => (x.authorId === get().meId ? { ...x, library: map(x.library) } : x));
      else if (target.kind === 'table') { if (!allow(target.id, 'library.manage')) return; upd('tables', target.id, (x) => ({ ...x, library: map(x.library) })); }
      else if (target.id === get().meId) set((st) => ({ users: st.users.map((u) => (u.id === target.id ? { ...u, library: map(u.library ?? []) } : u)) }));
      log(target.kind, target.id);
    },
    removeLibItem: (target, itemId) => {
      const del = (l: LibItem[]) => l.filter((i) => i.id !== itemId);
      if (target.kind === 'system') upd('systems', target.id, (x) => (x.authorId === get().meId ? { ...x, library: del(x.library) } : x));
      else if (target.kind === 'table') { if (!allow(target.id, 'library.manage')) return; upd('tables', target.id, (x) => ({ ...x, library: del(x.library) })); }
      else if (target.id === get().meId) set((st) => ({ users: st.users.map((u) => (u.id === target.id ? { ...u, library: del(u.library ?? []) } : u)) }));
      log(target.kind, target.id);
    },
    updateTable: (tableId, patch) => { if (!allow(tableId, 'table.manage')) return; upd('tables', tableId, (t) => ({ ...t, ...patch })); log('table', tableId); },

    addCategory: (tableId, name) => { const id = uid(); if (!allow(tableId, 'channels.manage')) return id; upd('tables', tableId, (t) => ({ ...t, categories: [...t.categories, { id, name }] })); log('table', tableId); return id; },
    addTrack: (tableId, track, pid) => { if (!allow(tableId, 'music.control')) return null; const id = track.id ?? uid(); upd('tables', tableId, (t) => ({ ...t, tracks: [...(t.tracks ?? []), { ...track, id }], playlists: (t.playlists ?? []).map((p) => (p.id === pid ? { ...p, trackIds: [...p.trackIds, id] } : p)) })); log('table', tableId); return id; },
    updateTrack: (tableId, id, patch) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => ({ ...t, tracks: (t.tracks ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)) })); log('table', tableId); },
    removeTrack: (tableId, tid) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => ({ ...t, tracks: (t.tracks ?? []).filter((x) => x.id !== tid), playlists: (t.playlists ?? []).map((p) => ({ ...p, trackIds: p.trackIds.filter((x) => x !== tid) })) })); log('table', tableId); },
    addPlaylist: (tableId, name, trackIds = []) => { if (!allow(tableId, 'music.control')) return null; const id = uid(); upd('tables', tableId, (t) => ({ ...t, playlists: [...(t.playlists ?? []), { id, name: name.trim() || 'Playlist', by: get().meId, trackIds: trackIds.filter((x) => (t.tracks ?? []).some((y) => y.id === x)) }] })); log('table', tableId); return id; },
    renamePlaylist: (tableId, id, name) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => ({ ...t, playlists: (t.playlists ?? []).map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p)) })); log('table', tableId); },
    deletePlaylist: (tableId, id) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => ({ ...t, playlists: (t.playlists ?? []).filter((p) => p.id !== id) })); log('table', tableId); },   // as faixas continuam na biblioteca
    movePlaylist: (tableId, id, dir) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => { const l = [...(t.playlists ?? [])]; const i = l.findIndex((p) => p.id === id), j = i + dir; if (i < 0 || j < 0 || j >= l.length) return t; [l[i], l[j]] = [l[j], l[i]]; return { ...t, playlists: l }; }); log('table', tableId); },
    addToPlaylist: (tableId, pid, ids) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => ({ ...t, playlists: (t.playlists ?? []).map((p) => (p.id === pid ? { ...p, trackIds: [...p.trackIds, ...ids.filter((x) => !p.trackIds.includes(x) && (t.tracks ?? []).some((y) => y.id === x))] } : p)) })); log('table', tableId); },
    removeFromPlaylist: (tableId, pid, tid) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => ({ ...t, playlists: (t.playlists ?? []).map((p) => (p.id === pid ? { ...p, trackIds: p.trackIds.filter((x) => x !== tid) } : p)) })); log('table', tableId); },
    moveInPlaylist: (tableId, pid, tid, dir) => { if (!allow(tableId, 'music.control')) return; upd('tables', tableId, (t) => ({ ...t, playlists: (t.playlists ?? []).map((p) => { if (p.id !== pid) return p; const l = [...p.trackIds]; const i = l.indexOf(tid), j = i + dir; if (i < 0 || j < 0 || j >= l.length) return p; [l[i], l[j]] = [l[j], l[i]]; return { ...p, trackIds: l }; }) })); log('table', tableId); },
    updateCategory: (tableId, id, patch) => { if (!allow(tableId, 'channels.manage')) return; upd('tables', tableId, (t) => ({ ...t, categories: t.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) })); log('table', tableId); },
    renameCategory: (tableId, id, name) => { if (!allow(tableId, 'channels.manage')) return; upd('tables', tableId, (t) => ({ ...t, categories: t.categories.map((c) => (c.id === id ? { ...c, name } : c)) })); log('table', tableId); },
    deleteCategory: (tableId, id) => {
      if (!allow(tableId, 'channels.manage')) return;
      upd('tables', tableId, (t) => {
        const rest = t.categories.filter((c) => c.id !== id); if (rest.length === t.categories.length) return t;
        const target = rest[0] ?? { id: uid(), name: 'Geral' };
        return { ...t, categories: rest.length ? rest : [target], channels: t.channels.map((c) => (c.categoryId === id ? { ...c, categoryId: target.id } : c)) };
      }); log('table', tableId);
    },
    moveCategory: (tableId, id, dir) => { if (!allow(tableId, 'channels.manage')) return; upd('tables', tableId, (t) => ({ ...t, categories: moveCategoryBy(t.categories, id, dir) })); log('table', tableId); },
    addChannel: ({ tableId, categoryId, kind, name }) => {
      const id = uid(); if (!allow(tableId, 'channels.manage')) return id;
      upd('tables', tableId, (t) => ({ ...t, channels: placeChannel([...t.channels, { id, categoryId, kind, name }], id, categoryId, Number.MAX_SAFE_INTEGER) })); log('table', tableId); return id;
    },
    updateChannel: (tableId, id, patch) => { if (!allow(tableId, 'channels.manage')) return; upd('tables', tableId, (t) => ({ ...t, channels: t.channels.map((c) => (c.id === id ? { ...c, ...patch } : c)) })); log('table', tableId); },
    deleteChannel: (tableId, id) => { if (!allow(tableId, 'channels.manage')) return; upd('tables', tableId, (t) => ({ ...t, channels: t.channels.filter((c) => c.id !== id) })); log('table', tableId); },
    moveChannel: (tableId, id, dir) => { if (!allow(tableId, 'channels.manage')) return; upd('tables', tableId, (t) => ({ ...t, channels: moveChannelBy(t.categories, t.channels, id, dir) })); log('table', tableId); },
    placeChannel: (tableId, id, categoryId, index) => { if (!allow(tableId, 'channels.manage')) return; upd('tables', tableId, (t) => ({ ...t, channels: placeChannel(t.channels, id, categoryId, index) })); log('table', tableId); },

    saveEvent: ({ id, ...e }) => {
      const eid = id ?? uid();
      if (!allow(e.tableId, 'sessions.schedule')) return eid;
      if (id) upd('events', id, (x) => ({ ...x, ...e }));
      else set((s) => ({ events: [...s.events, { ...e, id: eid, rsvp: {}, createdBy: s.meId }] }));
      log('event', eid); return eid;
    },
    deleteEvent: (id) => { const ev = get().events.find((e) => e.id === id); if (!ev || !allow(ev.tableId, 'sessions.schedule')) return; set((s) => ({ events: s.events.filter((e) => e.id !== id) })); log('event', id, 'delete'); },
    setRsvp: (eventId, occ, rsvp) => {
      set((s) => ({ events: s.events.map((e) => {
        if (e.id !== eventId) return e;
        const cur = { ...(e.rsvp[String(occ)] ?? {}) }; if (rsvp) cur[s.meId] = rsvp; else delete cur[s.meId];
        return { ...e, rsvp: { ...e.rsvp, [String(occ)]: cur } };
      }) })); log('event', eventId);
    },

    updateProfile: (patch) => { set((s) => ({ users: s.users.map((u) => (u.id === s.meId ? { ...u, ...patch } : u)) })); log('user', get().meId); },
    setEmail: (email) => { set((s) => ({ users: s.users.map((u) => (u.id === s.meId ? { ...u, email: email.trim() || undefined } : u)) })); log('user', get().meId); },
    setPassword: (current, next) => {
      const me = get().users.find((u) => u.id === get().meId); if (!me) return 'wrong';
      if (next.length < 8) return 'weak';
      if (me.credential && (current == null || hashPassword(current, me.credential.salt) !== me.credential.hash)) return 'wrong';
      const salt = newSalt();
      set((s) => ({ users: s.users.map((u) => (u.id === s.meId ? { ...u, credential: { salt, hash: hashPassword(next, salt), updatedAt: Date.now() } } : u)) })); log('credential', me.id); return 'ok';
    },
    createUser: (name) => {
      const id = uid(); const handle = uniqueHandle(get().users, name || 'usuario');
      set((s) => ({ users: [...s.users, { id, name: name.trim() || 'Novo usuário', handle, pinnedTables: [], createdAt: Date.now() }], meId: id })); log('user', id); return id;
    },
    setHandle: (h) => {
      const v = normHandle(h); if (v.length < 3) return 'invalid';
      if (get().users.some((u) => u.id !== get().meId && u.handle === v)) return 'taken';
      set((s) => ({ users: s.users.map((u) => (u.id === s.meId ? { ...u, handle: v } : u)) })); log('user', get().meId); return 'ok';
    },
    sendFriendRequest: (q) => {
      const s = get(); const key = q.trim().replace(/^@/, '').toLowerCase();
      const other = s.users.find((u) => u.id === q || u.handle === key);
      if (!other) return 'unknown'; if (other.id === s.meId) return 'self';
      const ex = s.friendships.find((f) => (f.from === s.meId && f.to === other.id) || (f.from === other.id && f.to === s.meId));
      if (ex?.status === 'accepted') return 'exists';
      if (ex && ex.from === s.meId) return 'exists';
      if (ex) { set((st) => ({ friendships: st.friendships.map((f) => (f.id === ex.id ? { ...f, status: 'accepted' as const } : f)) })); log('friendship', ex.id); return 'accepted'; }
      const id = uid(); set((st) => ({ friendships: [...st.friendships, { id, from: s.meId, to: other.id, status: 'pending', at: Date.now() }] })); log('friendship', id); return 'ok';
    },
    respondFriend: (id, accept) => { set((s) => ({ friendships: accept ? s.friendships.map((f) => (f.id === id ? { ...f, status: 'accepted' as const } : f)) : s.friendships.filter((f) => f.id !== id) })); log('friendship', id); },
    removeFriend: (userId) => { const me = get().meId; set((s) => ({ friendships: s.friendships.filter((f) => !((f.from === me && f.to === userId) || (f.from === userId && f.to === me))) })); log('friendship', userId, 'delete'); },
    togglePinTable: (tableId) => { const me = get().meId; set((s) => ({ users: s.users.map((u) => (u.id === me ? { ...u, pinnedTables: (u.pinnedTables ?? []).includes(tableId) ? (u.pinnedTables ?? []).filter((x) => x !== tableId) : [...(u.pinnedTables ?? []), tableId] } : u)) })); log('user', me); },
    createLibraryMap: (name, systemId, fromKey) => {
      const id = uid(); set((s) => ({ savedMaps: [...s.savedMaps, { id, ownerId: s.meId, name: name.trim() || 'Mapa sem nome', systemId, updatedAt: Date.now() }] }));
      if (fromKey) useMapStore.getState().copyMap(fromKey, `lib/${id}`);
      log('map', id); return id;
    },
    updateLibraryMap: (id, patch) => { set((s) => ({ savedMaps: s.savedMaps.map((m) => (m.id === id && m.ownerId === s.meId ? { ...m, ...patch, updatedAt: Date.now() } : m)) })); log('map', id); },
    deleteLibraryMap: (id) => { set((s) => ({ savedMaps: s.savedMaps.filter((m) => !(m.id === id && m.ownerId === s.meId)) })); useMapStore.getState().deleteMap(`lib/${id}`); log('map', id, 'delete'); },
    importPublishedMap: (mapId) => {
      const src = get().savedMaps.find((m) => m.id === mapId && m.published); if (!src) return null;
      const id = uid(); const ms = useMapStore.getState();
      const data = ms.maps[`lib/${mapId}`] ?? seed.libraryMapData[mapId];
      set((s) => ({ savedMaps: [...s.savedMaps, { id, ownerId: s.meId, name: src.name, systemId: src.systemId, updatedAt: Date.now() }] }));
      if (data) useMapStore.setState((s) => ({ maps: { ...s.maps, [`lib/${id}`]: JSON.parse(JSON.stringify(data)) } }));
      log('map', id); return id;
    },
    importPublishedSheet: (sid) => {
      const src = get().savedSheets.find((x) => x.id === sid && x.published); if (!src) return null;
      const id = uid(); set((s) => ({ savedSheets: [...s.savedSheets, { id, ownerId: s.meId, name: src.name, template: JSON.parse(JSON.stringify(src.template)), updatedAt: Date.now() }] }));
      log('sheet', id); return id;
    },
    importLibraryMap: (mapId, toKey) => { useMapStore.getState().copyMap(`lib/${mapId}`, toKey); },
    deleteAccount: () => {
      const s = get(); if (s.users.length < 2) return false;
      const me = s.meId; const owned = s.tables.filter((t) => t.gmId === me).map((t) => t.id);
      const next = s.users.find((u) => u.id !== me)!.id;
      set({
        meId: next, users: s.users.filter((u) => u.id !== me),
        characters: s.characters.filter((c) => c.ownerId !== me && !(c.tableId && owned.includes(c.tableId))), notes: s.notes.filter((n) => n.ownerId !== me && !(n.tableId && owned.includes(n.tableId))),
        tables: s.tables.filter((t) => !owned.includes(t.id)).map((t) => ({ ...t, members: t.members.filter((m) => m.userId !== me), invites: t.invites.filter((i) => i.userId !== me) })),
        pages: s.pages.filter((p) => !(p.scope.kind === 'table' && owned.includes(p.scope.id))), events: s.events.filter((e) => !owned.includes(e.tableId)),
        conversations: s.conversations.filter((c) => !(c.kind === 'dm' && c.memberIds.includes(me)) && !(c.tableId && owned.includes(c.tableId))).map((c) => ({ ...c, memberIds: c.memberIds.filter((m) => m !== me) })),
      });
      log('user', me, 'delete'); return true;
    },
    exportMyData: () => {
      const s = get(); const me = s.users.find((u) => u.id === s.meId);
      const { credential: _c, ...profile } = me ?? ({} as User);
      return {
        app: 'T&D', version: 1, exportedAt: new Date().toISOString(), profile,
        tables: s.tables.filter((t) => t.members.some((m) => m.userId === s.meId)).map((t) => ({ id: t.id, name: t.name, role: t.gmId === s.meId ? 'mestre' : 'membro', system: t.systemId })),
        characters: s.characters.filter((c) => c.ownerId === s.meId), notes: s.notes.filter((n) => n.ownerId === s.meId),
        systems: s.systems.filter((x) => x.authorId === s.meId), events: s.events.filter((e) => e.createdBy === s.meId),
      };
    },

    createRole: (tableId, name) => {
      const id = uid();
      upd('tables', tableId, (t) => ({ ...t, roles: [...t.roles, { id, name, color: '#006A6A', permissions: ['chat.send'] }] })); log('table', tableId); return id;
    },
    updateRole: (tableId, roleId, patch) => {
      upd('tables', tableId, (t) => ({ ...t, roles: t.roles.map((r) => (r.id === roleId && !r.locked ? { ...r, ...patch } : r)) })); log('table', tableId);
    },
    deleteRole: (tableId, roleId) => {
      upd('tables', tableId, (t) => {
        if (t.roles.find((r) => r.id === roleId)?.locked) return t;
        return { ...t, roles: t.roles.filter((r) => r.id !== roleId), members: t.members.map((m) => {
          const ids = m.roleIds.filter((x) => x !== roleId); return { ...m, roleIds: ids.length ? ids : [ROLE_PLAYER] };
        }) };
      }); log('table', tableId);
    },
    moveRole: (tableId, roleId, dir) => {
      upd('tables', tableId, (t) => {
        const i = t.roles.findIndex((r) => r.id === roleId), j = i + dir;
        if (i < 0 || j < 1 || j >= t.roles.length || t.roles[i].locked) return t; // o cargo do mestre fica sempre no topo
        const roles = [...t.roles]; [roles[i], roles[j]] = [roles[j], roles[i]]; return { ...t, roles };
      }); log('table', tableId);
    },
    setMemberRoles: (tableId, userId, roleIds) => {
      upd('tables', tableId, (t) => (t.gmId === userId ? t : { ...t, members: t.members.map((m) => (m.userId === userId ? { ...m, roleIds: roleIds.length ? roleIds : [ROLE_PLAYER] } : m)) })); log('table', tableId);
    },
    removeMember: (tableId, userId) => {
      upd('tables', tableId, (t) => (t.gmId === userId ? t : { ...t, members: t.members.filter((m) => m.userId !== userId) })); log('table', tableId);
    },
    addAsset: (target, asset) => {
      const id = uid(); const a = { ...asset, id };
      if (target.kind === 'system') upd('systems', target.id, (x) => ({ ...x, assets: [...x.assets, a], updatedAt: Date.now() }));
      else upd('tables', target.id, (x) => ({ ...x, assets: [...x.assets, a] }));
      log(target.kind, target.id); return id;
    },
    removeAsset: (target, assetId) => {
      if (target.kind === 'system') upd('systems', target.id, (x) => ({ ...x, assets: x.assets.filter((a) => a.id !== assetId) }));
      else upd('tables', target.id, (x) => ({ ...x, assets: x.assets.filter((a) => a.id !== assetId) }));
      log(target.kind, target.id);
    },
    savePage: ({ id, scope, title, body, folder }) => {
      const { meId, tables, pages } = get();
      const tbl = scope.kind === 'table' ? tables.find((t) => t.id === scope.id) : undefined;
      const direct = scope.kind !== 'table' || can(tbl, meId, 'wiki.edit');
      const existing = id ? pages.find((p) => p.id === id) : undefined;
      const pid = id ?? uid();
      if (!direct && !can(tbl, meId, 'wiki.propose')) return pid;
      const status = direct ? 'published' : 'pending';
      if (existing) upd('pages', pid, (p) => ({ ...p, title, body, status, updatedAt: Date.now(), ...(folder !== undefined ? { folder } : {}) }));
      else set((s) => ({ pages: [...s.pages, { id: pid, scope, title, body, authorId: meId, status, updatedAt: Date.now(), ...(folder ? { folder } : {}) }] }));
      log('page', pid); return pid;
    },
    reviewPage: (id, approve) => { upd('pages', id, (p) => ({ ...p, status: approve ? 'published' : 'rejected' })); log('page', id); },
    deletePage: (id) => { set((s) => ({ pages: s.pages.filter((p) => p.id !== id) })); log('page', id, 'delete'); },

    createCharacter: ({ name, kind, tableId, systemId, channelId, sheetId, variantId }) => {
      const id = uid();
      const sys = get().systems.find((x) => x.id === (get().tables.find((t) => t.id === tableId)?.systemId ?? systemId));
      const tpl = (variantId ? sys?.sheets?.find((x) => x.id === variantId)?.template : undefined) ?? sys?.template ?? get().savedSheets.find((x) => x.id === sheetId)?.template;
      const values: Record<string, FieldValue> = {};
      for (const f of tpl ? templateFields(tpl) : []) if (f.default !== undefined) values[f.key] = f.default;
      set((s) => ({ characters: [...s.characters, { id, name, kind, ownerId: s.meId, tableId, channelId: channelId ?? null, sheetId: sheetId ?? null, variantId: variantId ?? null, systemId, values, updatedAt: Date.now() }] }));
      log('character', id); return id;
    },
    setCharacterValue: (id, key, v) => { upd('characters', id, (c) => ({ ...c, values: { ...c.values, [key]: v }, updatedAt: Date.now() })); log('character', id); },
    setCharacterText: (id, itemId, text) => { upd('characters', id, (c) => ({ ...c, texts: { ...(c.texts ?? {}), [itemId]: text }, updatedAt: Date.now() })); log('character', id); },
    renameCharacter: (id, name) => { upd('characters', id, (c) => ({ ...c, name })); log('character', id); },
    deleteCharacter: (id) => { set((s) => ({ characters: s.characters.filter((c) => c.id !== id) })); log('character', id, 'delete'); },

    saveNote: ({ id, tableId, channelId, title, body, folder, tags, color }) => {
      const nid = id ?? uid(); const now = Date.now();
      const extra = { ...(folder !== undefined ? { folder: folder || undefined } : {}), ...(tags ? { tags } : {}), ...(color !== undefined ? { color: color || undefined } : {}), ...(channelId !== undefined ? { channelId } : {}) };
      if (id) upd('notes', id, (n) => ({ ...n, tableId, title, body, updatedAt: now, ...extra }));
      else set((s) => ({ notes: [...s.notes, { id: nid, ownerId: s.meId, tableId, title, body, updatedAt: now, createdAt: now, tags: [], order: nextOrder(s.notes, s.meId), ...extra }] }));
      log('note', nid); return nid;
    },
    togglePin: (id) => { upd('notes', id, (n) => ({ ...n, pinned: !n.pinned })); log('note', id); },
    reorderNotes: (ids) => { set((s) => ({ notes: s.notes.map((n) => { const i = ids.indexOf(n.id); return i < 0 ? n : { ...n, order: i + 1 }; }) })); ids.forEach((i) => log('note', i)); },
    deleteNote: (id) => { set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })); log('note', id, 'delete'); },

    openDm: (userId) => {
      const me = get().meId; const id = ['dm', ...[me, userId].sort()].join(':');
      if (!get().conversations.some((c) => c.id === id)) {
        set((s) => ({ conversations: [...s.conversations, { id, kind: 'dm', name: '', memberIds: [me, userId], tableId: null }] }));
        log('conversation', id);
      }
      return id;
    },
    addSystemSheet: (systemId, name, kind, fromSheetId) => {
      const id = uid(); const sys = get().systems.find((x) => x.id === systemId);
      if (!sys || sys.authorId !== get().meId) return id;
      const from = fromSheetId === 'main' ? sys.template : sys.sheets?.find((x) => x.id === fromSheetId)?.template;
      const template: SheetTemplate = from ? JSON.parse(JSON.stringify(from)) : { blocks: [] };
      upd('systems', systemId, (x) => ({ ...x, sheets: [...(x.sheets ?? []), { id, name: name.trim() || 'Nova ficha', kind, template }], updatedAt: Date.now() })); log('system', systemId); return id;
    },
    updateSystemSheet: (systemId, sheetId, patch) => {
      const sys = get().systems.find((x) => x.id === systemId); if (!sys || sys.authorId !== get().meId) return;
      upd('systems', systemId, (x) => ({ ...x, sheets: (x.sheets ?? []).map((s) => (s.id === sheetId ? { ...s, ...patch } : s)), updatedAt: Date.now() })); log('system', systemId);
    },
    deleteSystemSheet: (systemId, sheetId) => {
      const sys = get().systems.find((x) => x.id === systemId); if (!sys || sys.authorId !== get().meId) return;
      set((s) => ({ systems: s.systems.map((x) => (x.id === systemId ? { ...x, sheets: (x.sheets ?? []).filter((y) => y.id !== sheetId), updatedAt: Date.now() } : x)),
        characters: s.characters.map((c) => ({ ...c, variantId: c.variantId === sheetId ? null : c.variantId, expansionIds: c.expansionIds?.filter((e) => e !== sheetId) })) })); log('system', systemId);
    },
    setCharacterVariant: (id, variantId) => { upd('characters', id, (c) => ({ ...c, variantId })); log('character', id); },
    toggleCharacterExpansion: (id, expansionId) => {
      upd('characters', id, (c) => {
        const on = (c.expansionIds ?? []).includes(expansionId);
        const sys = get().systems.find((x) => x.id === (get().tables.find((t) => t.id === c.tableId)?.systemId ?? c.systemId));
        const values = { ...c.values };
        if (!on) for (const f of templateFields(sys?.sheets?.find((s) => s.id === expansionId)?.template ?? { blocks: [] })) if (f.default !== undefined && values[f.key] === undefined) values[f.key] = f.default;
        return { ...c, values, expansionIds: on ? (c.expansionIds ?? []).filter((e) => e !== expansionId) : [...(c.expansionIds ?? []), expansionId] };
      }); log('character', id);
    },
    createSheet: (name, fromSystemId) => {
      const id = uid(); const from = get().systems.find((x) => x.id === fromSystemId)?.template;
      set((s) => ({ savedSheets: [...s.savedSheets, { id, ownerId: s.meId, name: name.trim() || 'Ficha sem nome', template: from ? JSON.parse(JSON.stringify(from)) : { blocks: [] }, updatedAt: Date.now() }] }));
      log('sheet', id); return id;
    },
    updateSheet: (id, patch) => { set((s) => ({ savedSheets: s.savedSheets.map((x) => (x.id === id && x.ownerId === s.meId ? { ...x, ...patch, updatedAt: Date.now() } : x)) })); log('sheet', id); },
    deleteSheet: (id) => { set((s) => ({ savedSheets: s.savedSheets.filter((x) => !(x.id === id && x.ownerId === s.meId)), characters: s.characters.map((c) => (c.sheetId === id ? { ...c, sheetId: null } : c)) })); log('sheet', id, 'delete'); },
    moveCharacter: (id, channelId) => { upd('characters', id, (c) => ({ ...c, channelId })); log('character', id); },
    setCharacterSheet: (id, sheetId) => { upd('characters', id, (c) => ({ ...c, sheetId, values: {} })); log('character', id); },
    leaveConversation: (id) => {
      const me = get().meId, conv = get().conversations.find((c) => c.id === id);
      if (!conv || conv.kind !== 'group' || !conv.memberIds.includes(me)) return false;
      const left = conv.memberIds.filter((m) => m !== me);
      set((s) => left.length === 0
        ? { conversations: s.conversations.filter((c) => c.id !== id), messages: s.messages.filter((m) => m.conversationId !== id) }
        : { conversations: s.conversations.map((c) => (c.id === id ? { ...c, memberIds: left } : c)) });
      log('conversation', id, left.length ? 'upsert' : 'delete'); return true;
    },
    createGroup: ({ name, memberIds, tableId }) => {
      const id = uid(); const me = get().meId;
      set((s) => ({ conversations: [...s.conversations, { id, kind: 'group', name, memberIds: Array.from(new Set([me, ...memberIds])), tableId }] }));
      log('conversation', id); return id;
    },
    sendMessage: (conversationId, text, attachments) => {
      if (!text.trim() && !attachments?.length) return;
      const id = uid();
      set((s) => ({ messages: [...s.messages, { id, conversationId, authorId: s.meId, text: text.trim(), at: Date.now(), synced: false, ...(attachments?.length ? { attachments } : {}) }] }));
      log('message', id);
    },
  };
}, {
  name: 'td-app', version: 17, storage: createJSONStorage(() => storageProxy), skipHydration: true,
  // v1 → v2: fichas passam do formato de colunas para o bento (x,y,w,h)
  migrate: (persisted, version) => {
    const st = persisted as Data;
    if (version < 2 && st?.systems) {
      st.systems = st.systems.map((sys) => (sys.template.blocks.some((b) => typeof (b as { x?: number }).x !== 'number')
        ? { ...sys, template: { blocks: fromLegacy(sys.template.blocks as unknown as LegacyBlock[]) } } : sys));
    }
    if (version < 3) {
      st.systems = st.systems.map((sys) => ({ ...sys, assets: (sys as { assets?: AssetPreset[] }).assets ?? seedAssets[sys.id] ?? [] }));
      st.tables = st.tables.map((t) => (Array.isArray(t.roles) ? t : {
        ...t, roles: defaultRoles(), assets: [],
        members: t.members.map((m) => ({ userId: m.userId, roleIds: [(m as unknown as { role?: string }).role === 'gm' ? ROLE_GM : ROLE_PLAYER] })),
      }));
    }
    if (version < 4) {
      const now = Date.now();
      st.users = st.users.map((u) => ({ ...u, createdAt: u.createdAt ?? now }));
      st.notes = st.notes.map((n, i) => ({ ...n, createdAt: n.createdAt ?? n.updatedAt, tags: n.tags ?? [], order: n.order ?? i + 1 }));
      st.events = st.events ?? [];
      st.tables = st.tables.map((t) => {
        if (Array.isArray(t.categories)) return t;
        const d = defaultChannels();
        const groups = (st.conversations ?? []).filter((c) => c.kind === 'group' && c.tableId === t.id);
        const chats = groups.map((g) => ({ id: `c-g-${g.id}`, categoryId: 'cat-chat', kind: 'chat' as const, name: g.name, convId: g.id }));
        const channels = [...d.channels.slice(0, 4), ...chats, ...d.channels.slice(4)];
        const roles = t.roles.map((r) => (r.id === ROLE_GM ? { ...r, permissions: [...ALL_PERMISSIONS] } : r.id === ROLE_CO ? { ...r, permissions: [...new Set([...r.permissions, 'channels.manage', 'sessions.schedule'] as Permission[])] } : r));
        return { ...t, roles, categories: d.categories, channels };
      });
    }
    if (version < 5) {
      st.systems = st.systems.map((x) => ({ ...x, library: x.library ?? [] }));
      const add = (perms: Permission[], extra: Permission[]) => [...new Set([...perms, ...extra])];
      st.tables = st.tables.map((t) => ({ ...t, library: t.library ?? [], roles: t.roles.map((r) => (r.id === ROLE_GM ? { ...r, permissions: [...ALL_PERMISSIONS] } : r.id === ROLE_CO ? { ...r, permissions: add(r.permissions, ['emoji.use', 'sounds.use', 'emoji.personal', 'sounds.personal', 'library.manage']) } : r.id === ROLE_PLAYER ? { ...r, permissions: add(r.permissions, ['emoji.use', 'sounds.use', 'emoji.personal', 'sounds.personal']) } : r.id === 'r-obs' ? { ...r, permissions: add(r.permissions, ['emoji.use']) } : r)) }));
    }
    if (version < 6) {
      const taken = new Set<string>();
      st.users = st.users.map((u) => { const h = u.handle ?? uniqueHandle(st.users.filter((x) => x.handle).map((x) => ({ handle: x.handle })) as User[], u.name); taken.add(h); return { ...u, handle: h, pinnedTables: u.pinnedTables ?? st.tables.filter((t) => t.members.some((m) => m.userId === u.id)).map((t) => t.id) }; });
      st.friendships = st.friendships ?? []; st.savedMaps = st.savedMaps ?? [];
    }
    if (version < 7) st.savedSheets = st.savedSheets ?? [];
    if (version < 8) st.systems = st.systems.map((x) => ({ ...x, sheets: x.sheets ?? [] }));
    if (version < 9) {
      const have = new Set((st.savedMaps ?? []).map((m) => m.id)); st.savedMaps = [...(st.savedMaps ?? []), ...seed.libraryMaps.filter((m) => !have.has(m.id))];
      const haveS = new Set((st.savedSheets ?? []).map((m) => m.id)); st.savedSheets = [...(st.savedSheets ?? []), ...seed.librarySheets.filter((m) => !haveS.has(m.id))];
      st.systems = st.systems.map((x) => ({ ...x, tags: x.tags ?? seed.systems.find((y) => y.id === x.id)?.tags ?? [] }));
    }
    if (version < 10) st.tables = st.tables.map((t) => ({ ...t, roles: t.roles.map((r) => (r.id === ROLE_GM || r.id === ROLE_CO) && !r.permissions.includes('music.control') ? { ...r, permissions: [...r.permissions, 'music.control' as Permission] } : r) }));
    if (version < 12) {
      // playlists passam a referenciar faixas de uma biblioteca da mesa
      st.tables = st.tables.map((t) => {
        const old = (t.playlists ?? []) as unknown as { id: ID; name: string; by?: ID; tracks?: Track[]; trackIds?: ID[] }[];
        const tracks = [...(t.tracks ?? [])]; const seen = new Set(tracks.map((x) => x.id));
        for (const p of old) for (const x of p.tracks ?? []) if (!seen.has(x.id)) { seen.add(x.id); tracks.push(x); }
        const playlists = old.map((p) => ({ id: p.id, name: p.name, by: p.by, trackIds: p.trackIds ?? (p.tracks ?? []).map((x) => x.id) }));
        return tracks.length || playlists.length ? { ...t, tracks, playlists } : { ...t, ...seed.ambientMusic(t.gmId) };
      });
    }
    if (version < 13) { const have = new Set((st.savedSheets ?? []).map((x) => x.id)); st.savedSheets = [...(st.savedSheets ?? []), ...seed.librarySheets.filter((x) => !have.has(x.id))]; }
    if (version < 15) { const fresh = seed.librarySheets.find((x) => x.id === 'sh-dnd5e'); if (fresh) st.savedSheets = (st.savedSheets ?? []).map((x) => (x.id === 'sh-dnd5e' ? { ...x, template: fresh.template, summary: fresh.summary } : x)); }
    // v16: a ficha deixa de ter grade lógica; tudo passa a ser posicionado em px
    // v17: a ordem das notas era a data em ms (estoura o inteiro do servidor); vira 1, 2, 3… por dono
    if (version < 17) st.notes = renumberNotes(st.notes ?? []);
    if (version < 16) {
      st.savedSheets = (st.savedSheets ?? []).map((x) => ({ ...x, template: normTemplate(x.template) }));
      st.systems = (st.systems ?? []).map((sys) => ({ ...sys, template: normTemplate(sys.template), ...(sys.sheets ? { sheets: sys.sheets.map((x) => ({ ...x, template: normTemplate(x.template) })) } : {}) }));
    }
    return st as AppState;
  },
}));

/* ---------- Identificador (@handle) e amigos ---------- */
export const normHandle = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_]+/g, '').slice(0, 20);
export function uniqueHandle(users: { handle?: string }[], name: string) {
  const base = normHandle(name) || 'usuario'; let h = base, n = 1;
  while (users.some((u) => u.handle === h)) h = `${base.slice(0, 16)}${++n}`;
  return h;
}
/** Amigos aceitos, pedidos recebidos e pedidos enviados de userId. */
export function friendsOf(f: Friendship[], userId: ID) {
  return {
    friends: f.filter((x) => x.status === 'accepted' && (x.from === userId || x.to === userId)).map((x) => (x.from === userId ? x.to : x.from)),
    incoming: f.filter((x) => x.status === 'pending' && x.to === userId),
    outgoing: f.filter((x) => x.status === 'pending' && x.from === userId),
  };
}

/* ---------- Seletores puros (use com useMemo sobre arrays crus) ---------- */
export const myTables = (s: Data) => s.tables.filter((t) => isMember(t, s.meId));
export const myInvites = (s: Data) => s.tables.filter((t) => t.invites.some((i) => i.userId === s.meId && i.status === 'pending'));
export const userName = (users: User[], id: ID) => users.find((u) => u.id === id)?.name ?? '?';
/** Páginas que o usuário pode ver: publicadas + as próprias pendentes + todas as pendentes se for o mestre. */
export function visiblePages(pages: WikiPage[], scope: WikiScope, meId: ID, gm: boolean) {
  return pages.filter((p) => p.scope.kind === scope.kind && p.scope.id === scope.id && (p.scope.ch ?? null) === (scope.ch ?? null)
    && (p.status === 'published' || gm || p.authorId === meId));
}
export function visibleCharacters(chars: Character[], meId: ID, tables: Table[]) {
  return chars.filter((c) => c.ownerId === meId || (c.kind === 'pc' && c.tableId && isMember(tables.find((t) => t.id === c.tableId), meId))
    || (c.tableId && can(tables.find((t) => t.id === c.tableId), meId, 'npcs.view')));
}
export function conversationTitle(c: Conversation, users: User[], meId: ID) {
  if (c.kind === 'dm') return userName(users, c.memberIds.find((m) => m !== meId) ?? meId);
  return c.name;
}
export function visibleConversations(s: Data) {
  return s.conversations.filter((c) => c.kind === 'table' ? isMember(s.tables.find((t) => t.id === c.tableId), s.meId) : c.memberIds.includes(s.meId));
}

export async function hydrateApp(opts: { clean?: boolean } = {}) {
  const { useMapStore } = await import('./map-store');
  const { usePrefs } = await import('./prefs');
  clean = !!opts.clean; hideSampleSounds(clean);
  const fresh = clean && !(await storageProxy.getItem('td-app'));   // primeira visita: nada salvo ainda
  await Promise.all([useApp.persist.rehydrate(), useMapStore.persist.rehydrate(), usePrefs.persist.rehydrate()]);
  if (fresh) useApp.setState(cleanData());
}
