import type { AmbientPreset } from './types';

/** Ambiências sintetizadas com WebAudio (chuva, vento, fogueira, tensão): sem arquivo. Só onde existe AudioContext (web); no celular nativo não há. */
export const ambientSupported = () => typeof AudioContext !== 'undefined';
export const AMBIENT: Record<AmbientPreset, string> = { rain: 'Chuva', wind: 'Vento', fire: 'Fogueira', drone: 'Tensão (drone)' };
let actx: AudioContext | null = null;
export const ambientContext = () => (actx ??= new AudioContext());
function noise(c: AudioContext, brown = false) {
  const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s;
}
export function startAmbient(p: AmbientPreset, out: GainNode): () => void {
  const c = ambientContext(); const stops: (() => void)[] = [];
  const add = (n: AudioScheduledSourceNode) => { n.start(); stops.push(() => { try { n.stop(); } catch { /* já parado */ } }); };
  if (p === 'rain') { const n = noise(c), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700; lp.type = 'lowpass'; lp.frequency.value = 9000; n.connect(hp).connect(lp).connect(out); add(n); }
  if (p === 'wind') { const n = noise(c, true), bp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.9; lfo.frequency.value = 0.12; lg.gain.value = 320; lfo.connect(lg).connect(bp.frequency); n.connect(bp).connect(out); add(n); add(lfo); }
  if (p === 'fire') {
    const n = noise(c, true), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; const g = c.createGain(); g.gain.value = 0.6; n.connect(lp).connect(g).connect(out); add(n);
    const id = setInterval(() => { const b = c.createBufferSource(), buf = c.createBuffer(1, 600, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); b.buffer = buf; const cg = c.createGain(); cg.gain.value = 0.15 + Math.random() * 0.5; b.connect(cg).connect(out); b.start(); }, 140); stops.push(() => clearInterval(id));
  }
  if (p === 'drone') { const lp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 500; lfo.frequency.value = 0.07; lg.gain.value = 250; lfo.connect(lg).connect(lp.frequency); lp.connect(out); add(lfo); for (const [f, t] of [[55, 'sawtooth'], [82.4, 'sawtooth'], [110.5, 'sine']] as const) { const o = c.createOscillator(); o.type = t; o.frequency.value = f; const og = c.createGain(); og.gain.value = 0.3; o.connect(og).connect(lp); add(o); } }
  return () => stops.forEach((s) => s());
}
