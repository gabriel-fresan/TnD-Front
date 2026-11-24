import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useApp, cleanData } from './app-store';
import { applyRemote, configureRemote, httpSync, login, pullNow, stopRemote, useSession, api } from './remote';
import { setSyncAdapter } from './sync';
import { applyMusicState } from './remote-music';
import { describeRejection, onRejected } from './remote';
import type { Character, Note } from './types';

/** Servidor falso: cada teste diz como responder por rota. */
type Handler = (body: any, headers: Record<string, string>) => { status?: number; json?: unknown };
let routes: Record<string, Handler> = {}; let dyn: [RegExp, Handler][] = []; let calls: { path: string; body: any; headers: Record<string, string> }[] = [];
const fakeFetch = (async (url: string, init: RequestInit = {}) => {
  const path = url.replace('http://srv', ''), body = init.body ? JSON.parse(String(init.body)) : undefined, headers = (init.headers ?? {}) as Record<string, string>;
  calls.push({ path, body, headers });
  const key = `${init.method ?? 'GET'} ${path.split('?')[0]}`;
  const h = routes[key] ?? dyn.find(([re]) => re.test(key))?.[1];
  if (!h) return new Response(JSON.stringify({ error: { code: 'not_found', message: path } }), { status: 404 });
  const r = h(body, headers);
  return new Response(r.json === undefined ? null : JSON.stringify(r.json), { status: r.status ?? 200 });
}) as unknown as typeof fetch;

const user = { id: 'srv-u1', name: 'Ana', handle: 'ana', email: 'ana@x.com' };
beforeEach(async () => {
  routes = {
    'POST /auth/login': () => ({ json: { user, accessToken: 'a1', refreshToken: 'r1' } }),
    'GET /sync/pull': () => ({ json: { changes: [], serverTime: 1000, hasMore: false } }),
  };
  calls = []; dyn = [];
  useApp.setState(cleanData());
  useSession.getState().set({ accessToken: null, refreshToken: null, userId: null, since: 0, lastEventId: 0, versions: {}, shadow: {} });
  configureRemote('http://srv', { fetch: fakeFetch });
  await login({ email: 'ana@x.com', password: '12345678' });
  stopRemote(); setSyncAdapter(httpSync);   // sem WebSocket nos testes, mas com o envio HTTP
});
afterEach(() => { stopRemote(); configureRemote(null); });

describe('cliente do backend', () => {
  it('login guarda os tokens e entra com o id do servidor', () => {
    expect(useApp.getState().meId).toBe('srv-u1');
    expect(useApp.getState().users.find((u) => u.id === 'srv-u1')?.name).toBe('Ana');
    expect(useSession.getState()).toMatchObject({ accessToken: 'a1', refreshToken: 'r1', userId: 'srv-u1' });
  });

  it('renova o token uma vez quando o acesso expira e manda o esquema do cliente', async () => {
    let n = 0;
    routes['GET /me'] = (_b, h) => (h.Authorization === 'Bearer a2' ? { json: user } : (n++, { status: 401, json: { error: { code: 'unauthenticated', message: 'x' } } }));
    routes['POST /auth/refresh'] = (b) => (b.refreshToken === 'r1' ? { json: { accessToken: 'a2', refreshToken: 'r2' } } : { status: 401, json: {} });
    expect(await api('/me')).toEqual(user);
    expect(n).toBe(1); expect(useSession.getState().refreshToken).toBe('r2');
    expect(calls.find((c) => c.path === '/me')!.headers['X-Client-Schema']).toBe('17');
  });

  it('push: aplicado sai da fila, transitório fica, recusado desfaz e só a mensagem confirmada vira enviada', async () => {
    const s = useApp.getState();
    s.saveNote({ tableId: null, title: 'ok', body: '' });
    s.saveNote({ tableId: null, title: 'recusada', body: '' });
    s.saveNote({ tableId: null, title: 'depois', body: '' });
    const [ok, bad, later] = useApp.getState().notes;
    useApp.setState({ conversations: [{ id: 'c1', kind: 'dm', name: '', memberIds: ['srv-u1', 'x'] } as never] });
    s.sendMessage('c1', 'oi');
    routes['POST /sync/push'] = (b) => ({ json: { serverTime: 2, results: b.ops.map((o: any) =>
      o.entityId === ok.id ? { opId: o.opId, status: 'applied', version: 3 }
        : o.entityId === bad.id ? { opId: o.opId, status: 'rejected', code: 'validation', message: 'não' }
        : o.entityId === later.id ? { opId: o.opId, status: 'rejected', code: 'server_error', message: '' }
        : { opId: o.opId, status: 'applied', version: 1 }) } });
    await useApp.getState().flushOutbox();
    const push = calls.find((c) => c.path === '/sync/push')!;
    expect(push.body.ops.every((o: any) => ['note', 'message'].includes(o.entity))).toBe(true);
    expect(push.body.ops.find((o: any) => o.entityId === ok.id).data.title).toBe('ok');
    const st = useApp.getState();
    expect(st.notes.map((n) => n.title).sort()).toEqual(['depois', 'ok']);           // a recusada (nova) foi desfeita
    expect(st.outbox.some((o) => o.entityId === later.id)).toBe(true);               // transitória: tenta de novo
    expect(st.outbox.some((o) => o.entityId === ok.id)).toBe(false);
    expect(st.messages.find((m) => m.text === 'oi')?.synced).toBe(true);
    expect(useSession.getState().versions[`note:${ok.id}`]).toBe(3);
    // próxima edição leva baseVersion
    useApp.getState().saveNote({ id: ok.id, tableId: null, title: 'ok 2', body: '' });
    await useApp.getState().flushOutbox();
    expect(calls.filter((c) => c.path === '/sync/push').at(-1)!.body.ops.find((o: any) => o.entityId === ok.id).baseVersion).toBe(3);
  });

  it('conflito em ficha junta os valores e reenvia; conflito sem servidor apaga', async () => {
    const id = useApp.getState().createCharacter({ name: 'Aria', kind: 'pc', tableId: null, systemId: null });
    useApp.getState().setCharacterValue(id, 'forca', 12);
    useApp.getState().saveNote({ tableId: null, title: 'some', body: '' });
    const note = useApp.getState().notes[0];
    routes['POST /sync/push'] = (b) => ({ json: { serverTime: 3, results: b.ops.map((o: any) => o.entity === 'character'
      ? { opId: o.opId, status: 'conflict', version: 7, server: { ...o.data, name: 'Aria (servidor)', values: { destreza: 15, forca: 9 } } }
      : { opId: o.opId, status: 'conflict', version: 2 }) } });
    await useApp.getState().flushOutbox();
    const c = useApp.getState().characters.find((x) => x.id === id) as Character;
    expect(c.name).toBe('Aria (servidor)'); expect(c.values).toEqual({ destreza: 15, forca: 12 });
    expect(useSession.getState().versions[`character:${id}`]).toBe(7);
    expect(useApp.getState().outbox.some((o) => o.entityId === id)).toBe(true);      // reenvia com a versão nova
    expect(useApp.getState().notes.some((n) => n.id === note.id)).toBe(false);
  });

  it('pull aplica mudanças sem gerar fila e guarda o serverTime', async () => {
    const n: Note = { id: 'n-srv', ownerId: 'srv-u1', tableId: null, title: 'do servidor', body: '', updatedAt: 1 } as Note;
    routes['GET /sync/pull'] = () => ({ json: { changes: [{ entity: 'note', entityId: 'n-srv', op: 'upsert', version: 4, data: n }, { entity: 'character', entityId: 'nada', op: 'delete', version: 1 }], serverTime: 5000, hasMore: false } });
    await pullNow();
    expect(useApp.getState().notes.find((x) => x.id === 'n-srv')?.title).toBe('do servidor');
    expect(useApp.getState().outbox).toHaveLength(0);
    expect(useSession.getState().since).toBe(5000);
    applyRemote('note', 'n-srv', 'delete');
    expect(useApp.getState().notes.some((x) => x.id === 'n-srv')).toBe(false);
  });
});

describe('ordem das notas', () => {
  it('nota nova recebe a próxima posição e posições antigas em ms são renumeradas', async () => {
    const { renumberNotes } = await import('./app-store');
    useApp.setState(cleanData()); useApp.setState({ meId: 'u' });
    useApp.getState().saveNote({ tableId: null, title: 'a', body: '' }); useApp.getState().saveNote({ tableId: null, title: 'b', body: '' });
    expect(useApp.getState().notes.map((n) => n.order)).toEqual([1, 2]);
    const old = [{ id: 'x', ownerId: 'u', order: 1795531608890 }, { id: 'y', ownerId: 'u', order: 1795531608000 }, { id: 'z', ownerId: 'v', order: 3 }] as Note[];
    expect(renumberNotes(old).map((n) => [n.id, n.order])).toEqual([['x', 2], ['y', 1], ['z', 1]]);
  });
});

describe('mesas por REST', () => {
  it('mesa nova: cria no servidor e só envia a diferença depois', async () => {
    const mk = (over: object = {}) => ({ id: 'T', name: 'Mesa', description: '', gmId: 'srv-u1', systemId: null, categories: [], channels: [], library: [], tracks: [], playlists: [], members: [{ userId: 'srv-u1', roleIds: ['r-gm'] }], roles: [{ id: 'r-gm', name: 'Mestre', color: '#000', permissions: [], locked: true }], assets: [], invites: [], inviteCode: 'ABC123', createdAt: 1, ...over });
    let server = mk();
    routes['POST /tables'] = (b) => { const l = useApp.getState().tables.find((t) => t.id === b.id)!; server = { ...mk(), ...JSON.parse(JSON.stringify(l)), name: b.name, description: b.description, inviteCode: 'ABC123', invites: [] }; return { status: 201, json: server }; };   // o servidor cria canais e cargos padrão, iguais aos do app
    dyn.push([/^PATCH \/tables\/[^/]+$/, (b) => { server = { ...server, ...b }; return { json: server }; }]);
    dyn.push([/^GET \/tables\/[^/]+$/, () => ({ json: server })]);
    dyn.push([/^POST \/tables\/[^/]+\/pin$/, () => ({ status: 204 })]);
    dyn.push([/^POST \/tables\/[^/]+\/roles$/, (b) => ({ status: 201, json: { id: 'r-srv', name: b.name, color: '#6750A4', permissions: [] } })]);
    dyn.push([/^PUT \/tables\/[^/]+\/roles\/order$/, () => ({ json: [] })]);
    dyn.push([/^PATCH \/tables\/[^/]+\/roles\/[^/]+$/, () => ({ json: {} })]);
    const id = useApp.getState().createTable({ name: 'Mesa Nova', description: 'x', systemId: null });
    await useApp.getState().flushOutbox();
    expect(calls.some((c) => c.path === '/tables' && c.body?.id === id && c.body?.name === 'Mesa Nova')).toBe(true);
    expect(useApp.getState().outbox.filter((o) => o.entity === 'table')).toHaveLength(0);
    expect(useApp.getState().tables.find((t) => t.id === id)?.inviteCode).toBe('ABC123');   // cópia do servidor assumiu
    calls = [];
    useApp.getState().updateTable(id, { name: 'Renomeada' });
    await useApp.getState().flushOutbox();
    const patches = calls.filter((c) => c.path.startsWith('/tables/'));
    expect(patches.some((c) => c.path === `/tables/${id}` && c.body?.name === 'Renomeada' && Object.keys(c.body).length === 1)).toBe(true);
    expect(calls.some((c) => c.path === '/tables')).toBe(false);   // não cria de novo
  });

  it('erro do servidor (403) desfaz: volta ao que o servidor tem', async () => {
    routes['GET /tables'] = () => ({ json: { tables: [], invites: [] } });
    routes['GET /systems'] = () => ({ json: [] }); routes['GET /conversations'] = () => ({ json: [] });
    routes['GET /friends'] = () => ({ json: { friends: [], incoming: [], outgoing: [] } }); routes['GET /me'] = () => ({ json: user });
    routes['POST /tables'] = () => ({ status: 403, json: { error: { code: 'forbidden', message: 'não' } } });
    const id = useApp.getState().createTable({ name: 'Proibida', description: '', systemId: null });
    await useApp.getState().flushOutbox();
    await new Promise((r) => setTimeout(r, 50));
    expect(useApp.getState().tables.some((t) => t.id === id)).toBe(false);
    expect(useApp.getState().outbox.filter((o) => o.entity === 'table')).toHaveLength(0);
  });
});

describe('música da chamada (recebendo)', () => {
  it('toca a faixa pedida na posição certa (compensando o atraso) e ignora o que eu mesmo mandei', async () => {
    const tid = useApp.getState().createTable({ name: 'Mesa', description: '', systemId: null });
    const tracks = useApp.getState().tables.find((t) => t.id === tid)!.tracks!;
    const calls: any[] = []; const st: any = { tableId: null, queue: [], index: 0, playing: false, position: 0, play: async (...a: any[]) => { calls.push(['play', ...a]); st.tableId = tid; st.queue = a[1]; st.index = a[2]; }, toggle: () => { calls.push(['toggle']); st.playing = !st.playing; }, seek: (s: number) => { calls.push(['seek', s]); st.position = s; } };
    const store = { getState: () => st, subscribe: () => () => undefined };
    const ok = await applyMusicState(store, { type: 'music.state', tableId: tid, trackId: tracks[1].id, queue: tracks.map((t) => t.id), playing: true, position: 10, by: 'outro', at: 1000 }, 4000);
    expect(ok).toBe(true);
    expect(calls[0][0]).toBe('play'); expect(calls[0][3]).toBe(1);
    expect(calls.some((c) => c[0] === 'toggle')).toBe(true);
    expect(calls.find((c) => c[0] === 'seek')![1]).toBeCloseTo(13);   // 10 s + 3 s de atraso
    expect(await applyMusicState(store, { type: 'music.state', tableId: tid, trackId: tracks[0].id, playing: true, by: useApp.getState().meId })).toBe(false);
  });
});

describe('sistema que o servidor não tem', () => {
  it('a mesa nasce sem sistema e o usuário é avisado (em vez de 422 e a mesa sumir)', async () => {
    const seen: string[] = []; const off = onRejected((r) => seen.push(describeRejection(r)));
    let body: any;
    routes['POST /tables'] = (b) => { body = b; const l = useApp.getState().tables.find((t) => t.id === b.id)!; return { status: 201, json: { ...JSON.parse(JSON.stringify(l)), systemId: b.systemId, inviteCode: 'ZZZ999', invites: [] } }; };
    dyn.push([/^GET \/tables\/[^/]+$/, () => ({ json: useApp.getState().tables[0] })]);
    dyn.push([/^(POST|PUT|PATCH|DELETE) \/tables\/.*$/, () => ({ status: 204 })]);
    useApp.getState().createTable({ name: 'Com sistema', description: '', systemId: 'sys-d20' });
    await useApp.getState().flushOutbox();
    off();
    expect(body.systemId).toBeNull();
    expect(seen.some((m) => m.includes('sem sistema'))).toBe(true);
    expect(describeRejection({ entity: 'note', entityId: 'x', code: 'forbidden', message: '' })).toContain('permissão');
  });
});
