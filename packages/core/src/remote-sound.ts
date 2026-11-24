import { apiBase, onRemoteEvent, sendRemote } from './remote';
import { useApp } from './app-store';
import { useVoiceStore } from './voice';
import type { UsableItem } from './library';

/**
 * Sons rápidos da chamada para todos: quem toca no soundpad avisa a sala (`sound.play`) e cada aparelho toca o mesmo som.
 * Sons da mesa e do sistema chegam só pelo id (a biblioteca todos já têm); sons pessoais trazem o áudio junto (`uri`).
 */
export type PlayFn = (uri: string, volume: number) => void;

/** Avisa a sala (se eu estiver numa chamada de mesa ou privada) que toquei este som. Devolve falso se não há sala. */
export function broadcastSound(u: UsableItem): boolean {
  const key = useVoiceStore.getState().joinedKey; if (!key) return false;
  return sendRemote({ type: 'sound.play', topic: key.startsWith('conv/') ? `dm:${key.slice(5)}` : `voice:${key}`, itemId: u.item.id, volume: u.item.volume ?? 1 });
}

/** Toca o que os outros tocam. Devolve a função que desliga. */
export function bindSounds(play: PlayFn): () => void {
  return onRemoteEvent((e) => {
    if (e.type !== 'sound.play' || typeof e.itemId !== 'string') return;
    const s = useApp.getState(); if (e.by === s.meId || !useVoiceStore.getState().joinedKey) return;
    const vol = typeof e.volume === 'number' ? e.volume : 1;
    let uri = typeof e.uri === 'string' ? e.uri : '';
    if (!uri) {
      const t = s.tables.find((x) => x.id === e.tableId);
      uri = (t?.library.find((i) => i.id === e.itemId)?.uri) ?? s.systems.find((x) => x.id === t?.systemId)?.library.find((i) => i.id === e.itemId)?.uri ?? '';
    }
    if (uri.startsWith('/')) uri = apiBase() + uri;   // /media/<id> assinado vem relativo à API
    if (uri) play(uri, vol);
  });
}
