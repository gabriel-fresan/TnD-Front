import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storageProxy } from './storage';
import { setSyncAdapter, type SyncAdapter } from './sync';
import { useApp, purgeTable } from './app-store';
import { useMapStore } from './map-store';
import { useVoiceStore } from './voice';
import type { CalEvent, Character, ID, Message, Note, OutboxItem, SavedMap, SavedSheet, User, WikiPage } from './types';
import { chatConvId } from './channels';

/**
 * Ligação com o backend (docs/CLIENTE-BACKEND.md): login com tokens, envio da fila (push), recebimento (pull)
 * e tempo real (WebSocket). Sem `configureRemote`, nada disto roda e o app continua 100% local.
 */

/** Versão do esquema local (a mesma do persist do app); o servidor recusa escritas de clientes antigos (426). */
export const CLIENT_SCHEMA = 17;

/* ---------- configuração ---------- */
let cfg: { baseUrl: string; wsUrl: string } | null = null;
let fetchImpl: typeof fetch = (...a) => fetch(...a);
/** Liga o app a um servidor. `wsUrl` é deduzido da base (http→ws) se omitido. */
export function configureRemote(baseUrl: string | null | undefined, opts: { wsUrl?: string; fetch?: typeof fetch } = {}) {
  if (!baseUrl) { cfg = null; return; }
  const base = baseUrl.replace(/\/+$/, '');
  cfg = { baseUrl: base, wsUrl: opts.wsUrl ?? `${base.replace(/^http/, 'ws')}/realtime` };
  if (opts.fetch) fetchImpl = opts.fetch;
}
export const remoteEnabled = () => cfg !== null;
export const apiBase = () => cfg?.baseUrl ?? '';

/* ---------- sessão (tokens e estado da sincronização) ---------- */
type Key = `${string}:${string}`;
interface Session {
  accessToken: string | null; refreshToken: string | null; userId: ID | null; email: string | null;
  /** arquivos já enviados ao servidor (não reenviar) e os que ainda faltam enviar */ uploaded: ID[]; pendingUploads: { id: ID; name: string; mime: string; tableId?: ID }[];
  /** perfil local (sem conta) que existia antes do login: seus dados podem ser importados */ legacyUserId: ID | null;
  /** serverTime do último pull completo */ since: number;
  /** maior eventId recebido pelo WebSocket */ lastEventId: number;
  /** versão do servidor por entidade (baseVersion do próximo push) */ versions: Record<Key, number>;
  /** última cópia confirmada pelo servidor (para desfazer uma mudança recusada) */ shadow: Record<Key, unknown>;
  status: 'offline' | 'connecting' | 'online';
  set: (p: Partial<Session>) => void;
}
const blank = { accessToken: null, refreshToken: null, userId: null, email: null, legacyUserId: null as ID | null, uploaded: [] as ID[], pendingUploads: [] as { id: ID; name: string; mime: string; tableId?: ID }[], since: 0, lastEventId: 0, versions: {}, shadow: {} };
export const useSession = create<Session>()(persist((set) => ({ ...blank, status: 'offline', set: (p) => set(p) }), {
  name: 'td-session', storage: createJSONStorage(() => storageProxy), skipHydration: true,
  partialize: ({ status: _s, set: _f, ...rest }) => rest,
}));
export const signedInRemote = () => !!useSession.getState().refreshToken;

/* ---------- HTTP ---------- */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  const rt = useSession.getState().refreshToken; if (!rt || !cfg) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetchImpl(`${cfg!.baseUrl}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) });
      if (!r.ok) { if (r.status === 401 || r.status === 400) useSession.getState().set({ accessToken: null, refreshToken: null }); return false; }
      const j = await r.json() as { accessToken: string; refreshToken: string };
      useSession.getState().set({ accessToken: j.accessToken, refreshToken: j.refreshToken });   // rotativo: o antigo morre
      return true;
    } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}
/** Chamada à API com o token; renova uma vez se o acesso expirou. Erros viram ApiError com o `code` do servidor. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  if (!cfg) throw new ApiError(0, 'no_server', 'Nenhum servidor configurado.');
  const go = () => {
    const h: Record<string, string> = { 'X-Client-Schema': String(CLIENT_SCHEMA) };
    if (init.body !== undefined) h['Content-Type'] = 'application/json';
    const tok = useSession.getState().accessToken; if (init.auth !== false && tok) h.Authorization = `Bearer ${tok}`;
    return fetchImpl(`${cfg!.baseUrl}${path}`, { method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'), headers: h, body: init.body !== undefined ? JSON.stringify(init.body) : undefined });
  };
  let r: Response;
  try { r = await go(); } catch { throw new ApiError(0, 'network', 'Sem conexão com o servidor.'); }
  if (r.status === 401 && init.auth !== false && (await refresh())) r = await go();
  if (r.status === 204) return undefined as T;
  const j = await r.json().catch(() => ({})) as { error?: { code: string; message: string; details?: unknown } };
  if (!r.ok) throw new ApiError(r.status, j.error?.code ?? 'http_' + r.status, j.error?.message ?? `Erro ${r.status}`, j.error?.details);
  return j as T;
}

/** Chamada sem JSON (envio e download de arquivos): mesmo token e renovação. */
export async function apiRaw(path: string, init: RequestInit = {}): Promise<Response> {
  if (!cfg) throw new ApiError(0, 'no_server', 'Nenhum servidor configurado.');
  const go = () => { const h = new Headers(init.headers); h.set('X-Client-Schema', String(CLIENT_SCHEMA)); const tok = useSession.getState().accessToken; if (tok) h.set('Authorization', `Bearer ${tok}`); return fetchImpl(`${cfg!.baseUrl}${path}`, { ...init, headers: h }); };
  let res: Response; try { res = await go(); } catch { throw new ApiError(0, 'network', 'Sem conexão com o servidor.'); }
  if (res.status === 401 && (await refresh())) res = await go();
  return res;
}
export const remoteBase = () => cfg?.baseUrl ?? null;

/* ---------- conta ---------- */
type AuthResponse = { user: User; accessToken: string; refreshToken: string };
function enter(a: AuthResponse) {
  const prev = useApp.getState().meId, prevS = useSession.getState();
  const legacy = prevS.legacyUserId ?? (prev && prev !== a.user.id && !prevS.userId ? prev : null);   // perfil local que estava em uso antes da conta
  useSession.getState().set({ ...blank, legacyUserId: legacy, accessToken: a.accessToken, refreshToken: a.refreshToken, userId: a.user.id, email: a.user.email ?? null });
  const u = { ...a.user, pinnedTables: a.user.pinnedTables ?? [] };
  useApp.setState((s) => ({ users: [...s.users.filter((x) => x.id !== u.id), u], meId: u.id }));
  void startRemote();
}
export async function register(i: { name: string; email: string; password: string; handle?: string }) { enter(await api<AuthResponse>('/auth/register', { body: i, auth: false })); }
export async function login(i: { email: string; password: string }) { enter(await api<AuthResponse>('/auth/login', { body: i, auth: false })); }
/** Sai da conta: invalida o refresh no servidor e apaga os dados da conta deste aparelho. */
export async function logout(clean: () => void) {
  const rt = useSession.getState().refreshToken;
  stopRemote();
  if (rt) await api('/auth/logout', { body: { refreshToken: rt }, auth: false }).catch(() => undefined);
  useSession.getState().set({ ...blank });
  clean();
}
/** Mensagem legível para os erros de conta. */
export function authErrorText(e: unknown) {
  const c = e instanceof ApiError ? e.code : '';
  return ({ email_taken: 'Esse e-mail já tem conta.', handle_taken: 'Esse identificador já está em uso.', weak_password: 'A senha precisa de pelo menos 8 caracteres.', invalid_credentials: 'E-mail ou senha incorretos.', rate_limited: 'Muitas tentativas. Espere alguns minutos.', network: 'Sem conexão com o servidor.', validation: (e as ApiError)?.message || 'Confira os campos.' } as Record<string, string>)[c] ?? (e instanceof Error ? e.message : 'Algo deu errado.');
}

/* ---------- entidades sincronizadas por push/pull ---------- */
type Coll = 'notes' | 'characters' | 'events' | 'pages' | 'savedSheets' | 'savedMaps' | 'messages';
const COLL: Record<string, Coll> = { note: 'notes', character: 'characters', event: 'events', page: 'pages', sheet: 'savedSheets', map: 'savedMaps', message: 'messages' };
/** Mudam só por REST no servidor: ficam na fila local até existir a chamada própria. */
export const REST_ONLY = ['table', 'system', 'user', 'credential', 'conversation', 'friendship'];   // enviadas por remote-rest.ts
const key = (entity: string, id: ID): Key => `${entity}:${id}`;
type Row = Note | Character | CalEvent | WikiPage | SavedSheet | SavedMap | Message;

function snapshot(entity: string, id: ID): Row | undefined {
  const c = COLL[entity]; if (!c) return undefined;
  const row = (useApp.getState()[c] as Row[]).find((x) => x.id === id);
  if (row && entity === 'map') { const data = useMapStore.getState().maps[`lib/${id}`]; return data ? { ...(row as SavedMap), data } as SavedMap : row; }
  return row;
}
/** Aplica uma mudança vinda do servidor direto no estado, sem gerar item na fila. */
export function applyRemote(entity: string, id: ID, op: 'upsert' | 'delete', data?: unknown, version?: number) {
  if (entity === 'table' && op === 'delete') { useApp.setState((st) => purgeTable(st, id)); return; }   // o servidor não manda um a um: some tudo da mesa
  const c = COLL[entity]; if (!c) return;
  const k = key(entity, id), s = useSession.getState();
  if (op === 'delete') {
    useApp.setState((st) => ({ [c]: (st[c] as Row[]).filter((x) => x.id !== id) } as never));
    const { [k]: _v, ...versions } = s.versions, { [k]: _sh, ...shadow } = s.shadow; s.set({ versions, shadow });
    return;
  }
  if (!data) return;
  let row = data as Row & { data?: unknown };
  if (entity === 'map' && row.data) { const { data: content, ...meta } = row; useMapStore.setState((m) => ({ maps: { ...m.maps, [`lib/${id}`]: content as never } })); row = meta as never; }
  if (entity === 'message') row = { ...(row as Message), synced: true };
  useApp.setState((st) => { const l = st[c] as Row[]; const i = l.findIndex((x) => x.id === id); return { [c]: i < 0 ? [...l, row] : l.map((x, j) => (j === i ? row : x)) } as never; });
  s.set({ versions: version !== undefined ? { ...s.versions, [k]: version } : s.versions, shadow: { ...s.shadow, [k]: row } });
}

/* ---------- push ---------- */
type PushResult = { opId: string; status: 'applied' | 'rejected' | 'conflict'; version?: number; code?: string; message?: string; server?: unknown };
const TRANSIENT = ['server_error', 'rate_limited'];
/** Envia a fila: junta várias mudanças da mesma entidade numa operação (o último estado) e trata cada resultado. */
export async function pushNow(items: OutboxItem[]): Promise<{ done: OutboxItem[] }> {
  const { pushRest } = await import('./remote-rest');
  const restDone = new Set(await pushRest(items));
  const groups = new Map<Key, OutboxItem[]>();
  for (const it of items) { if (!COLL[it.entity]) continue; const k = key(it.entity, it.entityId); groups.set(k, [...(groups.get(k) ?? []), it]); }
  const done: OutboxItem[] = []; const ops = [];
  for (const [k, list] of groups) {
    const last = list[list.length - 1]; let row = snapshot(last.entity, last.entityId);
    if (last.entity === 'message' && row) { const m = row as Message; if (m.attachments?.length) { const { prepareAttachments } = await import('./remote-media'); const ok = await prepareAttachments(m.attachments); if (!ok) continue; row = { ...m, attachments: m.attachments.map(({ uri: _u, ...a }) => a) } as Message; } }   // anexos sobem antes; o caminho local não vai
    const op = last.op === 'delete' || !row ? 'delete' : 'upsert';
    const base = useSession.getState().versions[k];
    ops.push({ k, list, op: { opId: last.id, entity: last.entity, entityId: last.entityId, op, at: last.at, ...(base !== undefined ? { baseVersion: base } : {}), ...(op === 'upsert' ? { data: row } : {}) } });
  }
  for (let i = 0; i < ops.length; i += 100) {
    const chunk = ops.slice(i, i + 100);
    const res = await api<{ results: PushResult[] }>('/sync/push', { body: { ops: chunk.map((o) => o.op) } });
    res.results.forEach((r, j) => {
      const { k, list, op } = chunk[j]; const s = useSession.getState();
      if (r.status === 'applied') {
        s.set({ versions: { ...s.versions, [k]: r.version ?? 0 }, shadow: op.op === 'upsert' ? { ...s.shadow, [k]: op.data } : s.shadow });
        if (op.entity === 'message') useApp.setState((st) => ({ messages: st.messages.map((m) => (m.id === op.entityId ? { ...m, synced: true } : m)) }));
        done.push(...list);
      } else if (r.status === 'conflict') {
        if (!r.server) applyRemote(op.entity, op.entityId, 'delete');      // apagada em outro aparelho
        else if (op.entity === 'character' && op.op === 'upsert') {      // ficha: junta os valores (os meus por cima) e reenvia
          const srv = r.server as Character, mine = op.data as Character;
          applyRemote('character', op.entityId, 'upsert', { ...srv, values: { ...srv.values, ...mine.values }, texts: { ...(srv.texts ?? {}), ...(mine.texts ?? {}) } }, r.version);
          return;   // fica na fila: o próximo envio leva baseVersion novo
        } else applyRemote(op.entity, op.entityId, 'upsert', r.server, r.version);   // demais: vale a do servidor
        done.push(...list);
      } else if (TRANSIENT.includes(r.code ?? '')) {
        /* fica na fila e tenta de novo depois */
      } else {   // recusada: desfaz a mudança local
        const prev = s.shadow[k];
        if (prev) applyRemote(op.entity, op.entityId, 'upsert', prev, s.versions[k]);
        else if (op.op === 'upsert') applyRemote(op.entity, op.entityId, 'delete');
        notifyRejection({ entity: op.entity, entityId: op.entityId, code: r.code ?? 'rejected', message: r.message ?? '' });
        done.push(...list);
      }
    });
  }
  return { done: [...done, ...items.filter((i) => restDone.has(i.id))] };
}
/** Mudanças recusadas pelo servidor. */
export interface Rejection { entity: string; entityId: ID; code: string; message: string }
export const rejections: Rejection[] = [];
const rejListeners = new Set<(r: Rejection) => void>();
/** Avisa a interface de que o servidor não aceitou uma mudança (para mostrar o motivo em vez de a mudança sumir calada). */
export const onRejected = (fn: (r: Rejection) => void) => { rejListeners.add(fn); return () => { rejListeners.delete(fn); }; };
export function notifyRejection(x: Rejection) { rejections.push(x); rejListeners.forEach((f) => f(x)); }
const WHAT: Record<string, string> = { table: 'a mesa', system: 'o sistema', character: 'o personagem', note: 'a nota', event: 'o evento', page: 'a página da wiki', sheet: 'a ficha', map: 'o mapa', message: 'a mensagem', user: 'o perfil', conversation: 'a conversa', friendship: 'a amizade' };
/** Texto para o usuário: o que não foi salvo e por quê. */
export function describeRejection(x: Rejection): string {
  const what = WHAT[x.entity] ?? 'a alteração';
  if (x.code === 'forbidden') return `Você não tem permissão para alterar ${what}. A mudança foi desfeita.`;
  if (x.code === 'too_large' || x.code === 'payload_too_large') return `${what[0].toUpperCase()}${what.slice(1)} é grande demais para o servidor. A mudança foi desfeita.`;
  if (x.code === 'validation') return `O servidor não aceitou ${what}${x.message ? ` (${x.message})` : ''}. A mudança foi desfeita.`;
  if (x.code === 'system_unavailable') return x.message;
  if (x.code === 'upgrade_required') return 'Seu app está desatualizado. Atualize a página para continuar sincronizando.';
  return `Não foi possível salvar ${what} no servidor${x.message ? `: ${x.message}` : ''}. A mudança foi desfeita.`;
}

/* ---------- pull ---------- */
type PullResponse = { changes: { entity: string; entityId: ID; op: 'upsert' | 'delete'; version: number; data?: unknown }[]; serverTime: number; hasMore: boolean; cursor?: string };
export async function pullNow() {
  let cursor: string | undefined; let since = useSession.getState().since;
  for (let guard = 0; guard < 50; guard++) {
    const q = `/sync/pull?since=${since}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const r = await api<PullResponse>(q);
    for (const c of r.changes) applyRemote(c.entity, c.entityId, c.op, c.data, c.version);
    if (!r.hasMore) { useSession.getState().set({ since: r.serverTime }); return; }
    cursor = r.cursor; since = useSession.getState().since;
  }
}

/* ---------- tempo real ---------- */
type Listener = (e: Record<string, unknown>) => void;
const listeners = new Set<Listener>();
/** Eventos do WebSocket (event.reminder, dice.rolled, presence…) para a interface. */
export const onRemoteEvent = (f: Listener) => { listeners.add(f); return () => { listeners.delete(f); }; };
let poll: ReturnType<typeof setInterval> | null = null, epoch = 0, lastTopics = '', unsubVoice: (() => void) | null = null;
let ws: WebSocket | null = null, retry = 0, timer: ReturnType<typeof setTimeout> | null = null, stopped = true, unsubApp: (() => void) | null = null, flushTimer: ReturnType<typeof setTimeout> | null = null;
/** Manda uma mensagem pelo WebSocket. Falso = sem conexão em tempo real. */
export function sendRemote(msg: Record<string, unknown>): boolean { if (ws?.readyState !== 1) return false; ws.send(JSON.stringify(msg)); return true; }
/** Mudanças de mesa que só existem por REST (faixas, playlists, biblioteca, membros…): relê as mesas, no máximo a cada 1,5 s. */
let pullTimer: ReturnType<typeof setTimeout> | null = null;
export function refreshTables() {
  if (pullTimer) return;
  pullTimer = setTimeout(() => { pullTimer = null; void import('./remote-rest').then((m) => m.pullRest()).catch(() => undefined); }, 1500);
}
const topics = () => {
  const s = useApp.getState(), me = s.meId, waiting = new Set(s.outbox.filter((o) => o.entity === 'table').map((o) => o.entityId));
  const maps = s.tables.filter((t) => t.members.some((m) => m.userId === me) && !waiting.has(t.id)).flatMap((t) => t.channels.filter((c) => c.kind === 'session').map((c) => `map:${t.id}/${c.id}`));
  const vk = useVoiceStore.getState().joinedKey, call = vk && !vk.startsWith('conv/') ? [`voice:${vk}`] : [];   // na chamada de uma mesa: também a sala (música sincronizada)
  const mine = s.tables.filter((t) => t.members.some((m) => m.userId === me));
  const chats = mine.flatMap((t) => [`conv:table:${t.id}`, ...t.channels.filter((c) => c.kind === 'chat').map((c) => `conv:${chatConvId(t.id, c)}`)]);   // chat da mesa e de cada canal de chat
  const rooms = [...mine.flatMap((t) => t.channels.filter((c) => c.kind === 'voice').map((c) => `voice:${t.id}/${c.id}`)), ...s.conversations.filter((c) => c.kind !== 'table' && c.memberIds.includes(me)).map((c) => `dm:${c.id}`)];   // salas de voz: para ver quem está nelas sem entrar
  return [...new Set([...maps, ...call, ...rooms, ...mine.map((t) => `table:${t.id}`), ...chats, ...s.conversations.filter((c) => c.kind !== 'table' && c.memberIds.includes(me)).map((c) => `conv:${c.id}`)])];
};
function connect() {
  if (stopped || !cfg || typeof WebSocket === 'undefined') return;
  const tok = useSession.getState().accessToken; if (!tok) { void refresh().then((ok) => ok && connect()); return; }
  useSession.getState().set({ status: 'connecting' });
  const sock = new WebSocket(`${cfg.wsUrl}?token=${encodeURIComponent(tok)}`); ws = sock;
  sock.onopen = () => {
    retry = 0; useSession.getState().set({ status: 'online' });
    const last = useSession.getState().lastEventId; if (last) sock.send(JSON.stringify({ type: 'resume', lastEventId: last }));
    const t = topics(); lastTopics = t.join('|'); if (t.length) sock.send(JSON.stringify({ type: 'subscribe', topics: t }));
    void flush();
    void import('./remote-live').then((m) => m.onLiveOpen()).catch(() => undefined);
  };
  sock.onmessage = (m) => {
    let e: Record<string, unknown>; try { e = JSON.parse(String(m.data)); } catch { return; }
    if (e.type === 'entity.changed') {
      applyRemote(String(e.entity), String(e.entityId), e.op as 'upsert' | 'delete', e.data, e.version as number);
      if (typeof e.eventId === 'number' && e.eventId > useSession.getState().lastEventId) useSession.getState().set({ lastEventId: e.eventId });
    } else if (e.type === 'message.new') { const m = ((e as { message?: Message }).message ?? e) as Message; if (m?.id) applyRemote('message', String(m.id), 'upsert', m); }
    else if (e.type === 'resync') void pullNow().catch(() => undefined);
    else if (e.type === 'table.changed' || (e.type === 'entity.changed' && e.entity === 'table' && e.op !== 'delete')) refreshTables();
    if (e.type === 'error' && e.code === 'access_revoked') void import('./remote-rest').then((m) => m.pullRest()).catch(() => undefined);
    listeners.forEach((f) => f(e));
  };
  sock.onclose = () => {
    if (ws === sock) ws = null;
    useSession.getState().set({ status: 'offline' });
    if (stopped) return;
    const wait = Math.min(30000, 1000 * 2 ** retry++) + Math.random() * 500;   // backoff
    timer = setTimeout(() => { void refresh().finally(connect); }, wait);
  };
}
async function flush() {
  void import('./remote-media').then((m) => m.flushUploads()).catch(() => undefined);
  const items = useApp.getState().outbox;
  if (!items.length || !signedInRemote()) return;
  try { await useApp.getState().flushOutbox(); } catch { /* sem rede: tenta no próximo */ }
}
/** Liga a sincronização: adapter de push, pull inicial, WebSocket e envio automático da fila. */
export async function startRemote() {
  if (!cfg || !signedInRemote()) return;
  stopped = false;
  setSyncAdapter(httpSync);
  unsubApp?.(); unsubApp = useApp.subscribe((s, o) => {
    if (s.outbox !== o.outbox && s.outbox.length > o.outbox.length) { if (flushTimer) clearTimeout(flushTimer); flushTimer = setTimeout(() => void flush(), 800); }
    if (ws?.readyState === 1 && (s.tables !== o.tables || s.conversations !== o.conversations || s.outbox !== o.outbox)) { const t = topics(), k = t.join('|'); if (k !== lastTopics) { lastTopics = k; ws.send(JSON.stringify({ type: 'subscribe', topics: t })); } }   // assina o que mudou (mesa nova, mesa que acabou de ir para o servidor)
  });
  unsubVoice?.(); unsubVoice = useVoiceStore.subscribe((s, o) => { if (s.joinedKey !== o.joinedKey && ws?.readyState === 1) { const t = topics(), k = t.join('|'); if (k !== lastTopics) { lastTopics = k; ws.send(JSON.stringify({ type: 'subscribe', topics: t })); } } });   // entrou/saiu da chamada: assina/solta a sala
  const mine = ++epoch;
  try { const { pullRest } = await import('./remote-rest'); await pullRest(); if (mine !== epoch) return; await pullNow(); } catch { /* offline: segue local */ }
  if (mine !== epoch || stopped) return;   // parou (ou trocou de conta) enquanto consultava
  void import('./remote-live').then((m) => m.startLive());
  void import('./remote-presence').then((m) => { stopPresence?.(); stopPresence = m.startPresence(); });
  void import('./remote-cursors').then((m) => { stopCursors?.(); stopCursors = m.startCursors(); });
  connect();
  if (poll) clearInterval(poll);
  poll = setInterval(() => { if (useSession.getState().status === 'online') void import('./remote-rest').then((m) => m.pullRest()).catch(() => undefined); }, 45000);   // mesas, convites e amizades mudam só por REST: relê de vez em quando
}
let stopPresence: (() => void) | null = null, stopCursors: (() => void) | null = null;
export function stopRemote() {
  stopPresence?.(); stopPresence = null; stopCursors?.(); stopCursors = null;
  stopped = true; epoch++; unsubVoice?.(); unsubVoice = null; void import('./remote-live').then((m) => m.stopLive()); if (poll) clearInterval(poll); poll = null; unsubApp?.(); unsubApp = null; if (timer) clearTimeout(timer); if (flushTimer) clearTimeout(flushTimer);
  ws?.close(); ws = null; setSyncAdapter(null); useSession.getState().set({ status: 'offline' });
}
/** Ao abrir o app: lê a sessão salva e, se houver conta, volta a sincronizar. */
export async function resumeRemote() {
  await useSession.persist.rehydrate();
  const s = useSession.getState();
  if (s.userId && useApp.getState().users.some((u) => u.id === s.userId)) useApp.setState({ meId: s.userId });
  await startRemote();
}

/** Adapter usado pelo flushOutbox: o que não é sincronizável por push continua na fila. */
export const httpSync: SyncAdapter & { pushWithResult: typeof pushNow } = {
  upload: async (id, data, meta) => { const m = await import('./remote-media'); await m.uploadMedia(id, data, meta); },
  download: async (id) => (await import('./remote-media')).downloadMedia(id),
  push: (items) => pushNow(items),
  pushWithResult: pushNow,
};

/* ---------- importar o que foi criado sem conta ---------- */
export interface Leftovers { owner: ID; counts: Record<string, number> }
const owned = (owner: ID) => {
  const s = useApp.getState(), maps = useMapStore.getState().maps;
  const tables = s.tables.filter((t) => t.gmId === owner), tids = new Set(tables.map((t) => t.id)), sys = s.systems.filter((x) => x.authorId === owner);
  return {
    tables, systems: sys, savedSheets: s.savedSheets.filter((x) => x.ownerId === owner && x.id.startsWith('sh-') === false), savedMaps: s.savedMaps.filter((x) => x.ownerId === owner && !x.id.startsWith('lib-')),
    characters: s.characters.filter((c) => c.ownerId === owner), notes: s.notes.filter((n) => n.ownerId === owner),
    pages: s.pages.filter((p) => p.authorId === owner && ((p.scope.kind === 'table' && tids.has(p.scope.id)) || (p.scope.kind === 'system' && sys.some((x) => x.id === p.scope.id)))),
    events: s.events.filter((e) => tids.has(e.tableId)),
    maps: Object.fromEntries(Object.entries(maps).filter(([k]) => (k.startsWith('lib/') ? s.savedMaps.some((m) => m.ownerId === owner && `lib/${m.id}` === k) : tids.has(k.split('/')[0])))),
  };
};
/** O que o perfil local (criado antes do login) tem e ainda não foi para a conta. */
export function localLeftovers(): Leftovers | null {
  const owner = useSession.getState().legacyUserId; if (!owner || !signedInRemote()) return null;
  const o = owned(owner); const counts = { mesas: o.tables.length, sistemas: o.systems.length, fichas: o.savedSheets.length, mapas: o.savedMaps.length, personagens: o.characters.length, notas: o.notes.length };
  return Object.values(counts).some((n) => n > 0) ? { owner, counts } : null;
}
/** Envia os dados do perfil local para a conta (POST /import/local) e troca as cópias locais pelas do servidor. */
export async function importLocal(): Promise<{ counts: Record<string, number>; errors: { entity: string; id: string; message: string }[] }> {
  const owner = useSession.getState().legacyUserId; if (!owner) return { counts: {}, errors: [] };
  const o = owned(owner);
  const { maps, ...state } = o;
  const res = await api<{ idMap: Record<string, string>; counts: Record<string, number>; errors?: { entity: string; id: string; message: string }[] }>('/import/local', { body: { version: CLIENT_SCHEMA, state: { meId: owner, ...state, maps }, mapStore: { state: { maps } } } });
  const bad = new Set((res.errors ?? []).map((e) => e.id));
  // sai do aparelho o que o servidor aceitou (volta, já com os ids dele, no próximo pull)
  const gone = (id: ID) => !bad.has(id);
  useApp.setState((s) => ({
    tables: s.tables.filter((t) => !(t.gmId === owner && gone(t.id))), conversations: s.conversations.filter((c) => !(c.kind === 'table' && o.tables.some((t) => `table:${t.id}` === c.id && gone(t.id)))),
    systems: s.systems.filter((x) => !(x.authorId === owner && gone(x.id))), savedSheets: s.savedSheets.filter((x) => !(o.savedSheets.some((y) => y.id === x.id) && gone(x.id))), savedMaps: s.savedMaps.filter((x) => !(o.savedMaps.some((y) => y.id === x.id) && gone(x.id))),
    characters: s.characters.filter((c) => !(c.ownerId === owner && gone(c.id))), notes: s.notes.filter((n) => !(n.ownerId === owner && gone(n.id))),
    pages: s.pages.filter((p) => !(o.pages.some((y) => y.id === p.id) && gone(p.id))), events: s.events.filter((e) => !(o.events.some((y) => y.id === e.id) && gone(e.id))),
    outbox: s.outbox.filter((it) => !(gone(it.entityId) && [o.tables, o.systems, o.savedSheets, o.savedMaps, o.characters, o.notes, o.pages, o.events].some((l) => l.some((x) => x.id === it.entityId)))),
  }));
  useMapStore.setState((m) => ({ maps: Object.fromEntries(Object.entries(m.maps).filter(([k]) => !(k in maps))) }));
  useSession.getState().set({ legacyUserId: (res.errors?.length ?? 0) > 0 ? owner : null, since: 0 });
  const { pullRest } = await import('./remote-rest'); await pullRest().catch(() => undefined); await pullNow().catch(() => undefined);
  return { counts: res.counts, errors: res.errors ?? [] };
}
