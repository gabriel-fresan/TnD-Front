import { afterAll, describe, expect, it, vi } from 'vitest';
import { useMapStore } from './map-store';
import { bindMusic } from './remote-music';
import { useVoiceStore } from './voice';
import { rollShared } from './remote-live';
import { useDiceStore } from './dice-store';
import { cleanData, useApp } from './app-store';
import { configureRemote, httpSync, importLocal, localLeftovers, login, pullNow, register, startRemote, stopRemote, useSession, api } from './remote';
import { friendRequestRemote, joinTableRemote, pullRest } from './remote-rest';
import { downloadMedia, mediaUrl } from './remote-media';
import { getBlob, putBlob, setBlobStore } from './blobs';
import { setSyncAdapter } from './sync';

/** Contra um backend de verdade: rode com TD_E2E_API=http://127.0.0.1:8443 npx vitest run remote.e2e */
const API = process.env.TD_E2E_API;
const fresh = () => { useApp.setState(cleanData()); useSession.getState().set({ accessToken: null, refreshToken: null, userId: null, email: null, since: 0, lastEventId: 0, versions: {}, shadow: {} }); };

describe.skipIf(!API)('backend real', () => {
  afterAll(() => { stopRemote(); configureRemote(null); });
  const email = `e2e-${Date.now()}@td.test`, password = 'senha-forte-123';

  it('cadastro, envio pela fila, outro aparelho baixa e o WebSocket avisa', async () => {
    configureRemote(API!);
    fresh();
    await register({ name: 'E2E', email, password });
    stopRemote(); setSyncAdapter(httpSync);
    const me = useApp.getState().meId;
    expect(me).toBe(useSession.getState().userId);
    expect((await api<{ id: string }>('/me')).id).toBe(me);

    // "outro aparelho" ouvindo o WebSocket
    const ws = new WebSocket(`${API!.replace(/^http/, 'ws')}/realtime?token=${useSession.getState().accessToken}`);
    const got: any[] = []; ws.onmessage = (m) => got.push(JSON.parse(String(m.data)));
    await new Promise((r) => { ws.onopen = r; });

    const s = useApp.getState();
    s.saveNote({ tableId: null, title: 'Plano da sessão', body: 'Taverna e gancho' });
    const cid = s.createCharacter({ name: 'Aria', kind: 'pc', tableId: null, systemId: null });
    s.setCharacterValue(cid, 'forca', 14);
    expect(await useApp.getState().flushOutbox()).toBe(true);
    const st = useApp.getState();
    expect(st.outbox.filter((o) => ['note', 'character'].includes(o.entity))).toHaveLength(0);
    const note = st.notes[0];
    expect(useSession.getState().versions[`note:${note.id}`]).toBeGreaterThan(0);

    await new Promise((r) => setTimeout(r, 800));
    expect(got.some((e) => e.type === 'entity.changed' && e.entity === 'note' && e.entityId === note.id)).toBe(true);
    ws.close();

    // segundo aparelho: entra do zero e baixa tudo
    fresh();
    await login({ email, password });
    stopRemote();
    await pullNow();
    const b = useApp.getState();
    expect(b.notes.find((n) => n.id === note.id)?.title).toBe('Plano da sessão');
    expect(b.characters.find((c) => c.id === cid)?.values.forca).toBe(14);
    expect(b.outbox).toHaveLength(0);
  }, 20000);

  it('senha errada vira invalid_credentials', async () => {
    fresh();
    await expect(login({ email, password: 'errada-123456' })).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  it('mesa, cargos, canais, convite, amizade, conversa e sistema vão pelo servidor', async () => {
    configureRemote(API!);
    const stamp = Date.now();
    // duas pessoas, cada uma no seu "aparelho"
    fresh(); await register({ name: 'Mestre', email: `m-${stamp}@td.test`, password, handle: `mestre${stamp}` }); stopRemote(); setSyncAdapter(httpSync);
    const A = { id: useApp.getState().meId, tok: { ...useSession.getState() } };
    fresh(); await register({ name: 'Jogador', email: `j-${stamp}@td.test`, password, handle: `jog${stamp}` }); stopRemote(); setSyncAdapter(httpSync);
    const B = { id: useApp.getState().meId, tok: { ...useSession.getState() } };
    const as = (p: typeof A) => { useSession.getState().set({ accessToken: p.tok.accessToken, refreshToken: p.tok.refreshToken, userId: p.id, email: null, versions: {}, shadow: {} }); useApp.setState({ ...cleanData(), meId: p.id, users: [...cleanData().users, { id: p.id, name: 'eu', handle: 'eu', pinnedTables: [] } as never] }); };

    // A: mesa com canal e cargo novos, renomeada, com sistema próprio
    as(A);
    await pullRest();
    const st = useApp.getState();
    const tid = st.createTable({ name: 'Mesa e2e', description: 'd', systemId: null });
    const cat = useApp.getState().tables[0].categories[0].id;
    st.addChannel({ tableId: tid, categoryId: cat, kind: 'chat', name: 'Fofoca' });
    st.createRole(tid, 'Bardo');
    st.updateTable(tid, { name: 'Mesa e2e (renomeada)' });
    const sid = st.createSystem('Sistema e2e', 'resumo');
    expect(await useApp.getState().flushOutbox()).toBe(true);
    expect(useApp.getState().outbox.filter((o) => ['table', 'system'].includes(o.entity))).toHaveLength(0);
    const srv = (await api<{ tables: any[] }>('/tables')).tables.find((t) => t.id === tid);
    expect(srv.name).toBe('Mesa e2e (renomeada)');
    expect(srv.channels.some((c: any) => c.name === 'Fofoca')).toBe(true);
    expect(srv.roles.some((r: any) => r.name === 'Bardo')).toBe(true);
    expect((await api<any[]>('/systems')).some((x) => x.id === sid)).toBe(true);
    const code = srv.inviteCode as string;

    // B: entra pelo código, vira amigo de A, e conversam
    as(B);
    await pullRest();
    expect(await joinTableRemote(code)).toBe(tid);
    expect(useApp.getState().tables.find((t) => t.id === tid)?.members.some((m) => m.userId === B.id)).toBe(true);
    const meA = (await api<{ handle: string }>('/me')).handle;   // (B autenticado) só para garantir sessão válida
    expect(meA).toBeTruthy();
    const ahandle = (await (async () => { as(A); return api<{ handle: string }>('/me'); })()).handle;
    as(B);
    expect(await friendRequestRemote(ahandle)).toBe('ok');
    as(A); await pullRest();
    expect(useApp.getState().friendships.some((f) => f.status === 'pending' && f.to === A.id)).toBe(true);
    expect(useApp.getState().users.find((u) => u.id === B.id)?.name).toBe('Jogador');   // perfil de quem está na mesa vem do servidor
    useApp.getState().respondFriend(useApp.getState().friendships.find((f) => f.to === A.id)!.id, true);
    await useApp.getState().flushOutbox();
    const fr = await api<{ friends: any[] }>('/friends'); expect(fr.friends.some((f) => f.id === B.id)).toBe(true);
    const dm = useApp.getState().openDm(B.id);
    useApp.getState().sendMessage(dm, 'oi, jogador');
    await useApp.getState().flushOutbox();
    expect(useApp.getState().outbox).toHaveLength(0);
    const convs = await api<any[]>('/conversations'); expect(convs.some((c) => c.kind === 'dm' && c.memberIds.includes(B.id))).toBe(true);
    as(B); await pullRest();
    expect(useApp.getState().messages.some((m) => m.text === 'oi, jogador')).toBe(true);
  }, 60000);

  it('importa o que foi criado sem conta e o servidor devolve com os dados', async () => {
    configureRemote(API!);
    fresh();
    const local = useApp.getState().createUser('Local');
    const st = useApp.getState();
    const tid = st.createTable({ name: 'Mesa local', description: 'criada sem conta', systemId: null });
    st.saveNote({ tableId: null, title: 'Nota local', body: 'oi' });
    const cid = st.createCharacter({ name: 'Herói local', kind: 'pc', tableId: tid, systemId: null });
    st.setCharacterValue(cid, 'forca', 17);
    await register({ name: 'Importador', email: `imp-${Date.now()}@td.test`, password }); stopRemote(); setSyncAdapter(httpSync);
    const left = localLeftovers();
    expect(left?.owner).toBe(local); expect(left?.counts.mesas).toBe(1); expect(left?.counts.notas).toBe(1);
    const r = await importLocal();
    expect(r.errors).toEqual([]); expect(r.counts.tables ?? r.counts.mesas ?? 0).toBeGreaterThan(0);
    expect(localLeftovers()).toBeNull();
    const b = useApp.getState();
    expect(b.tables.some((t) => t.name === 'Mesa local' && t.gmId === useApp.getState().meId)).toBe(true);
    expect(b.notes.some((n) => n.title === 'Nota local')).toBe(true);
    expect(b.characters.find((c) => c.name === 'Herói local')?.values.forca).toBe(17);
    expect(b.tables.filter((t) => t.name === 'Mesa local')).toHaveLength(1);   // sem duplicata local
  }, 30000);

  it('arquivo de chat sobe com o id do app e outra pessoa da conversa consegue baixar', async () => {
    configureRemote(API!);
    const mem = new Map<string, Blob>(); setBlobStore({ put: async (id, d) => { mem.set(id, d); }, get: async (id) => mem.get(id) });
    const stamp = Date.now();
    fresh(); await register({ name: 'Ana', email: `ana-${stamp}@td.test`, password, handle: `ana${stamp}` }); stopRemote(); setSyncAdapter(httpSync);
    const A = { id: useApp.getState().meId, s: { ...useSession.getState() } };
    fresh(); await register({ name: 'Bia', email: `bia-${stamp}@td.test`, password, handle: `bia${stamp}` }); stopRemote(); setSyncAdapter(httpSync);
    const B = { id: useApp.getState().meId, s: { ...useSession.getState() } };
    const as = (p: typeof A) => { useSession.getState().set({ accessToken: p.s.accessToken, refreshToken: p.s.refreshToken, userId: p.id, email: null, versions: {}, shadow: {}, uploaded: [], pendingUploads: [] }); useApp.setState({ ...cleanData(), meId: p.id, users: [...cleanData().users, { id: p.id, name: 'eu', handle: 'eu', pinnedTables: [] } as never] }); };
    as(B); const bh = (await api<{ handle: string }>('/me')).handle; as(A);
    expect(await friendRequestRemote(bh)).toBe('ok');
    as(B); await pullRest(); useApp.getState().respondFriend(useApp.getState().friendships.find((f) => f.status === 'pending')!.id, true); await useApp.getState().flushOutbox();
    as(A); await pullRest();
    const dm = useApp.getState().openDm(B.id);
    const aid = `anexo-${stamp}`;
    const bytes = new Blob([new Uint8Array([71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 0, 0, 0, 59])], { type: 'image/gif' });   // um GIF 1x1
    await putBlob(aid, bytes, { name: 'pixel.gif', mime: 'image/gif' });
    useApp.getState().sendMessage(dm, 'olha', [{ id: aid, name: 'pixel.gif', mime: 'image/gif', size: bytes.size }]);
    await useApp.getState().flushOutbox();
    expect(useApp.getState().outbox).toHaveLength(0);
    expect(useSession.getState().uploaded).toContain(aid);
    expect((await downloadMedia(aid))?.size).toBe(bytes.size);
    as(B); mem.clear(); await pullRest();
    const msg = useApp.getState().messages.find((m) => m.text === 'olha');
    expect(msg?.attachments?.[0]?.id).toBe(aid);
    expect((await getBlob(aid))?.size).toBe(bytes.size);   // B baixa pelo servidor (não tinha o arquivo)
    expect((await mediaUrl(aid))?.includes('/media/' + aid)).toBe(true);
  }, 40000);

  it('mapa ao vivo e dados: o que um faz aparece para o outro nos dois sentidos', async () => {
    configureRemote(API!);
    const stamp = Date.now();
    // A é o app de verdade (WebSocket ligado); B é um cliente "cru" que fala direto com o servidor
    fresh(); await register({ name: 'Mestre', email: `live-a-${stamp}@td.test`, password, handle: `lva${stamp}` });
    await vi.waitFor(() => expect(useSession.getState().status).toBe('online'), { timeout: 8000 });
    const me = useApp.getState().meId;
    const tid = useApp.getState().createTable({ name: 'Mesa viva', description: '', systemId: null });
    await useApp.getState().flushOutbox();
    const t = useApp.getState().tables.find((x) => x.id === tid)!; const key = `${tid}/c-session`;
    const code = t.inviteCode;
    const raw = async (m: string, p: string, body?: unknown, tok?: string) => { const r = await fetch(API + p, { method: m, headers: { 'Content-Type': 'application/json', 'X-Client-Schema': '17', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) as any }; };
    const b = (await raw('POST', '/auth/register', { name: 'Jogador', email: `live-b-${stamp}@td.test`, password })).j;
    expect((await raw('POST', '/tables/join', { code }, b.accessToken)).s).toBe(200);
    const ws = new WebSocket(`${API!.replace(/^http/, 'ws')}/realtime?token=${b.accessToken}`); const got: any[] = []; ws.onmessage = (m) => got.push(JSON.parse(String(m.data)));
    await new Promise((r) => { ws.onopen = r; });
    ws.send(JSON.stringify({ type: 'subscribe', topics: [`map:${key}`, `table:${tid}`] })); await vi.waitFor(() => expect(got.some((e) => e.type === 'subscribed')).toBe(true));

    // A põe um token → B recebe a operação
    await vi.waitFor(() => expect(useApp.getState().tables.find((x) => x.id === tid)).toBeTruthy());
    await new Promise((r) => setTimeout(r, 1200));   // dá tempo de A assinar o mapa e ler o estado
    useMapStore.setState((m) => ({ maps: { ...m.maps, [key]: { ...(m.maps[key] ?? { tokens: [], walls: [], images: [], strokes: [], bg: { grid: 'dots', size: 24 } }), tokens: [{ id: 'tok-a', x: 10, y: 20, label: 'Goblin', size: 48 }] } } }));
    await vi.waitFor(() => expect(got.some((e) => e.type === 'map.patch' && e.ops.some((o: any) => o.op === 'token.add' && o.id === 'tok-a'))).toBe(true), { timeout: 5000 });

    // B move o token (é jogador: pode mexer em tokens) → o mapa de A muda
    ws.send(JSON.stringify({ type: 'map.patch', topic: `map:${key}`, ops: [{ op: 'token.move', id: 'tok-a', x: 77, y: 88 }] }));
    await vi.waitFor(() => { const tk = useMapStore.getState().maps[key]?.tokens.find((x) => x.id === 'tok-a'); expect(tk?.x).toBe(77); expect(tk?.y).toBe(88); }, { timeout: 5000 });

    // dados: A rola no servidor (todos veem o mesmo resultado) e B recebe
    useDiceStore.getState().setNotation('2d6+1');
    await rollShared(tid);
    const mine = useDiceStore.getState().last!;
    expect(mine.notation).toBe('2d6+1'); expect(mine.rolls).toHaveLength(2);
    await vi.waitFor(() => expect(got.some((e) => e.type === 'dice.rolled' && e.total === mine.total)).toBe(true), { timeout: 5000 });
    ws.close(); void me;
  }, 40000);

  it('música da chamada: o que o mestre toca chega a quem está na sala', async () => {
    configureRemote(API!);
    const stamp = Date.now();
    fresh(); await register({ name: 'Mestre', email: `mus-a-${stamp}@td.test`, password, handle: `mua${stamp}` });
    await vi.waitFor(() => expect(useSession.getState().status).toBe('online'), { timeout: 8000 });
    const tid = useApp.getState().createTable({ name: 'Mesa de música', description: '', systemId: null });
    await useApp.getState().flushOutbox();
    const tbl = useApp.getState().tables.find((x) => x.id === tid)!, key = `${tid}/c-voice`, tracks = tbl.tracks ?? [];
    expect(tracks.length).toBeGreaterThan(1);
    // um player de mentira com a mesma forma do player do app
    const listeners = new Set<() => void>(); let st: any = { tableId: null, queue: [], index: 0, playing: false, position: 0, play: async () => {}, toggle: () => {}, seek: () => {} };
    const fake = { getState: () => st, subscribe: (f: () => void) => { listeners.add(f); return () => listeners.delete(f); } };
    const set = (p: object) => { st = { ...st, ...p }; listeners.forEach((f) => f()); };
    const unbind = bindMusic(fake as never);
    // B (jogador) na sala, ouvindo
    const raw = async (m: string, p: string, body?: unknown, tok?: string) => { const r = await fetch(API + p, { method: m, headers: { 'Content-Type': 'application/json', 'X-Client-Schema': '17', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) as any }; };
    const b = (await raw('POST', '/auth/register', { name: 'Ouvinte', email: `mus-b-${stamp}@td.test`, password })).j;
    await raw('POST', '/tables/join', { code: tbl.inviteCode }, b.accessToken);
    const ws = new WebSocket(`${API!.replace(/^http/, 'ws')}/realtime?token=${b.accessToken}`); const got: any[] = []; ws.onmessage = (m) => got.push(JSON.parse(String(m.data)));
    await new Promise((r) => { ws.onopen = r; });
    ws.send(JSON.stringify({ type: 'subscribe', topics: [`voice:${key}`] })); await vi.waitFor(() => expect(got.some((e) => e.type === 'subscribed')).toBe(true));
    useVoiceStore.setState({ joinedKey: key });   // o mestre entra na chamada (assina a sala)
    await new Promise((r) => setTimeout(r, 800));
    set({ tableId: tid, queue: tracks.slice(0, 2), index: 1, playing: true, position: 12 });
    await vi.waitFor(() => expect(got.some((e) => e.type === 'music.state' && e.trackId === tracks[1].id && e.playing === true && e.by)).toBe(true), { timeout: 5000 });
    unbind(); useVoiceStore.setState({ joinedKey: null }); ws.close();
  }, 40000);
});
