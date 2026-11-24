import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { ambientContext, ambientSupported, mediaUrl, remoteEnabled, setBlobStore, startAmbient, storageProxy, useApp, type Track } from '@td/core';
import * as DocumentPicker from 'expo-document-picker';

/** Onde está o arquivo de cada faixa neste aparelho (os bytes não vão para o JSON da mesa). */
export const useFiles = create<{ uris: Record<string, string>; set: (id: string, uri: string) => void; del: (id: string) => void }>()(persist((set) => ({
  uris: {}, set: (id, uri) => set((s) => ({ uris: { ...s.uris, [id]: uri } })), del: (id) => set((s) => { const { [id]: _x, ...rest } = s.uris; return { uris: rest }; }),
}), { name: 'td-music-files', storage: createJSONStorage(() => storageProxy), partialize: (s) => ({ uris: s.uris }) }));

// Para subir as músicas do aparelho ao servidor, o app lê o arquivo pelo caminho guardado.
setBlobStore({ put: async () => undefined, get: async (id) => { const u = useFiles.getState().uris[id]; if (!u) return undefined; try { return await (await fetch(u)).blob(); } catch { return undefined; } } });

/** Escolhe um arquivo de áudio do aparelho e o põe na biblioteca da mesa. */
export async function addFileTrack(tableId: string): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  const a = r.canceled ? undefined : r.assets?.[0]; if (!a) return null;
  const id = useApp.getState().addTrack(tableId, { name: a.name.replace(/\.[^.]+$/, ''), src: { kind: 'file' } });
  if (id) useFiles.getState().set(id, a.uri);
  return id;
}

interface MusicState {
  tableId: string | null; /** playlist de onde a fila veio (ou null: fila avulsa) */ source: string | null; queue: Track[]; index: number; playing: boolean; volume: number; shuffle: boolean; repeat: 'off' | 'all' | 'one';
  position: number; duration: number; error: string | null;
  play: (tableId: string, tracks: Track[], index?: number, source?: string | null) => Promise<void>;
  enqueue: (tableId: string, tracks: Track[]) => void; dequeue: (i: number) => void; moveQueue: (i: number, dir: -1 | 1) => void; clearQueue: () => void;
  toggle: () => void; next: () => void; prev: () => void; seek: (s: number) => void; setVolume: (v: number) => void; setShuffle: (b: boolean) => void; cycleRepeat: () => void; stop: () => void;
}
let player: AudioPlayer | null = null, sub: { remove(): void } | null = null, stopAmb: (() => void) | null = null, gain: GainNode | null = null;
function halt() { try { sub?.remove(); player?.pause(); player?.release(); } catch { /* já liberado */ } sub = null; player = null; stopAmb?.(); stopAmb = null; }

/** Player de música da mesa: arquivos do aparelho (expo-audio) e, na web, as ambiências sintetizadas. */
export const useMusic = create<MusicState>((set, get) => {
  const load = async (i: number) => {
    const { queue, volume } = get(); const t = queue[i]; if (!t) return;
    halt(); set({ index: i, position: 0, duration: 0, error: null });
    try {
      if (t.src.kind === 'ambient') {
        if (!ambientSupported()) { set({ playing: false, error: 'As ambiências geradas (chuva, vento…) por enquanto só tocam na versão web.' }); return; }
        const c = ambientContext(); await c.resume(); gain = c.createGain(); gain.gain.value = volume * 0.6; gain.connect(c.destination);
        const stop = startAmbient(t.src.preset, gain); stopAmb = () => { stop(); gain?.disconnect(); gain = null; }; set({ playing: true }); return;
      }
      let uri: string | undefined = useFiles.getState().uris[t.id];
      if (!uri && remoteEnabled() && t.src.kind === 'file') uri = (await mediaUrl(t.src.mediaId ?? t.id)) ?? undefined;   // faixa de outra pessoa: toca direto do servidor
      if (!uri) { set({ playing: false, error: `“${t.name}” não está neste aparelho (os arquivos de música ficam só onde foram adicionados).` }); return; }
      player = createAudioPlayer({ uri }); player.volume = volume;
      sub = player.addListener('playbackStatusUpdate', (st: { currentTime?: number; duration?: number; didJustFinish?: boolean }) => {
        set({ position: st.currentTime ?? 0, duration: st.duration ?? 0 });
        if (st.didJustFinish) get().next();
      });
      player.play(); set({ playing: true });
    } catch { set({ playing: false, error: 'Não consegui tocar esta faixa.' }); }
  };
  return {
    tableId: null, source: null, queue: [], index: 0, playing: false, volume: 0.6, shuffle: false, repeat: 'off', position: 0, duration: 0, error: null,
    play: async (tableId, tracks, index = 0, source = null) => { set({ tableId, source, queue: tracks }); await load(index); },
    enqueue: (tableId, tracks) => { const had = get().queue.length > 0; set((s) => ({ tableId, source: s.queue.length ? s.source : null, queue: [...s.queue, ...tracks.filter((t) => !s.queue.some((q) => q.id === t.id))] })); if (!had && tracks.length) void load(0); },
    dequeue: (i) => { const { queue, index } = get(); if (i < 0 || i >= queue.length) return; const q = queue.filter((_, k) => k !== i); set({ queue: q, source: null });
      if (i < index) set({ index: index - 1 }); else if (i === index) { if (q.length) void load(Math.min(index, q.length - 1)); else { halt(); set({ playing: false, position: 0, duration: 0, index: 0 }); } } },
    moveQueue: (i, dir) => { const { queue, index } = get(); const j = i + dir; if (i < 0 || j < 0 || i >= queue.length || j >= queue.length) return; const q = [...queue]; [q[i], q[j]] = [q[j], q[i]]; set({ queue: q, source: null, index: index === i ? j : index === j ? i : index }); },
    clearQueue: () => { halt(); set({ queue: [], source: null, playing: false, position: 0, duration: 0, index: 0 }); },
    toggle: () => { const { playing, queue, index } = get(); if (!queue.length) return; const t = queue[index];
      if (playing) { if (t.src.kind === 'ambient') halt(); else player?.pause(); set({ playing: false }); }
      else if (t.src.kind === 'ambient' || !player) void load(index); else { player.play(); set({ playing: true }); } },
    next: () => { const { queue, index, shuffle, repeat } = get(); if (!queue.length) return; if (repeat === 'one') { void load(index); return; }
      const n = shuffle && queue.length > 1 ? (() => { let r = index; while (r === index) r = Math.floor(Math.random() * queue.length); return r; })() : index + 1;
      if (n >= queue.length) { if (repeat === 'all') void load(0); else { halt(); set({ playing: false, position: 0 }); } } else void load(n); },
    prev: () => { const { index, position } = get(); if (position > 3 && player) { void player.seekTo(0); return; } void load(Math.max(0, index - 1)); },
    seek: (s) => { if (player) { void player.seekTo(s); set({ position: s }); } },
    setVolume: (v) => { set({ volume: v }); if (player) player.volume = v; if (gain) gain.gain.value = v * 0.6; },
    setShuffle: (shuffle) => set({ shuffle }),
    cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),
    stop: () => { halt(); set({ playing: false, queue: [], position: 0, duration: 0, tableId: null, source: null, error: null }); },
  };
});
