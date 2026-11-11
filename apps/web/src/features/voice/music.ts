import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { AMBIENT, ambientContext, getBlob, loadCover, putBlob, saveCover, startAmbient } from '@td/core';
import type { AmbientPreset, Track } from '@td/core';
export { AMBIENT };

/* ---------- Arquivos de áudio: ficam no IndexedDB do dispositivo (grandes demais para o localStorage) ---------- */
const DB = 'td-music', STORE = 'audio';
const open = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => { const db = await open(); return new Promise<T>((res, rej) => { const r = fn(db.transaction(STORE, mode).objectStore(STORE)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
// Os arquivos de música usam o armazenamento de arquivos do app: assim sobem para o servidor (e voltam para quem não os tem). O IndexedDB antigo continua sendo lido.
export const putAudio = (id: string, blob: Blob, meta?: { name: string; mime: string; tableId?: string }) => putBlob(id, blob, meta);
export const getAudio = async (id: string) => (await getBlob(id)) ?? (await tx<Blob | undefined>('readonly', (s) => s.get(id)).catch(() => undefined));
export const delAudio = async (id: string) => { await tx('readwrite', (s) => s.delete(id)); await tx('readwrite', (s) => s.delete('c:' + id)).catch(() => undefined); };
// A capa vai para o servidor junto (PUT /tables/:id/tracks/:tid/cover), para todos da mesa verem; capas antigas, só deste aparelho, continuam sendo lidas.
export const putCover = (id: string, blob: Blob, tableId?: string) => (tableId ? saveCover(tableId, id, blob) : Promise.resolve());
const getCover = async (id: string) => (await loadCover(id).catch(() => undefined)) ?? (await tx<Blob | undefined>('readonly', (s) => s.get('c:' + id)).catch(() => undefined));

/** Título, artista, álbum e capa embutidos no arquivo (ID3, MP4, Vorbis…). Sem tags, devolve vazio. */
export async function readTags(file: File): Promise<{ title?: string; artist?: string; album?: string; cover?: Blob }> {
  try {
    const { parseBlob, selectCover } = await import('music-metadata');
    const md = await parseBlob(file, { skipPostHeaders: true });
    const pic = selectCover(md.common.picture);
    return { title: md.common.title?.trim() || undefined, artist: (md.common.artist || md.common.albumartist)?.trim() || undefined, album: md.common.album?.trim() || undefined, cover: pic ? new Blob([pic.data as BlobPart], { type: pic.format }) : undefined };
  } catch { return {}; }
}

const coverUrls = new Map<string, string>();
/** URL (blob:) da capa da faixa, carregada do IndexedDB e guardada em cache. */
export function useCover(id: string | undefined, has: boolean | undefined) {
  const [url, setUrl] = useState<string | null>(id ? coverUrls.get(id) ?? null : null);
  useEffect(() => {
    if (!id || !has) { setUrl(null); return; }
    const hit = coverUrls.get(id); if (hit) { setUrl(hit); return; }
    let alive = true;
    void getCover(id).then((b) => { if (b && alive) { const u = URL.createObjectURL(b); coverUrls.set(id, u); setUrl(u); } }).catch(() => undefined);
    return () => { alive = false; };
  }, [id, has]);
  return url;
}

/* ---------- Ambiências geradas na hora (sem arquivo) ---------- */
const ctx = ambientContext;

/* ---------- Player ---------- */
interface MusicState {
  tableId: string | null; /** playlist de onde a fila veio (ou null: fila avulsa) */ source: string | null; queue: Track[]; index: number; playing: boolean; volume: number; shuffle: boolean; repeat: 'off' | 'all' | 'one';
  position: number; duration: number; error: string | null;
  play: (tableId: string, tracks: Track[], index?: number, source?: string | null) => Promise<void>;
  enqueue: (tableId: string, tracks: Track[]) => void; dequeue: (i: number) => void; moveQueue: (i: number, dir: -1 | 1) => void; clearQueue: () => void;
  toggle: () => void; next: () => void; prev: () => void; seek: (s: number) => void; setVolume: (v: number) => void; setShuffle: (b: boolean) => void; cycleRepeat: () => void; stop: () => void;
}
let audio: HTMLAudioElement | null = null, url: string | null = null, stopAmb: (() => void) | null = null, gain: GainNode | null = null;
function halt() { audio?.pause(); if (url) URL.revokeObjectURL(url); url = null; stopAmb?.(); stopAmb = null; }

export const useMusic = create<MusicState>((set, get) => {
  const load = async (i: number) => {
    const { queue, volume } = get(); const t = queue[i]; if (!t) return;
    halt(); set({ index: i, position: 0, duration: 0, error: null });
    try {
      if (t.src.kind === 'ambient') { const c = ctx(); await c.resume(); gain = c.createGain(); gain.gain.value = volume * 0.6; gain.connect(c.destination); const g = gain; const stop = startAmbient(t.src.preset, g); stopAmb = () => { stop(); g.disconnect(); }; set({ playing: true }); return; }
      const blob = await getAudio(t.src.kind === 'file' && t.src.mediaId ? t.src.mediaId : t.id); if (!blob) { set({ error: `“${t.name}” não está neste dispositivo (os arquivos de música ficam só onde foram adicionados).`, playing: false }); return; }
      url = URL.createObjectURL(blob); audio ??= new Audio();
      audio.src = url; audio.volume = volume; audio.onended = () => get().next(); audio.ontimeupdate = () => set({ position: audio!.currentTime, duration: audio!.duration || 0 }); audio.onloadedmetadata = () => set({ duration: audio!.duration || 0 });
      await audio.play(); set({ playing: true });
    } catch { set({ playing: false, error: 'Não consegui tocar esta faixa.' }); }
  };
  return {
    tableId: null, source: null, queue: [], index: 0, playing: false, volume: 0.6, shuffle: false, repeat: 'off', position: 0, duration: 0, error: null,
    play: async (tableId, tracks, index = 0, source = null) => { set({ tableId, source, queue: tracks }); await load(index); },
    // a fila é independente de playlists: dá para juntar faixas avulsas, reordenar e retirar (e salvar como playlist na interface)
    enqueue: (tableId, tracks) => { const had = get().queue.length > 0; set((s) => ({ tableId, source: s.queue.length ? s.source : null, queue: [...s.queue, ...tracks.filter((t) => !s.queue.some((q) => q.id === t.id))] })); if (!had && tracks.length) set({ index: 0 }); },
    dequeue: (i) => { const { queue, index } = get(); if (i < 0 || i >= queue.length) return; const q = queue.filter((_, k) => k !== i); set({ queue: q, source: null });
      if (i < index) set({ index: index - 1 }); else if (i === index) { if (q.length) void load(Math.min(index, q.length - 1)); else { halt(); set({ playing: false, position: 0, duration: 0, index: 0 }); } } },
    moveQueue: (i, dir) => { const { queue, index } = get(); const j = i + dir; if (i < 0 || j < 0 || i >= queue.length || j >= queue.length) return; const q = [...queue]; [q[i], q[j]] = [q[j], q[i]]; set({ queue: q, source: null, index: index === i ? j : index === j ? i : index }); },
    clearQueue: () => { halt(); set({ queue: [], source: null, playing: false, position: 0, duration: 0, index: 0 }); },
    toggle: () => { const { playing, queue, index } = get(); if (!queue.length) return; const t = queue[index];
      if (playing) { if (t.src.kind === 'ambient') { halt(); } else audio?.pause(); set({ playing: false }); } else if (t.src.kind === 'ambient' || !audio?.src) void load(index); else void audio.play().then(() => set({ playing: true })); },
    next: () => { const { queue, index, shuffle, repeat } = get(); if (!queue.length) return; if (repeat === 'one' && audio) { audio.currentTime = 0; void audio.play(); return; }
      const n = shuffle && queue.length > 1 ? (() => { let r = index; while (r === index) r = Math.floor(Math.random() * queue.length); return r; })() : index + 1;
      if (n >= queue.length) { if (repeat === 'all') void load(0); else { halt(); set({ playing: false, position: 0 }); } } else void load(n); },
    prev: () => { const { index, position } = get(); if (position > 3 && audio) { audio.currentTime = 0; return; } void load(Math.max(0, index - 1)); },
    seek: (s) => { if (audio) { audio.currentTime = s; set({ position: s }); } },
    setVolume: (v) => { set({ volume: v }); if (audio) audio.volume = v; if (gain) gain.gain.value = v * 0.6; },
    setShuffle: (shuffle) => set({ shuffle }),
    cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),
    stop: () => { halt(); set({ playing: false, queue: [], position: 0, duration: 0, tableId: null, source: null, error: null }); },
  };
});
