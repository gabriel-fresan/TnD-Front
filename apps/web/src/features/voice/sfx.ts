/** Efeitos sonoros da chamada, sintetizados com WebAudio (sem arquivos). */
export type Sfx = 'dialing' | 'ringing' | 'join' | 'leave' | 'mute' | 'unmute' | 'deafen' | 'undeafen' | 'camOn' | 'camOff';
type Note = { f: number; at: number; d: number; type?: OscillatorType; g?: number; to?: number };
const N = (f: number, at: number, d: number, o: Partial<Note> = {}): Note => ({ f, at, d, ...o });
const SEQ: Record<Sfx, Note[]> = {
  // "ligando": tom de chamada de saída (duas pulsações de 425 Hz)
  dialing: [N(425, 0, .38, { g: .5 }), N(425, .5, .38, { g: .5 })],
  // "tocando": toque de chamada recebida (trinado duplo repetido)
  ringing: [N(880, 0, .1), N(660, .12, .1), N(880, .24, .1), N(660, .36, .1), N(880, .7, .1), N(660, .82, .1), N(880, .94, .1), N(660, 1.06, .1)],
  join: [N(523, 0, .12), N(659, .09, .12), N(784, .18, .22)],
  leave: [N(659, 0, .12), N(523, .09, .12), N(392, .18, .24)],
  mute: [N(520, 0, .09, { to: 330 })], unmute: [N(330, 0, .09, { to: 520 })],
  deafen: [N(440, 0, .09, { to: 220 }), N(330, .09, .12, { to: 165 })], undeafen: [N(220, 0, .09, { to: 440 }), N(330, .09, .12, { to: 660 })],
  camOn: [N(600, 0, .07, { type: 'triangle' }), N(900, .07, .12, { type: 'triangle' })], camOff: [N(900, 0, .07, { type: 'triangle' }), N(600, .07, .12, { type: 'triangle' })],
};
export const SFX_LABEL: Record<Sfx, string> = { dialing: 'Ligando', ringing: 'Tocando', join: 'Entrar na chamada', leave: 'Sair da chamada', mute: 'Silenciar', unmute: 'Reativar microfone', deafen: 'Ensurdecer', undeafen: 'Reativar áudio', camOn: 'Abrir câmera', camOff: 'Fechar câmera' };
export const sfxLength = (s: Sfx) => Math.max(...SEQ[s].map((n) => n.at + n.d)) * 1000;

let ctx: AudioContext | null = null, enabled = true, volume = 0.5;
export const setSfx = (on: boolean, vol?: number) => { enabled = on; if (vol !== undefined) volume = vol; };
export function playSfx(name: Sfx, force = false) {
  if (!enabled && !force) return;
  try {
    ctx ??= new AudioContext(); void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    for (const n of SEQ[name]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = n.type ?? 'sine';
      o.frequency.setValueAtTime(n.f, t0 + n.at); if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, t0 + n.at + n.d);
      const peak = (n.g ?? 0.35) * volume;
      g.gain.setValueAtTime(0.0001, t0 + n.at); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + n.at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.d);
      o.connect(g).connect(ctx.destination); o.start(t0 + n.at); o.stop(t0 + n.at + n.d + 0.02);
    }
  } catch { /* sem áudio disponível */ }
}
/** Toca em laço (ligando/tocando) até chamar o retorno. */
export function loopSfx(name: Sfx) {
  const len = Math.max(sfxLength(name) + 400, 1400); playSfx(name); const id = setInterval(() => playSfx(name), len);
  return () => clearInterval(id);
}
