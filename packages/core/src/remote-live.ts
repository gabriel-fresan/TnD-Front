import { api, onRemoteEvent, sendRemote, useSession } from './remote';
import { useApp } from './app-store';
import { normMap, useMapStore } from './map-store';
import { applyOps, diffMap, type MapOp } from './map-ops';
import { useDiceStore } from './dice-store';
import type { DiceRoll, ID, MapData } from './types';

/**
 * Tempo real do jogo: mapa dos canais de sessão (operações incrementais), dados rolados no servidor
 * e (em remote-music) a música da chamada. Cada mesa tem seu mapa por canal, na chave `<mesa>/<canal>`.
 */
const sent: Record<string, MapData> = {};       // o que o servidor tem (até onde sabemos), por mapa
const revs: Record<string, number> = {};
const timers: Record<string, ReturnType<typeof setTimeout>> = {};
let stopFns: (() => void)[] = [];
const tweens: Record<string, { raf: number; target: MapData }> = {};   // movimentos dos outros que estão sendo suavizados

/** Anda de onde o token está até onde o outro o pôs (~110 ms), em vez de pular. Só mexe na tela; o que vale (sent) já é o destino. */
function tween(key: string, from: MapData, to: MapData) {
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null;
  const prev = tweens[key]; if (prev && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(prev.raf);
  const set = (m: MapData) => useMapStore.setState((s) => ({ maps: { ...s.maps, [key]: m } }));
  if (!raf) { delete tweens[key]; set(to); return; }
  const start = Date.now(), DUR = 110, at = new Map(from.tokens.map((t) => [t.id, t]));
  const step = () => {
    const k = Math.min(1, (Date.now() - start) / DUR);
    if (k >= 1) { delete tweens[key]; set(to); return; }
    set({ ...to, tokens: to.tokens.map((t) => { const o = at.get(t.id); return o ? { ...t, x: o.x + (t.x - o.x) * k, y: o.y + (t.y - o.y) * k } : t; }) });
    tweens[key] = { raf: raf(step), target: to };
  };
  tweens[key] = { raf: raf(step), target: to };
}

/** Mapas dos canais de sessão das mesas de que participo (menos mesas que só existem aqui ainda). */
export function liveKeys(): string[] {
  const s = useApp.getState(), waiting = new Set(s.outbox.filter((o) => o.entity === 'table').map((o) => o.entityId));
  return s.tables.filter((t) => t.members.some((m) => m.userId === s.meId) && !waiting.has(t.id)).flatMap((t) => t.channels.filter((c) => c.kind === 'session').map((c) => `${t.id}/${c.id}`));
}
const url = (key: string) => { const [t, c] = key.split('/'); return `/tables/${encodeURIComponent(t)}/channels/${encodeURIComponent(c)}/map`; };
const blank = (m: MapData) => !m.tokens.length && !m.walls.length && !m.images.length && !m.strokes.length;

/** Lê o mapa do servidor. Se o servidor está vazio e aqui já há desenho (feito antes de a mesa existir lá), o daqui vai para o servidor. */
async function fetchMap(key: string) {
  try {
    const r = await api<{ data: MapData; rev: number }>(url(key)); const srv = normMap(r.data), local = normMap(useMapStore.getState().maps[key]);
    revs[key] = r.rev;
    if (blank(srv) && !blank(local) && !sent[key]) { await api(url(key), { method: 'PUT', body: local }); sent[key] = local; return; }
    const dirty = sent[key] && diffMap(sent[key], local)?.length !== 0;
    sent[key] = srv;
    if (!dirty) useMapStore.setState((m) => ({ maps: { ...m.maps, [key]: srv } }));
    else schedule(key);   // mudanças feitas sem conexão: seguem para o servidor como operações
  } catch { /* sem acesso, mesa ainda não existe no servidor ou sem rede */ }
}
export async function loadLiveMaps() { await Promise.all(liveKeys().map(fetchMap)); }

/** Limita o envio (não adia): durante um arraste, os outros veem o token andando a cada ~80 ms, e a última posição sempre vai. */
function schedule(key: string, ms = 80) { if (timers[key]) return; timers[key] = setTimeout(() => { delete timers[key]; void flushMap(key); }, ms); }
async function flushMap(key: string) {
  if (tweens[key]) { schedule(key); return; }   // a tela está no meio de uma animação: espera acabar
  const base = sent[key]; const cur = normMap(useMapStore.getState().maps[key]); if (!base) return;
  const ops = diffMap(base, cur); if (ops && !ops.length) return;
  if (ops && sendRemote({ type: 'map.patch', topic: `map:${key}`, ops })) { sent[key] = cur; return; }
  if (!ops) { try { const r = await api<{ rev: number }>(url(key), { method: 'PUT', body: cur }); sent[key] = cur; revs[key] = r.rev; } catch { /* tenta de novo na próxima mudança */ } return; }
  // sem conexão em tempo real: tenta de novo quando voltar (onLiveOpen)
}
/** Chamado quando o WebSocket (re)conecta: reler os mapas e enviar o que ficou pendente. */
export async function onLiveOpen() { await loadLiveMaps(); for (const k of liveKeys()) if (sent[k]) void flushMap(k); }

function onEvent(e: Record<string, unknown>) {
  const me = useApp.getState().meId;
  if (e.type === 'map.patch' && typeof e.key === 'string') {
    const key = e.key, rev = Number(e.rev);
    if (e.by === me) { if (!Number.isNaN(rev)) revs[key] = rev; return; }
    if (revs[key] !== undefined && rev !== revs[key] + 1) { void fetchMap(key); return; }   // perdeu uma mudança: relê
    revs[key] = rev;
    const ops = e.ops as MapOp[], shown = normMap(useMapStore.getState().maps[key]), cur = tweens[key]?.target ?? shown;   // durante a animação o destino é o que vale
    const dirty = sent[key] && diffMap(sent[key], cur)?.length !== 0;
    sent[key] = applyOps(sent[key] ?? cur, ops);
    if (!dirty && ops.length > 0 && ops.every((o) => o.op === 'token.move')) tween(key, shown, sent[key]);
    else { if (tweens[key] && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(tweens[key].raf); delete tweens[key]; useMapStore.setState((m) => ({ maps: { ...m.maps, [key]: dirty ? applyOps(cur, ops) : sent[key] } })); }
  } else if (e.type === 'map.replaced' && typeof e.key === 'string' && e.by !== me) void fetchMap(e.key);
  else if (e.type === 'error' && typeof e.topic === 'string' && e.topic.startsWith('map:') && (e.code === 'forbidden' || e.code === 'invalid_patch')) void fetchMap(e.topic.slice(4));   // uma alteração minha foi recusada: volta ao que o servidor tem
  else if (e.type === 'dice.rolled') {
    const r = e as unknown as DiceRoll & { userId?: ID; tableId?: ID };
    if (r.userId === me) return;   // a minha eu já mostrei
    setTimeout(() => useDiceStore.setState((s) => ({ history: [{ id: r.id, notation: r.notation, rolls: r.rolls, ...(r.terms ? { terms: r.terms } : {}), modifier: r.modifier, total: r.total, at: r.at, by: r.userId }, ...s.history.filter((x) => x.id !== r.id)].slice(0, 20) })), DICE_REVEAL_MS);   // a bandeja de quem rolou leva ~3 s: os outros só veem o resultado depois
  }
}

/** Quanto esperar para mostrar aos outros o resultado de quem rolou (duração da animação dos dados). */
export const DICE_REVEAL_MS = 3400;

export function startLive() {
  stopLive();
  stopFns.push(onRemoteEvent(onEvent));
  let prev = useMapStore.getState().maps;
  stopFns.push(useMapStore.subscribe((s) => { if (s.maps === prev) return; prev = s.maps; for (const k of liveKeys()) if (sent[k] && s.maps[k] !== undefined) schedule(k); }));
  let tables = useApp.getState().tables, outbox = useApp.getState().outbox;
  stopFns.push(useApp.subscribe((s) => { if (s.tables !== tables || s.outbox !== outbox) { tables = s.tables; outbox = s.outbox; for (const k of liveKeys()) if (!sent[k]) void fetchMap(k); } }));   // mesa nova (ou que acabou de ir para o servidor): lê o mapa dela
}
export function stopLive() { stopFns.forEach((f) => f()); stopFns = []; for (const t of Object.values(timers)) clearTimeout(t); for (const k of Object.keys(sent)) delete sent[k]; for (const k of Object.keys(revs)) delete revs[k]; }

/** Rola no servidor (todos da mesa veem o mesmo resultado). Sem conta ou mesa, rola aqui. */
export async function rollShared(tableId: ID | null | undefined, hidden = false): Promise<void> {
  const d = useDiceStore.getState();
  if (!tableId || !useSession.getState().refreshToken) { d.rollNow(); return; }
  try {
    const r = await api<DiceRoll>(`/tables/${encodeURIComponent(tableId)}/rolls`, { body: { notation: d.notation, ...(hidden ? { hidden: true } : {}) } });
    useDiceStore.setState((s) => ({ last: r, history: [r, ...s.history.filter((x) => x.id !== r.id)].slice(0, 20) }));
  } catch { d.rollNow(); }   // sem conexão (ou mesa que ainda não está no servidor): rola aqui
}
