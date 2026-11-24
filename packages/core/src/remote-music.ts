import { onRemoteEvent, refreshTables, sendRemote } from './remote';
import { useApp } from './app-store';
import { can } from './permissions';
import { useVoiceStore } from './voice';
import type { ID, Track } from './types';

/**
 * Música da chamada sincronizada: quem tem `music.control` manda o estado (faixa, fila, tocando, posição) e todos na sala
 * tocam a mesma coisa. O áudio é tocado em cada aparelho; só o comando viaja. Funciona com o player de qualquer app
 * (web e celular têm o mesmo formato de store).
 */
export interface MusicStore {
  getState(): { tableId: ID | null; queue: Track[]; index: number; playing: boolean; position: number; play(tableId: ID, tracks: Track[], index?: number, source?: ID | null): Promise<void>; toggle(): void; seek(s: number): void };
  subscribe(fn: () => void): () => void;
}
interface MusicState { type: string; tableId?: ID; trackId?: ID; queue?: ID[]; playing?: boolean; position?: number; by?: ID; at?: number }

/** A sala de música é a da chamada em que estou (só chamadas de mesa). */
const callKey = () => { const k = useVoiceStore.getState().joinedKey; return k && !k.startsWith('conv/') ? k : null; };
export const musicTopic = (key: string) => `voice:${key}`;

/** Aplica um `music.state` vindo de outra pessoa no player local. Devolve falso se nada a fazer. */
export async function applyMusicState(store: MusicStore, e: MusicState, now = Date.now(), retry = false): Promise<boolean> {
  const me = useApp.getState().meId; if (e.by === me || !e.tableId) return false;
  const table = useApp.getState().tables.find((t) => t.id === e.tableId); if (!table) return false;
  if ((e.queue ?? (e.trackId ? [e.trackId] : [])).some((id) => !(table.tracks ?? []).some((t) => t.id === id))) {   // faixa nova que este aparelho ainda não conhece: relê a mesa e tenta de novo
    if (!retry) { refreshTables(); setTimeout(() => { void applyMusicState(store, { ...e, at: Date.now(), position: (e.position ?? 0) + (e.playing && e.at ? (Date.now() - e.at) / 1000 : 0) }, Date.now(), true).catch(() => undefined); }, 3000); }
    return false;
  }
  const lib = table.tracks ?? [], want = (e.queue?.length ? e.queue : e.trackId ? [e.trackId] : []).map((id) => lib.find((t) => t.id === id)).filter((t): t is Track => !!t);
  const st = store.getState();
  if (!want.length) { if (st.playing) st.toggle(); return true; }
  const idx = Math.max(0, want.findIndex((t) => t.id === e.trackId));
  const pos = Math.max(0, (e.position ?? 0) + (e.playing && e.at ? (now - e.at) / 1000 : 0));   // compensa o tempo que a mensagem levou
  const same = st.tableId === e.tableId && st.queue[st.index]?.id === want[idx].id && st.queue.length === want.length;
  applying = true;
  try {
    if (!same) { await st.play(e.tableId, want, idx); await new Promise((r) => setTimeout(r, 300)); }   // deixa o player assentar antes de ler se está tocando
    const cur = store.getState();
    if (e.playing === false && cur.playing) cur.toggle();
    if (e.playing && !cur.playing) cur.toggle();
    if (Math.abs(cur.position - pos) > 2) cur.seek(pos);
  } finally { setTimeout(() => { applying = false; }, 600); }
  return true;
}
let applying = false;

/** Liga um player à sala: o que eu faço (se eu puder) vai para os outros e o que os outros fazem toca aqui. Devolve a função que desliga. */
export function bindMusic(store: MusicStore): () => void {
  let sig = '';
  let chain: Promise<unknown> = Promise.resolve();   // aplica um estado por vez, na ordem em que chegam
  const un1 = onRemoteEvent((e) => { if (e.type === 'music.state') chain = chain.then(() => applyMusicState(store, e as unknown as MusicState)).catch(() => undefined); });
  let last: { at: number; position: number; playing: boolean } | null = null, timer: ReturnType<typeof setTimeout> | null = null;
  const push = () => {
    timer = null;
    const key = callKey(); if (!key) return;
    const s = store.getState(), tableId = key.split('/')[0], me = useApp.getState().meId;
    if (s.tableId !== tableId || !can(useApp.getState().tables.find((t) => t.id === tableId), me, 'music.control')) return;
    const cur = s.queue[s.index];
    sendRemote({ type: 'music.set', topic: musicTopic(key), ...(cur ? { trackId: cur.id } : {}), queue: s.queue.map((t) => t.id), playing: s.playing, position: s.position });
    last = { at: Date.now(), position: s.position, playing: s.playing };
  };
  const un2 = store.subscribe(() => {
    if (applying) return;
    const key = callKey(); if (!key) return;
    const s = store.getState(), cur = s.queue[s.index], next = `${cur?.id ?? ''}|${s.queue.map((t) => t.id).join(',')}|${s.playing}`;
    // mudou a faixa, a fila ou o tocar/pausar; ou a posição andou além do esperado (alguém arrastou a barra)
    const expected = last ? last.position + (last.playing ? (Date.now() - last.at) / 1000 : 0) : s.position;
    const jumped = !!last && next === sig && Math.abs(s.position - expected) > 2.5;
    if (next === sig && !jumped) return; sig = next;
    if (timer) clearTimeout(timer);
    timer = setTimeout(push, 150);   // junta as mudanças seguidas (faixa nova + tocar) numa só mensagem
  });
  return () => { un1(); un2(); if (timer) clearTimeout(timer); };
}
