import { api, apiRaw, ApiError, applyRemote, useSession, notifyRejection } from './remote';
import { useApp } from './app-store';
import { getLocalBlob, putLocalBlob } from './blobs';
import { uploadMedia } from './remote-media';
import type { Category, Channel, Conversation, Friendship, ID, LibItem, Message, Playlist, RoleDef, System, SystemSheet, Table, Track, User } from './types';

/**
 * Mesas, sistemas, perfil, conversas e amizades só mudam por chamadas próprias no servidor (REST).
 * O app continua alterando o estado local e enfileirando um item por mudança; aqui cada item vira o conjunto
 * mínimo de chamadas: compara o estado local com a última cópia do servidor (a "base") e envia a diferença.
 */

type Key = string;
const base: Record<Key, unknown> = {};            // última cópia do servidor por entidade (só em memória)
const inviteStubs = new Set<ID>();                 // mesas a que fui convidado e ainda não entrei (não existem no GET /tables)
const eq = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const mapOf = <T extends { id: ID }>(l: T[] | undefined) => new Map((l ?? []).map((x) => [x.id, x]));
const remap = <T,>(x: T, from: ID, to: ID): T => JSON.parse(JSON.stringify(x).split(`"${from}"`).join(`"${to}"`));

/* ---------- leitura ---------- */
const emptyTable = (id: ID, name: string, gmId: ID, me: ID): Table => ({ id, name, description: '', gmId, systemId: null, categories: [], channels: [], library: [], tracks: [], playlists: [], members: [], roles: [], assets: [], invites: [{ userId: me, status: 'pending' }], inviteCode: '', createdAt: Date.now() });
const pending = () => {
  const out = new Set<string>(); for (const o of useApp.getState().outbox) out.add(`${o.entity}:${o.entityId}`); return out;
};
/** Troca as cópias locais pelas do servidor, menos as entidades com mudança ainda na fila (essas vão por cima na próxima remessa). */
export async function pullRest() {
  const me = useApp.getState().meId; const known = new Set<ID>();
  const [tb, sy, cv, fr, mine] = await Promise.all([
    api<{ tables: Table[]; invites: { tableId: ID; tableName: string; from: ID }[] }>('/tables'), api<System[]>('/systems'), api<Conversation[]>('/conversations'),
    api<{ friends: Person[]; incoming: Person[]; outgoing: Person[] }>('/friends'), api<User>('/me'),
  ]);
  if (useApp.getState().meId !== me) return;   // a pessoa trocou de conta durante a consulta: descarta
  const waiting = pending();                  // lido só agora: mudanças feitas durante a consulta também contam
  // mesas e convites
  const serverIds = new Set(tb.tables.map((t) => t.id)); inviteStubs.clear();
  for (const t of tb.tables) { base[`table:${t.id}`] = t; known.add(t.id); }
  useApp.setState((s) => {
    const kept = s.tables.filter((t) => !serverIds.has(t.id) && (waiting.has(`table:${t.id}`) && !inviteStubs.has(t.id)));   // criadas aqui e ainda não enviadas
    const merged = [...tb.tables.map((t) => (waiting.has(`table:${t.id}`) ? s.tables.find((x) => x.id === t.id) ?? t : t)), ...kept];
    const stubs = tb.invites.filter((i) => !serverIds.has(i.tableId)).map((i) => { inviteStubs.add(i.tableId); return s.tables.find((t) => t.id === i.tableId) ?? emptyTable(i.tableId, i.tableName, i.from, me); });
    const convs = new Set(tb.tables.map((t) => `table:${t.id}`));
    return { tables: [...merged, ...stubs], conversations: s.conversations.filter((c) => !(c.kind === 'table' && !convs.has(c.id) && c.tableId && !waiting.has(`table:${c.tableId}`))) };
  });
  // sistemas
  for (const x of sy) base[`system:${x.id}`] = x;
  useApp.setState((s) => ({ systems: [...sy.map((x) => (waiting.has(`system:${x.id}`) ? s.systems.find((y) => y.id === x.id) ?? x : x)), ...s.systems.filter((x) => !sy.some((y) => y.id === x.id) && (waiting.has(`system:${x.id}`) || x.authorId === 'td-oficial'))] }));
  // perfil
  base[`user:${me}`] = mine;
  if (!waiting.has(`user:${me}`)) useApp.setState((s) => ({ users: s.users.map((u) => (u.id === me ? { ...u, ...mine, pinnedTables: mine.pinnedTables ?? u.pinnedTables } : u)) }));
  // conversas
  for (const c of cv) base[`conversation:${c.id}`] = c;
  useApp.setState((s) => ({ conversations: [...cv.map((c) => (waiting.has(`conversation:${c.id}`) ? s.conversations.find((x) => x.id === c.id) ?? c : c)), ...s.conversations.filter((c) => !cv.some((y) => y.id === c.id) && waiting.has(`conversation:${c.id}`))] }));
  // amizades (e os perfis de quem aparece nelas)
  const people = [...fr.friends, ...fr.incoming, ...fr.outgoing];
  base['friends:all'] = fr;
  useApp.setState((s) => {
    const list: Friendship[] = [
      ...fr.friends.map((p) => ({ id: `f:${p.id}`, from: p.id, to: me, status: 'accepted' as const, at: 0 })),
      ...fr.incoming.map((p) => ({ id: `f:${p.id}`, from: p.id, to: me, status: 'pending' as const, at: 0 })),
      ...fr.outgoing.map((p) => ({ id: `f:${p.id}`, from: me, to: p.id, status: 'pending' as const, at: 0 })),
    ];
    const local = waiting.size && [...waiting].some((k) => k.startsWith('friendship:')) ? s.friendships : list;
    return { friendships: local, users: mergeUsers(s.users, people.map((p) => ({ id: p.id, name: p.name, handle: p.handle }))) };
  });
  await loadUsers(allIds());
  if (useApp.getState().meId !== me) return;
  await loadMessages(cv.map((c) => c.id));
}
type Person = { id: ID; name: string; handle?: string };
const mergeUsers = (cur: User[], add: Partial<User>[]) => {
  const m = new Map(cur.map((u) => [u.id, u])); for (const a of add) if (a.id) m.set(a.id, { ...(m.get(a.id) ?? { id: a.id, name: a.name ?? 'Membro' }), ...a } as User); return [...m.values()];
};
const allIds = () => { const s = useApp.getState(); return new Set([...s.tables.flatMap((t) => [t.gmId, ...t.members.map((m) => m.userId)]), ...s.conversations.flatMap((c) => c.memberIds), ...s.messages.map((m) => m.authorId)]); };
const profiles = new Map<ID, number>();   // id → quando foi buscado (cache de 5 min)
/** Nomes e avatares de quem aparece nas mesas e conversas (consulta em lote; sem o endpoint no servidor, segue com os nomes que já temos). */
export async function loadUsers(ids: Set<ID>) {
  const me = useApp.getState().meId, have = new Set(useApp.getState().users.filter((u) => u.name && u.name !== 'Membro').map((u) => u.id));
  const need = [...ids].filter((id) => id && id !== me && (!have.has(id) || Date.now() - (profiles.get(id) ?? 0) > 300000) && !profiles.has(id));
  for (let i = 0; i < need.length; i += 100) {
    const chunk = need.slice(i, i + 100);
    try { const r = await api<Partial<User>[]>(`/users?ids=${chunk.map(encodeURIComponent).join(',')}`); chunk.forEach((id) => profiles.set(id, Date.now())); useApp.setState((s) => ({ users: mergeUsers(s.users, r) })); }
    catch (e) { if (e instanceof ApiError && e.status === 404) { chunk.forEach((id) => profiles.set(id, Date.now())); break; } /* sem rede: tenta depois */ }
  }
  // quem ainda não tem perfil aparece como "Membro" (em vez de sumir da lista)
  useApp.setState((s) => ({ users: mergeUsers(s.users, [...ids].filter((id) => id && !s.users.some((u) => u.id === id)).map((id) => ({ id, name: 'Membro' }))) }));
}
async function loadMessages(convIds: ID[]) {
  for (const id of convIds) {
    try {
      const r = await api<{ messages: Message[] }>(`/conversations/${encodeURIComponent(id)}/messages?limit=50`);
      const have = new Set(useApp.getState().messages.map((m) => m.id));
      const add = r.messages.filter((m) => !have.has(m.id)).map((m) => ({ ...m, synced: true }));
      if (add.length) useApp.setState((s) => ({ messages: [...s.messages, ...add].sort((a, b) => a.at - b.at) }));
    } catch { /* conversa sem acesso ou sem rede */ }
  }
}

/* ---------- envio: mesas ---------- */
async function pushTable(id: ID) {
  let local = useApp.getState().tables.find((t) => t.id === id);
  const me = useApp.getState().meId;
  if (inviteStubs.has(id)) {   // convite: aceitar ou recusar
    if (!local) return;
    const accepted = local.members.some((m) => m.userId === me);
    const t = await api<Table | undefined>(`/tables/${id}/invites/respond`, { body: { accept: accepted } });
    inviteStubs.delete(id);
    if (t) { base[`table:${id}`] = t; useApp.setState((s) => ({ tables: s.tables.map((x) => (x.id === id ? t : x)) })); }
    else useApp.setState((s) => ({ tables: s.tables.filter((x) => x.id !== id) }));
    return;
  }
  let srv = base[`table:${id}`] as Table | undefined;
  if (!local) { if (srv && srv.gmId === me) await api(`/tables/${id}`, { method: 'DELETE' }); else if (srv && srv.members.some((m) => m.userId === me) && srv.gmId !== me) await api(`/tables/${id}/members/${me}`, { method: 'DELETE' }); delete base[`table:${id}`]; return; }
  if (!srv) {
    // o sistema escolhido precisa existir no servidor; senão a mesa nasce sem sistema (e o usuário é avisado)
    const sysOk = !local.systemId || !!base[`system:${local.systemId}`];
    if (!sysOk) notifyRejection({ entity: 'table', entityId: id, code: 'system_unavailable', message: 'O sistema escolhido ainda não está disponível no servidor; a mesa foi criada sem sistema.' });
    srv = await api<Table>('/tables', { body: { id, name: local.name, description: local.description, systemId: sysOk ? local.systemId : null } });
    // as faixas e playlists padrão (ambiências) o servidor já criou, com os ids dele: valem no lugar das locais
    useApp.setState((s) => ({ tables: s.tables.map((t) => (t.id === id ? { ...t, tracks: srv!.tracks, playlists: srv!.playlists } : t)) }));
    local = useApp.getState().tables.find((t) => t.id === id)!;
  }
  const ids = new Map<ID, ID>();   // ids que o servidor escolheu (cargos, biblioteca e recursos não aceitam id do cliente)
  const tid = (x: ID) => ids.get(x) ?? x;
  // dados da mesa
  const head: Record<string, unknown> = {};
  for (const k of ['name', 'description', 'color', 'banner'] as const) if (!eq(local[k], srv[k]) && local[k] !== undefined) head[k] = local[k];
  if (Object.keys(head).length) await api(`/tables/${id}`, { method: 'PATCH', body: head });
  if ((local.systemId ?? null) !== (srv.systemId ?? null) && (!local.systemId || base[`system:${local.systemId}`])) await api(`/tables/${id}/system`, { method: 'PUT', body: { systemId: local.systemId } });
  // cargos
  const sr = mapOf(srv.roles), lr = mapOf(local.roles);
  for (const r of srv.roles) if (!lr.has(r.id) && !r.locked) await api(`/tables/${id}/roles/${r.id}`, { method: 'DELETE' });
  for (const r of local.roles) {
    const old = sr.get(r.id);
    if (!old) { const n = await api<RoleDef>(`/tables/${id}/roles`, { body: { name: r.name } }); ids.set(r.id, n.id); if (!eq({ c: n.color, p: n.permissions }, { c: r.color, p: r.permissions })) await api(`/tables/${id}/roles/${n.id}`, { method: 'PATCH', body: { color: r.color, permissions: r.permissions } }); }
    else if (!old.locked && !eq({ n: old.name, c: old.color, p: old.permissions }, { n: r.name, c: r.color, p: r.permissions })) await api(`/tables/${id}/roles/${r.id}`, { method: 'PATCH', body: { name: r.name, color: r.color, permissions: r.permissions } });
  }
  const roleOrder = local.roles.map((r) => tid(r.id)), srvOrder = srv.roles.filter((r) => lr.has(r.id)).map((r) => r.id);
  if (roleOrder.length > 1 && (ids.size || !eq(roleOrder.filter((x) => srvOrder.includes(x)), srvOrder))) await api(`/tables/${id}/roles/order`, { method: 'PUT', body: { ids: roleOrder } });
  // membros
  const sm = mapOf(srv.members.map((m) => ({ ...m, id: m.userId })));
  for (const m of srv.members) if (!local.members.some((x) => x.userId === m.userId) && m.userId !== srv.gmId) await api(`/tables/${id}/members/${m.userId}`, { method: 'DELETE' });
  for (const m of local.members) { const old = sm.get(m.userId); const want = m.roleIds.map(tid); if (old && !eq([...old.roleIds].sort(), [...want].sort())) await api(`/tables/${id}/members/${m.userId}/roles`, { method: 'PUT', body: { roleIds: want } }); }
  for (const i of local.invites) if (i.status === 'pending' && !srv.invites.some((x) => x.userId === i.userId) && !local.members.some((m) => m.userId === i.userId)) await api(`/tables/${id}/invites`, { body: { userId: i.userId } });
  // categorias e canais
  const sc = mapOf<Category>(srv.categories), lc = mapOf<Category>(local.categories);
  for (const c of local.categories) { const old = sc.get(c.id); if (!old) await api(`/tables/${id}/categories`, { body: { id: c.id, name: c.name, ...(c.hidden ? { hidden: c.hidden } : {}), ...(c.hiddenFrom ? { hiddenFrom: c.hiddenFrom } : {}) } }); else if (!eq(old, c)) await api(`/tables/${id}/categories/${c.id}`, { method: 'PATCH', body: { name: c.name, hidden: !!c.hidden, hiddenFrom: c.hiddenFrom ?? null } }); }
  const ch = (c: Channel) => ({ name: c.name, description: c.description ?? '', hidden: !!c.hidden, hiddenFrom: c.hiddenFrom ?? null, access: c.access ?? null, categoryId: c.categoryId });
  const sch = mapOf<Channel>(srv.channels), lch = mapOf<Channel>(local.channels);
  for (const c of local.channels) { const old = sch.get(c.id); if (!old) { await api(`/tables/${id}/channels`, { body: { id: c.id, categoryId: c.categoryId, kind: c.kind, name: c.name } }); if (c.description || c.hidden || c.hiddenFrom || c.access) await api(`/tables/${id}/channels/${c.id}`, { method: 'PATCH', body: ch(c) }); } else if (!eq(ch(old), ch(c))) await api(`/tables/${id}/channels/${c.id}`, { method: 'PATCH', body: ch(c) }); }
  for (const c of srv.channels) if (!lch.has(c.id)) await api(`/tables/${id}/channels/${c.id}`, { method: 'DELETE' });
  for (const c of srv.categories) if (!lc.has(c.id)) await api(`/tables/${id}/categories/${c.id}`, { method: 'DELETE' });
  if (!eq(local.categories.map((c) => c.id).filter((x) => sc.has(x)), srv.categories.map((c) => c.id).filter((x) => lc.has(x)))) await api(`/tables/${id}/categories/order`, { method: 'PUT', body: { ids: local.categories.map((c) => c.id) } });
  if (!eq(local.channels.map((c) => c.id).filter((x) => sch.has(x)), srv.channels.map((c) => c.id).filter((x) => lch.has(x)))) await api(`/tables/${id}/channels/order`, { method: 'PUT', body: { items: local.channels.map((c) => ({ id: c.id, categoryId: c.categoryId })) } });
  // biblioteca, recursos, faixas e playlists
  await pushLib(`/tables/${id}`, srv.library, local.library);
  await pushAssets(`/tables/${id}`, srv.assets, local.assets);
  const st = mapOf<Track>(srv.tracks), lt = mapOf<Track>(local.tracks);
  for (const t of local.tracks ?? []) {
    const old = st.get(t.id);
    if (!old && t.src.kind === 'file') {   // o arquivo sobe antes (com a mesa dona, para os membros poderem ouvir); sem o arquivo aqui, a faixa espera
      const blob = await getLocalBlob(t.id); if (!blob) continue;
      await uploadMedia(t.id, blob, { name: t.name, tableId: id });
      await api(`/tables/${id}/tracks`, { body: { ...t, src: { kind: 'file', mediaId: t.id } } }); continue;
    }
    if (!old) await api(`/tables/${id}/tracks`, { body: t }); else if (!eq({ n: old.name, a: old.artist, b: old.album }, { n: t.name, a: t.artist, b: t.album })) await api(`/tables/${id}/tracks/${t.id}`, { method: 'PATCH', body: { name: t.name, artist: t.artist, album: t.album } });
  }
  for (const t of srv.tracks ?? []) if (!lt.has(t.id)) await api(`/tables/${id}/tracks/${t.id}`, { method: 'DELETE' });
  for (const t of local.tracks ?? []) { const old = st.get(t.id); if ((!old || !old.cover) && t.cover) { const cv = await getLocalBlob(coverKey(t.id)); if (cv) await putCoverRemote(id, t.id, cv).catch(() => undefined); } }   // capas guardadas aqui que o servidor ainda não tem
  const sp = mapOf<Playlist>(srv.playlists), lp = mapOf<Playlist>(local.playlists);
  for (const p of local.playlists ?? []) { const old = sp.get(p.id); if (!old) await api(`/tables/${id}/playlists`, { body: { id: p.id, name: p.name, trackIds: p.trackIds } }); else { if (old.name !== p.name) await api(`/tables/${id}/playlists/${p.id}`, { method: 'PATCH', body: { name: p.name } }); if (!eq(old.trackIds, p.trackIds)) await api(`/tables/${id}/playlists/${p.id}/tracks`, { method: 'PUT', body: { trackIds: p.trackIds } }); } }
  for (const p of srv.playlists ?? []) if (!lp.has(p.id)) await api(`/tables/${id}/playlists/${p.id}`, { method: 'DELETE' });
  if (!eq((local.playlists ?? []).map((p) => p.id).filter((x) => sp.has(x)), (srv.playlists ?? []).map((p) => p.id).filter((x) => lp.has(x)))) await api(`/tables/${id}/playlists/order`, { method: 'PUT', body: { ids: (local.playlists ?? []).map((p) => p.id) } });
  // fixar na barra
  const meU = useApp.getState().users.find((u) => u.id === me), want = !!meU?.pinnedTables?.includes(id), had = !!(base[`user:${me}`] as User | undefined)?.pinnedTables?.includes(id);
  if (want !== had) await api(`/tables/${id}/pin`, { body: { pinned: want } });
  // cópia final do servidor passa a valer (a não ser que o usuário tenha mexido nesta mesa durante o envio)
  const fresh = await api<Table>(`/tables/${id}`); base[`table:${id}`] = fresh;
  if (useApp.getState().tables.find((t) => t.id === id) === local) useApp.setState((s) => ({ tables: s.tables.map((t) => (t.id === id ? fresh : t)) }));
}
async function pushLib(prefix: string, srv: LibItem[] = [], local: LibItem[] = []) {
  const s = mapOf(srv), l = mapOf(local);
  for (const it of local) { const old = s.get(it.id); const body = { kind: it.kind, name: it.name, code: it.code, uri: it.uri, glyph: it.glyph, volume: it.volume }; if (!old) await api(`${prefix}/library`, { body }); else if (!eq({ n: old.name, c: old.code, v: old.volume, ch: old.characterId ?? null }, { n: it.name, c: it.code, v: it.volume, ch: it.characterId ?? null })) await api(`${prefix}/library/${it.id}`, { method: 'PATCH', body: { name: it.name, code: it.code, volume: it.volume, characterId: it.characterId ?? null } }); }
  for (const it of srv) if (!l.has(it.id)) await api(`${prefix}/library/${it.id}`, { method: 'DELETE' });
}
async function pushAssets(prefix: string, srv: Table['assets'] = [], local: Table['assets'] = []) {
  const s = mapOf(srv), l = mapOf(local);
  for (const a of local) if (!s.has(a.id)) { const { id: _i, ...rest } = a; await api(`${prefix}/assets`, { body: rest }); }
  for (const a of srv) if (!l.has(a.id)) await api(`${prefix}/assets/${a.id}`, { method: 'DELETE' });
}

/* ---------- envio: sistemas, perfil, conversas, amizades ---------- */
async function pushSystem(id: ID) {
  const local = useApp.getState().systems.find((x) => x.id === id), me = useApp.getState().meId; if (!local || local.authorId !== me) return;
  let srv = base[`system:${id}`] as System | undefined;
  if (!srv) srv = await api<System>('/systems', { body: { id, name: local.name, summary: local.summary } });
  const head = { name: local.name, summary: local.summary, published: local.published, tags: local.tags ?? [] };
  if (!eq(head, { name: srv.name, summary: srv.summary, published: srv.published, tags: srv.tags ?? [] })) await api(`/systems/${id}`, { method: 'PATCH', body: head });
  if (!eq(local.template, srv.template)) await api(`/systems/${id}/template`, { method: 'PUT', body: local.template });
  const ss = mapOf<SystemSheet>(srv.sheets), ls = mapOf<SystemSheet>(local.sheets);
  for (const x of local.sheets ?? []) {
    const old = ss.get(x.id);
    if (!old) { const n = await api<SystemSheet>(`/systems/${id}/sheets`, { body: { name: x.name, kind: x.kind } }); await api(`/systems/${id}/sheets/${n.id}`, { method: 'PATCH', body: { description: x.description, template: x.template } }); }
    else if (!eq(old, x)) await api(`/systems/${id}/sheets/${x.id}`, { method: 'PATCH', body: { name: x.name, kind: x.kind, description: x.description, template: x.template } });
  }
  for (const x of srv.sheets ?? []) if (!ls.has(x.id)) await api(`/systems/${id}/sheets/${x.id}`, { method: 'DELETE' });
  await pushAssets(`/systems/${id}`, srv.assets, local.assets);
  await pushLib(`/systems/${id}`, srv.library, local.library);
  const fresh = (await api<System[]>('/systems')).find((x) => x.id === id); if (fresh) { base[`system:${id}`] = fresh; if (useApp.getState().systems.find((x) => x.id === id) === local) useApp.setState((s) => ({ systems: s.systems.map((x) => (x.id === id ? fresh : x)) })); }
}
async function pushUser(id: ID) {
  const me = useApp.getState().meId; if (id !== me) return;
  const local = useApp.getState().users.find((u) => u.id === me), srv = base[`user:${me}`] as User | undefined; if (!local || !srv) return;
  const patch: Record<string, unknown> = {};
  for (const k of ['name', 'displayName', 'pronouns', 'bio', 'timezone', 'avatarColor', 'avatarUri'] as const) if ((local[k] ?? null) !== (srv[k] ?? null) && local[k] !== undefined) patch[k] = local[k];
  if (Object.keys(patch).length) base[`user:${me}`] = { ...srv, ...(await api<User>('/me', { method: 'PATCH', body: patch })) };
  if (local.handle && local.handle !== srv.handle) { const r = await api<{ handle: string }>('/me/handle', { method: 'PUT', body: { handle: local.handle } }); base[`user:${me}`] = { ...(base[`user:${me}`] as User), handle: r.handle }; }
}
async function pushConversation(id: ID) {
  const local = useApp.getState().conversations.find((c) => c.id === id), srv = base[`conversation:${id}`] as Conversation | undefined, me = useApp.getState().meId;
  if (!local) { if (srv && srv.kind === 'group') await api(`/conversations/${encodeURIComponent(id)}/leave`, { body: {} }); delete base[`conversation:${id}`]; return; }
  if (local.kind === 'table') return;
  if (srv) { if (!local.memberIds.includes(me)) await api(`/conversations/${encodeURIComponent(id)}/leave`, { body: {} }); return; }
  const made = local.kind === 'dm' ? await api<Conversation>('/conversations/dm', { body: { userId: local.memberIds.find((m) => m !== me) } })
    : await api<Conversation>('/conversations/groups', { body: { id, name: local.name, memberIds: local.memberIds.filter((m) => m !== me), tableId: local.tableId } });
  base[`conversation:${made.id}`] = made;
  if (made.id !== id) useApp.setState((s) => ({ conversations: s.conversations.map((c) => (c.id === id ? made : c)), messages: s.messages.map((m) => (m.conversationId === id ? { ...m, conversationId: made.id } : m)) }));
}
async function pushFriends() {
  const me = useApp.getState().meId, srv = (base['friends:all'] ?? { friends: [], incoming: [], outgoing: [] }) as { friends: Person[]; incoming: Person[]; outgoing: Person[] };
  const mine = useApp.getState().friendships.filter((f) => f.from === me || f.to === me), other = (f: Friendship) => (f.from === me ? f.to : f.from);
  const has = (l: Person[], id: ID) => l.some((p) => p.id === id);
  for (const f of mine) {
    const o = other(f);
    if (f.status === 'accepted' && has(srv.incoming, o)) await api(`/friends/${o}/respond`, { body: { accept: true } });
    else if (f.status === 'pending' && f.from === me && !has(srv.outgoing, o) && !has(srv.friends, o)) await api('/friends', { body: { handleOrId: o } });
  }
  for (const p of srv.incoming) if (!mine.some((f) => other(f) === p.id)) await api(`/friends/${p.id}/respond`, { body: { accept: false } });
  for (const p of [...srv.friends, ...srv.outgoing]) if (!mine.some((f) => other(f) === p.id)) await api(`/friends/${p.id}`, { method: 'DELETE' });
  base['friends:all'] = await api('/friends');
}

/* ---------- remessa ---------- */
export const REST_ENTITIES = ['table', 'system', 'user', 'credential', 'conversation', 'friendship'];
/** Envia a fila das entidades REST. Devolve os itens resolvidos (os que falharem por rede ou erro do servidor ficam). */
export async function pushRest(items: { id: string; entity: string; entityId: ID }[]): Promise<string[]> {
  const done: string[] = []; const groups = new Map<string, typeof items>();
  for (const it of items) { if (!REST_ENTITIES.includes(it.entity)) continue; const k = it.entity === 'friendship' ? 'friendship:*' : `${it.entity}:${it.entityId}`; groups.set(k, [...(groups.get(k) ?? []), it]); }
  const run: Record<string, (id: ID) => Promise<void>> = { table: pushTable, system: pushSystem, user: pushUser, conversation: pushConversation, friendship: () => pushFriends(), credential: async () => undefined };
  for (const [k, list] of groups) {
    const [entity, ...rest] = k.split(':'), id = rest.join(':');
    try { await run[entity](id); done.push(...list.map((x) => x.id)); }
    catch (e) {
      if (e instanceof ApiError && (e.status === 0 || e.status >= 500 || e.status === 401)) continue;   // sem rede ou problema do servidor: tenta de novo depois
      notifyRejection({ entity, entityId: id, code: e instanceof ApiError ? e.code : 'rejected', message: e instanceof Error ? e.message : '' });
      done.push(...list.map((x) => x.id));
      setTimeout(() => void pullRest().catch(() => undefined), 0);   // o servidor manda: volta ao que ele tem (depois de a fila ser limpa)
    }
  }
  return done;
}

/* ---------- ações que dependem do servidor ---------- */
/** Entrar numa mesa pelo código (o servidor é quem conhece o código). */
export async function joinTableRemote(code: string): Promise<ID | null> {
  try { const t = await api<Table>('/tables/join', { body: { code: code.trim().toUpperCase() } }); base[`table:${t.id}`] = t; useApp.setState((s) => ({ tables: [...s.tables.filter((x) => x.id !== t.id), t] })); await pullRest().catch(() => undefined); return t.id; }
  catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
}
/** Pedido de amizade por @identificador (o servidor procura a pessoa). */
export async function friendRequestRemote(handleOrId: string): Promise<'ok' | 'accepted' | 'exists' | 'self' | 'unknown'> {
  const r = await api<{ result: 'ok' | 'accepted' | 'exists' | 'self' | 'unknown' }>('/friends', { body: { handleOrId: handleOrId.trim().replace(/^@/, '').toLowerCase() } });
  await pullRest().catch(() => undefined); return r.result;
}
export const restBase = base;
/** Avisa o servidor da troca de senha (a senha local não vale mais quando há conta online). */
export const changePasswordRemote = (current: string, next: string) => api('/me/password', { method: 'PUT', body: { current, next } });
export { applyRemote as _applyRemote, useSession as _useSession };

/* ---------- ações que valem para conta online e para o modo local ---------- */
import { signedInRemote } from './remote';
/** Pedido de amizade: no servidor se houver conta; senão, entre os perfis deste aparelho. */
export async function friendRequest(key: string) { return signedInRemote() ? friendRequestRemote(key) : useApp.getState().sendFriendRequest(key); }
/** Entrar numa mesa pelo código. */
export async function joinTable(code: string): Promise<ID | null> { return signedInRemote() ? joinTableRemote(code) : useApp.getState().joinByCode(code); }
/** Trocar a senha. Com conta online vale a do servidor (pede a atual). */
export async function changePassword(current: string | null, next: string): Promise<'ok' | 'weak' | 'wrong'> {
  if (!signedInRemote()) return useApp.getState().setPassword(current, next);
  try { await changePasswordRemote(current ?? '', next); return 'ok'; }
  catch (e) { if (e instanceof ApiError && e.code === 'weak_password') return 'weak'; if (e instanceof ApiError && (e.code === 'wrong_password' || e.status === 401)) return 'wrong'; throw e; }
}

/** Convite por código (precisa de conta online): gera um código novo (o anterior deixa de valer), liga de novo ou desliga. */
export async function manageInvite(tableId: ID, action: 'rotate' | 'off', opts: { expiresInHours?: number; maxUses?: number } = {}): Promise<void> {
  const patch = (p: Partial<Table>) => useApp.setState((s) => ({ tables: s.tables.map((t) => (t.id === tableId ? { ...t, ...p } : t)) }));
  if (action === 'off') { await api(`/tables/${tableId}/invite-code`, { method: 'DELETE' }); patch({ inviteCode: '', inviteExpiresAt: undefined, inviteMaxUses: undefined, inviteUses: 0 }); }
  else {
    const r = await api<{ inviteCode: string; inviteExpiresAt?: string; inviteMaxUses?: number; inviteUses?: number }>(`/tables/${tableId}/invite-code/rotate`, { body: { expiresInHours: opts.expiresInHours ?? 0, maxUses: opts.maxUses ?? 0 } });
    patch({ inviteCode: r.inviteCode, inviteExpiresAt: r.inviteExpiresAt, inviteMaxUses: r.inviteMaxUses, inviteUses: r.inviteUses ?? 0 });
  }
  const b = base[`table:${tableId}`] as Table | undefined; const l = useApp.getState().tables.find((t) => t.id === tableId);
  if (b && l) base[`table:${tableId}`] = { ...b, inviteCode: l.inviteCode, inviteExpiresAt: l.inviteExpiresAt, inviteMaxUses: l.inviteMaxUses, inviteUses: l.inviteUses };
}

/* ---------- capas das faixas ---------- */
const coverKey = (trackId: ID) => `cover:${trackId}`;
/** Sobe a capa de uma faixa (PUT, imagem até 2 MB). Falha em silêncio se a faixa ainda não está no servidor: a próxima sincronização repete. */
export async function putCoverRemote(tableId: ID, trackId: ID, blob: Blob): Promise<void> {
  const fd = new FormData(); fd.append('file', blob, 'capa');
  const r = await apiRaw(`/tables/${encodeURIComponent(tableId)}/tracks/${encodeURIComponent(trackId)}/cover`, { method: 'PUT', body: fd });
  if (!r.ok) throw new ApiError(r.status, 'cover_failed', 'Não foi possível enviar a capa');
  const b = base[`table:${tableId}`] as Table | undefined; if (b) base[`table:${tableId}`] = { ...b, tracks: (b.tracks ?? []).map((t) => (t.id === trackId ? { ...t, cover: true } : t)) };
}
/** Guarda a capa neste aparelho e a envia para a mesa (se houver conta online e a faixa já existir lá). */
export async function saveCover(tableId: ID, trackId: ID, blob: Blob): Promise<void> {
  await putLocalBlob(coverKey(trackId), blob);
  if (useSession.getState().refreshToken && (base[`table:${tableId}`] as Table | undefined)?.tracks?.some((t) => t.id === trackId)) await putCoverRemote(tableId, trackId, blob).catch(() => undefined);
}
/** Capa da faixa: a daqui ou, se for de outra pessoa, baixada do servidor (e guardada). */
export async function loadCover(trackId: ID): Promise<Blob | undefined> {
  const local = await getLocalBlob(coverKey(trackId)); if (local) return local;
  const tableId = useApp.getState().tables.find((t) => t.tracks?.some((x) => x.id === trackId))?.id; if (!tableId) return undefined;
  if (!useSession.getState().refreshToken) return undefined;
  try {
    const r = await apiRaw(`/tables/${encodeURIComponent(tableId)}/tracks/${encodeURIComponent(trackId)}/cover`); if (!r.ok) return undefined;
    const b = await r.blob(); await putLocalBlob(coverKey(trackId), b); return b;
  } catch { return undefined; }
}
