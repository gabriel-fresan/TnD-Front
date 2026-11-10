/** Toca um som (data URI) no navegador. */
export function playSound(uri: string, volume = 1) {
  try { const a = new Audio(uri); a.volume = Math.max(0, Math.min(1, volume)); return a.play().catch(() => undefined); } catch { return Promise.resolve(); }
}
export const fileToDataUrl = (f: Blob): Promise<string> => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('Não consegui ler o arquivo')); r.readAsDataURL(f); });
export const audioDuration = (uri: string): Promise<number> => new Promise((res, rej) => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => res(a.duration); a.onerror = () => rej(new Error('Áudio inválido')); a.src = uri; });
