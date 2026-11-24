import { create } from 'zustand';
import { onRemoteEvent, sendRemote } from './remote';
import { liveKeys } from './remote-live';
import { useApp } from './app-store';
import type { ID } from './types';

/** Cursores dos outros no mapa (efêmeros, nada é gravado): cada pessoa aparece com o nome onde está mexendo e some depois de ~3 s parada. */
export interface RemoteCursor { x: number; y: number; at: number }
export const CURSOR_TTL_MS = 3000;
export const useCursors = create<{ byMap: Record<string, Record<ID, RemoteCursor>> }>(() => ({ byMap: {} }));

let lastSent = 0;
/** Avisa onde está o meu cursor (no máximo ~20 vezes por segundo; só em mapas de canal de sessão). */
export function sendCursor(key: string, x: number, y: number): void {
  const now = Date.now(); if (now - lastSent < 50 || !liveKeys().includes(key)) return;
  lastSent = now; sendRemote({ type: 'map.cursor', topic: `map:${key}`, x, y });
}

const drop = (key: string, by: ID) => useCursors.setState((s) => { const m = { ...(s.byMap[key] ?? {}) }; delete m[by]; return { byMap: { ...s.byMap, [key]: m } }; });

/** Liga o recebimento (e a limpeza dos cursores parados). Devolve a função que desliga. */
export function startCursors(): () => void {
  const off = onRemoteEvent((e) => {
    const key = typeof e.key === 'string' ? e.key : typeof e.topic === 'string' ? e.topic.replace(/^map:/, '') : '', by = typeof e.by === 'string' ? e.by : '';
    if (!key || !by) return;
    if (e.type === 'map.cursor.gone') return drop(key, by);
    if (e.type !== 'map.cursor' || typeof e.x !== 'number' || typeof e.y !== 'number') return;
    if (by === useApp.getState().meId) return;   // outro aparelho meu: não mostro
    useCursors.setState((s) => ({ byMap: { ...s.byMap, [key]: { ...(s.byMap[key] ?? {}), [by]: { x: e.x as number, y: e.y as number, at: Date.now() } } } }));
  });
  const timer = setInterval(() => useCursors.setState((s) => {
    const now = Date.now(); let changed = false; const byMap: typeof s.byMap = {};
    for (const [k, m] of Object.entries(s.byMap)) { const keep = Object.fromEntries(Object.entries(m).filter(([, c]) => now - c.at < CURSOR_TTL_MS)); if (Object.keys(keep).length !== Object.keys(m).length) changed = true; byMap[k] = keep; }
    return changed ? { byMap } : s;
  }), 1000);
  return () => { off(); clearInterval(timer); useCursors.setState({ byMap: {} }); };
}

/** Um passo de suavização: cada cursor mostrado anda uma fração do caminho até onde o outro realmente está (evita o pulo entre mensagens). */
export function easeCursors(shown: Record<ID, { x: number; y: number }>, target: Record<ID, RemoteCursor>, rate = 0.28): { next: Record<ID, { x: number; y: number }>; moving: boolean } {
  const next: Record<ID, { x: number; y: number }> = {}; let moving = false;
  for (const [id, t] of Object.entries(target)) {
    const s = shown[id] ?? { x: t.x, y: t.y }, dx = t.x - s.x, dy = t.y - s.y;
    if (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2) { next[id] = { x: t.x, y: t.y }; continue; }
    moving = true; next[id] = { x: s.x + dx * rate, y: s.y + dy * rate };
  }
  return { next, moving };
}
