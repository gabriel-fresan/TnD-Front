import { playSound, stopAllSounds } from '../../components/sound';

/** Efeitos sonoros da chamada (mesmos da web), sintetizados em WAV na hora: sem arquivos no app. */
export type Sfx = 'dialing' | 'ringing' | 'join' | 'leave' | 'mute' | 'unmute' | 'deafen' | 'undeafen' | 'camOn' | 'camOff';
type Note = { f: number; at: number; d: number; sq?: boolean; g?: number; to?: number };
const N = (f: number, at: number, d: number, o: Partial<Note> = {}): Note => ({ f, at, d, ...o });
const SEQ: Record<Sfx, Note[]> = {
  dialing: [N(425, 0, .38, { g: .5 }), N(425, .5, .38, { g: .5 })],
  ringing: [N(880, 0, .1), N(660, .12, .1), N(880, .24, .1), N(660, .36, .1), N(880, .7, .1), N(660, .82, .1), N(880, .94, .1), N(660, 1.06, .1)],
  join: [N(523, 0, .12), N(659, .09, .12), N(784, .18, .22)],
  leave: [N(659, 0, .12), N(523, .09, .12), N(392, .18, .24)],
  mute: [N(520, 0, .09, { to: 330 })], unmute: [N(330, 0, .09, { to: 520 })],
  deafen: [N(440, 0, .09, { to: 220 }), N(330, .09, .12, { to: 165 })], undeafen: [N(220, 0, .09, { to: 440 }), N(330, .09, .12, { to: 660 })],
  camOn: [N(600, 0, .07), N(900, .07, .12)], camOff: [N(900, 0, .07), N(600, .07, .12)],
};
export const sfxLength = (s: Sfx) => Math.max(...SEQ[s].map((n) => n.at + n.d)) * 1000;

const RATE = 22050;
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
function synth(name: Sfx): string {
  const notes = SEQ[name]; const total = Math.ceil((Math.max(...notes.map((n) => n.at + n.d)) + 0.05) * RATE);
  const pcm = new Int16Array(total);
  for (const n of notes) {
    const start = Math.floor(n.at * RATE), len = Math.floor(n.d * RATE); let ph = 0;
    for (let i = 0; i < len && start + i < total; i++) {
      const t = i / len, f = n.to ? n.f * Math.pow(n.to / n.f, t) : n.f; ph += (2 * Math.PI * f) / RATE;
      const env = Math.min(1, i / (0.015 * RATE)) * Math.pow(1 - t, 1.5); // ataque curto e queda suave
      pcm[start + i] = Math.max(-32768, Math.min(32767, pcm[start + i] + Math.sin(ph) * (n.g ?? 0.35) * env * 32767));
    }
  }
  const h = new DataView(new ArrayBuffer(44)); const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, RATE, true); h.setUint32(28, RATE * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length * 2, true);
  const out = new Uint8Array(44 + pcm.length * 2); out.set(new Uint8Array(h.buffer), 0); out.set(new Uint8Array(pcm.buffer), 44);
  return `data:audio/wav;base64,${b64(out)}`;
}
const cache = new Map<Sfx, string>();
let enabled = true, volume = 0.5;
export const setSfx = (on: boolean, vol?: number) => { enabled = on; if (vol !== undefined) volume = vol; };

export function playSfx(name: Sfx, force = false) {
  if (!enabled && !force) return;
  let uri = cache.get(name); if (!uri) { uri = synth(name); cache.set(name, uri); }
  void playSound(uri, Math.min(1, volume * 2), sfxLength(name) + 1500);
}
const loops = new Set<ReturnType<typeof setInterval>>();
/** Toca em laço (ligando/tocando) até chamar o retorno. */
export function loopSfx(name: Sfx) {
  const len = Math.max(sfxLength(name) + 400, 1400); playSfx(name); const id = setInterval(() => playSfx(name), len); loops.add(id);
  return () => { clearInterval(id); loops.delete(id); };
}
/** Corta qualquer efeito/som ainda tocando (ao sair da chamada). */
export function silenceAll() { for (const id of loops) clearInterval(id); loops.clear(); stopAllSounds(); }
