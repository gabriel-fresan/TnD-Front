import * as DocumentPicker from 'expo-document-picker';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** Players de efeitos em andamento: dá para cortar todos ao sair da chamada. */
const live = new Set<AudioPlayer>();
const release = (p: AudioPlayer) => { live.delete(p); try { p.pause(); p.release(); } catch { /* já liberado */ } };
export function stopAllSounds() { for (const p of [...live]) release(p); }

const bytesOf = (b64: string) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
const cached = new Map<string, string>();
/** No celular nativo, data URIs não tocam de forma confiável: grava num arquivo de cache e usa o caminho dele. */
async function playable(uri: string): Promise<string> {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(uri);
  if (Platform.OS === 'web' || !m || !m[2]) return uri;
  const hit = cached.get(uri); if (hit) return hit;
  const ext = /wav/.test(m[1]) ? 'wav' : /ogg/.test(m[1]) ? 'ogg' : /mp4|m4a|aac/.test(m[1]) ? 'm4a' : 'mp3';
  const f = new File(Paths.cache, `snd-${cached.size}-${Date.now()}.${ext}`);
  f.create({ overwrite: true }); f.write(bytesOf(m[3]));
  cached.set(uri, f.uri); return f.uri;
}

/** Toca um som (data URI ou arquivo). Erros de reprodução são ignorados (ex.: formato não suportado no aparelho). */
export async function playSound(uri: string, volume = 1, maxMs = 20000) {
  try {
    const p = createAudioPlayer({ uri: await playable(uri) });
    live.add(p);
    p.volume = Math.max(0, Math.min(1, volume));
    p.play();
    setTimeout(() => release(p), maxMs);
  } catch { /* sem áudio */ }
}

/** Escolhe um arquivo de áudio e devolve como data URI portátil. */
export async function pickAudio(): Promise<{ uri: string; size: number; name: string } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const blob = await (await fetch(a.uri)).blob();
  const uri = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(new Error('Não consegui ler o arquivo')); fr.readAsDataURL(blob); });
  return { uri, size: a.size ?? blob.size, name: a.name.replace(/\.[^.]+$/, '') };
}
