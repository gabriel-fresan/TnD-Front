import { create } from 'zustand';

/** Voz/vídeo de um canal (chave `mesa/canal`). Sem servidor, entra em modo local: câmera e tela só aparecem para você. */
export interface VoiceAdapter {
  join(key: string): Promise<void>; leave(): Promise<void>; setMuted(m: boolean): void;
  setCamera?(on: boolean): void; setScreen?(on: boolean): void;
}
let adapter: VoiceAdapter | null = null;
export const setVoiceAdapter = (a: VoiceAdapter | null) => { adapter = a; useVoiceStore.setState({ available: a !== null }); };

interface VoiceState {
  available: boolean; joinedKey: string | null; startedAt: number | null; muted: boolean; deafened: boolean; camera: boolean; screen: boolean; error: string | null;
  join: (key: string) => Promise<void>; leave: () => Promise<void>;
  toggleMute: () => void; toggleDeafen: () => void; setCamera: (on: boolean) => void; setScreen: (on: boolean) => void; setError: (e: string | null) => void;
}
export const useVoiceStore = create<VoiceState>((set, get) => ({
  available: false, joinedKey: null, startedAt: null, muted: false, deafened: false, camera: false, screen: false, error: null,
  join: async (key) => {
    try { if (adapter) await adapter.join(key); set({ joinedKey: key, startedAt: Date.now(), error: null }); }
    catch (e) { set({ error: String(e) }); }
  },
  leave: async () => { await adapter?.leave(); set({ joinedKey: null, startedAt: null, camera: false, screen: false, deafened: false }); },
  toggleMute: () => { const m = !get().muted; adapter?.setMuted(m); set({ muted: m }); },
  toggleDeafen: () => { const d = !get().deafened; set({ deafened: d, ...(d ? { muted: true } : {}) }); },
  setCamera: (on) => { adapter?.setCamera?.(on); set({ camera: on }); },
  setScreen: (on) => { adapter?.setScreen?.(on); set({ screen: on }); },
  setError: (error) => set({ error }),
}));
