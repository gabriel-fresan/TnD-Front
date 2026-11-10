import { useEffect } from 'react';
import { create } from 'zustand';
import { useVoiceStore } from '@td/core';
import { playSfx, setSfx, sfxLength } from './sfx';
import { useMusic } from './music';

/** Mídia da chamada (microfone, câmera, tela). Vive fora das telas: a chamada continua quando você sai do canal de voz. */
interface Prefs { micId?: string; camId?: string; echo: boolean; noise: boolean; agc: boolean; mirror: boolean; sfx: boolean; sfxVolume: number }
interface MediaState {
  mic: MediaStream | null; cam: MediaStream | null; scr: MediaStream | null; level: number;
  applied: { echo: boolean; noise: boolean; agc: boolean } | null; mics: MediaDeviceInfo[]; cams: MediaDeviceInfo[]; prefs: Prefs; reactions: { id: string; emoji: string }[];
  startMic: () => Promise<void>; toggleCam: () => Promise<void>; toggleScreen: () => Promise<void>; stopAll: () => void;
  setPrefs: (p: Partial<Prefs>) => Promise<void>; refreshDevices: () => Promise<void>; react: (emoji: string) => void; showReaction: (emoji: string) => void;
}

const stop = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());
let actx: AudioContext | null = null, raf = 0;
function watch(stream: MediaStream, set: (p: { level: number }) => void, get: () => MediaState) {
  unwatch();
  try {
    actx = new AudioContext(); const src = actx.createMediaStreamSource(stream), an = actx.createAnalyser(); an.fftSize = 256; src.connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    const loop = () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); const l = Math.min(1, m / 90); if (Math.abs(l - get().level) > 0.04) set({ level: l }); raf = requestAnimationFrame(loop); };
    loop();
  } catch { /* sem análise de nível */ }
}
function unwatch() { cancelAnimationFrame(raf); void actx?.close().catch(() => undefined); actx = null; }

/** Quem envia a reação para a sala (a voz do servidor liga isto ao entrar na chamada). */
let reactionOut: ((emoji: string) => void) | null = null;
export const setReactionOut = (f: ((emoji: string) => void) | null) => { reactionOut = f; };
export const useMedia = create<MediaState>((set, get) => ({
  mic: null, cam: null, scr: null, level: 0, applied: null, mics: [], cams: [], reactions: [], prefs: { echo: true, noise: true, agc: true, mirror: true, sfx: true, sfxVolume: 0.5 },
  refreshDevices: async () => {
    try { const d = await navigator.mediaDevices.enumerateDevices(); set({ mics: d.filter((x) => x.kind === 'audioinput'), cams: d.filter((x) => x.kind === 'videoinput') }); } catch { /* sem permissão */ }
  },
  startMic: async () => {
    const { prefs } = get(); stop(get().mic);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: prefs.micId ? { exact: prefs.micId } : undefined, echoCancellation: prefs.echo, noiseSuppression: prefs.noise, autoGainControl: prefs.agc } });
      s.getAudioTracks().forEach((t) => { t.enabled = !useVoiceStore.getState().muted; });
      const st = s.getAudioTracks()[0]?.getSettings?.() ?? {};
      set({ mic: s, applied: { echo: !!st.echoCancellation, noise: !!st.noiseSuppression, agc: !!st.autoGainControl } }); watch(s, set, get); void get().refreshDevices();
    } catch { useVoiceStore.getState().setError('Não consegui acessar o microfone (permissão negada ou nenhum dispositivo).'); }
  },
  toggleCam: async () => {
    if (get().cam) { stop(get().cam); set({ cam: null }); useVoiceStore.getState().setCamera(false); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: get().prefs.camId ? { exact: get().prefs.camId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 } } });
      set({ cam: s }); useVoiceStore.getState().setCamera(true); useVoiceStore.getState().setError(null); void get().refreshDevices();
    } catch { useVoiceStore.getState().setError('Não consegui acessar a câmera (permissão negada ou nenhum dispositivo).'); }
  },
  toggleScreen: async () => {
    if (get().scr) { stop(get().scr); set({ scr: null }); useVoiceStore.getState().setScreen(false); return; }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      s.getVideoTracks()[0]?.addEventListener('ended', () => { set({ scr: null }); useVoiceStore.getState().setScreen(false); });
      set({ scr: s }); useVoiceStore.getState().setScreen(true); useVoiceStore.getState().setError(null);
    } catch { useVoiceStore.getState().setError('O compartilhamento de tela foi cancelado ou não é permitido aqui.'); }
  },
  setPrefs: async (p) => {
    set((s) => ({ prefs: { ...s.prefs, ...p } }));
    if ('sfx' in p || 'sfxVolume' in p) setSfx(get().prefs.sfx, get().prefs.sfxVolume);
    if ('micId' in p || 'echo' in p || 'noise' in p || 'agc' in p) { if (get().mic) await get().startMic(); }
    if ('camId' in p && get().cam) { stop(get().cam); set({ cam: null }); await get().toggleCam(); }
  },
  stopAll: () => { stop(get().mic); stop(get().cam); stop(get().scr); unwatch(); set({ mic: null, cam: null, scr: null, level: 0, applied: null }); },
  react: (emoji) => { reactionOut?.(emoji); get().showReaction(emoji); },
  showReaction: (emoji) => { const id = Math.random().toString(36).slice(2); set((s) => ({ reactions: [...s.reactions, { id, emoji }] })); setTimeout(() => set((s) => ({ reactions: s.reactions.filter((r) => r.id !== id) })), 2400); },
}));

/** Mantém a mídia em sincronia com o estado da chamada (silêncio, sair). Monte uma vez, no shell. */
export function CallHost() {
  const joined = useVoiceStore((s) => s.joinedKey), muted = useVoiceStore((s) => s.muted), mic = useMedia((s) => s.mic);
  useEffect(() => { if (!joined) { useMedia.getState().stopAll(); useMusic.getState().stop(); } }, [joined]);
  // efeitos sonoros: reagem a mudanças do estado da chamada
  useEffect(() => {
    const p = useMedia.getState().prefs; setSfx(p.sfx, p.sfxVolume);
    return useVoiceStore.subscribe((s, o) => {
      if (!o.joinedKey && s.joinedKey) return playSfx('join');
      if (o.joinedKey && !s.joinedKey) return playSfx('leave');
      if (!s.joinedKey) return;
      if (s.deafened !== o.deafened) return playSfx(s.deafened ? 'deafen' : 'undeafen');
      if (s.muted !== o.muted) return playSfx(s.muted ? 'mute' : 'unmute');
      if (s.camera !== o.camera) playSfx(s.camera ? 'camOn' : 'camOff');
    });
  }, []);
  useEffect(() => { mic?.getAudioTracks().forEach((t) => { t.enabled = !muted; }); }, [muted, mic]);
  useEffect(() => () => useMedia.getState().stopAll(), []);
  return null;
}

export async function joinCall(key: string) {
  // "ligando": toca o tom de chamada de saída antes de entrar
  playSfx('dialing'); await new Promise((r) => setTimeout(r, Math.min(sfxLength('dialing'), 900)));
  await useVoiceStore.getState().join(key);
  if (useVoiceStore.getState().joinedKey === key) await useMedia.getState().startMic();
}
export async function leaveCall() { await useVoiceStore.getState().leave(); useMedia.getState().stopAll(); }

/** Liga numa conversa (DM ou grupo): sai de outra chamada, toca “ligando” e entra na sala da conversa. */
export async function startConversationCall(convId: string) {
  const key = `conv/${convId}`; const v = useVoiceStore.getState();
  if (v.joinedKey && v.joinedKey !== key) await leaveCall();
  if (useVoiceStore.getState().joinedKey !== key) await joinCall(key);
}
