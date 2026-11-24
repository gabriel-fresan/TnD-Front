import { useEffect } from 'react';
import { create } from 'zustand';
import { Room, RoomEvent, Track, type LocalTrackPublication, type RemoteParticipant, type RemoteTrack } from 'livekit-client';
import { api, setVoiceAdapter, useVoiceStore, type VoiceAdapter } from '@td/core';
import { setReactionOut, useMedia } from './callMedia';

/**
 * Voz e vídeo pelo servidor (LiveKit): o backend entrega o endereço e um token (POST /voice/join) e este módulo
 * conecta, publica o que você liga (microfone, câmera, tela) e mostra o que os outros publicam.
 */
export interface Peer { stream: MediaStream | null; screen: MediaStream | null; muted: boolean; speaking: boolean }
export const useRemoteVoice = create<{ peers: Record<string, Peer>; canSpeak: boolean; room: string | null; volumes: Record<string, number> }>(() => ({ peers: {}, canSpeak: true, room: null, volumes: readVolumes() }));
/** Volume de cada pessoa (0–1), só neste aparelho. */
function readVolumes(): Record<string, number> { try { return JSON.parse(localStorage.getItem('td-peer-volume') ?? '{}'); } catch { return {}; } }
export function setPeerVolume(id: string, v: number) {
  useRemoteVoice.setState((s) => { const volumes = { ...s.volumes, [id]: v }; try { localStorage.setItem('td-peer-volume', JSON.stringify(volumes)); } catch { /* sem armazenamento */ } return { volumes }; });
  audioHost?.querySelectorAll<HTMLAudioElement>(`[data-peer="${CSS.escape(id)}"]`).forEach((el) => { el.volume = v; });
}

let room: Room | null = null, audioHost: HTMLDivElement | null = null, roomName: string | null = null;
const host = () => { if (!audioHost) { audioHost = document.createElement('div'); audioHost.style.display = 'none'; audioHost.dataset.td = 'voice-audio'; document.body.appendChild(audioHost); } return audioHost; };
const idOf = (p: RemoteParticipant) => p.identity;

function refresh(p: RemoteParticipant) {
  let stream: MediaStream | null = null, screen: MediaStream | null = null;
  for (const pub of p.trackPublications.values()) {
    const t = pub.track; if (!t || pub.kind !== 'video' || pub.isMuted) continue;   // câmera desligada = sem imagem (não o último quadro)
    const ms = new MediaStream([t.mediaStreamTrack]);
    if (pub.source === Track.Source.ScreenShare) screen = ms; else stream = ms;
  }
  const mic = p.getTrackPublication(Track.Source.Microphone);
  useRemoteVoice.setState((s) => ({ peers: { ...s.peers, [idOf(p)]: { stream, screen, muted: !mic || mic.isMuted, speaking: p.isSpeaking } } }));
}
function onSub(track: RemoteTrack, _pub: unknown, p: RemoteParticipant) {
  if (track.kind === Track.Kind.Audio) { const el = track.attach() as HTMLAudioElement; el.dataset.peer = idOf(p); el.volume = useRemoteVoice.getState().volumes[idOf(p)] ?? 1; el.muted = useVoiceStore.getState().deafened; host().appendChild(el); }
  refresh(p);
}

/** Nome da sala que o servidor pôs no token (é o que POST /voice/leave espera). */
const roomOf = (token: string): string | null => { try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).video?.room ?? null; } catch { return null; } };
/** Ligação que eu fiz e que ainda toca na outra ponta (para o tom de discando e o aviso de recusa). */
export const useOutgoing = create<{ call: { callId: string; key: string; conversationId: string } | null }>(() => ({ call: null }));
/** Chamadas que estou atendendo (não tocar de novo para quem ligou). */
export const answering = new Set<string>();
export const markAnswering = (key: string) => { answering.add(key); setTimeout(() => answering.delete(key), 15000); };   // não fica preso se a entrada falhar
async function connect(key: string) {
  const body = key.startsWith('conv/') ? { conversationId: key.slice(5) } : (() => { const [tableId, channelId] = key.split('/'); return { tableId, channelId }; })();
  const j = await api<{ url: string; token: string; canSpeak: boolean; room?: string }>('/voice/join', { body });
  if (key.startsWith('conv/') && !answering.has(key)) void api<{ callId: string }>('/calls', { body: { conversationId: key.slice(5) } }).then((c) => { if (useVoiceStore.getState().joinedKey === key || !useVoiceStore.getState().joinedKey) useOutgoing.setState({ call: { callId: c.callId, key, conversationId: key.slice(5) } }); }).catch(() => undefined);   // faz o aparelho do outro tocar
  answering.delete(key);
  const r = new Room({ adaptiveStream: true, dynacast: true });
  r.on(RoomEvent.TrackSubscribed, onSub)
    .on(RoomEvent.TrackUnsubscribed, (t, _p, p) => { t.detach().forEach((el) => el.remove()); refresh(p); })
    .on(RoomEvent.TrackUnpublished, (_pub, p) => refresh(p))
    .on(RoomEvent.TrackMuted, (_p, part) => part instanceof Object && 'identity' in part && refresh(part as RemoteParticipant))
    .on(RoomEvent.TrackUnmuted, (_p, part) => part instanceof Object && 'identity' in part && refresh(part as RemoteParticipant))
    .on(RoomEvent.ParticipantConnected, refresh)
    .on(RoomEvent.ParticipantDisconnected, (p) => { host().querySelectorAll(`[data-peer="${CSS.escape(idOf(p))}"]`).forEach((el) => el.remove()); useRemoteVoice.setState((s) => { const { [idOf(p)]: _g, ...rest } = s.peers; return { peers: rest }; }); })
    .on(RoomEvent.ActiveSpeakersChanged, () => r.remoteParticipants.forEach(refresh))
    .on(RoomEvent.Disconnected, () => { if (room === r) { room = null; useRemoteVoice.setState({ peers: {}, room: null }); } });
  r.on(RoomEvent.DataReceived, (payload, _p, _k, topic) => {   // reações dos outros (canal de dados da sala, sem passar pelo back)
    if (topic !== 'reaction') return;
    try { const { emoji } = JSON.parse(new TextDecoder().decode(payload)) as { emoji?: string }; if (typeof emoji === 'string' && emoji.length <= 16) useMedia.getState().showReaction(emoji); } catch { /* ignora */ }
  });
  await r.connect(j.url, j.token);
  setReactionOut((emoji) => { void r.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ emoji })), { reliable: true, topic: 'reaction' }).catch(() => undefined); });
  room = r; roomName = j.room ?? roomOf(j.token) ?? (key.startsWith('conv/') ? `dm:${key.slice(5)}` : `voice:${key}`); useRemoteVoice.setState({ canSpeak: j.canSpeak, room: roomName, peers: {} });
  r.remoteParticipants.forEach((p) => { p.trackPublications.forEach((pub) => { if (pub.track && pub.isSubscribed) onSub(pub.track as RemoteTrack, pub, p); }); refresh(p); });
}

/** Publica (ou troca) uma faixa local; tira a anterior da mesma origem. */
async function publish(source: Track.Source, track: MediaStreamTrack | undefined) {
  if (!room) return;
  const lp = room.localParticipant, old: LocalTrackPublication | undefined = lp.getTrackPublication(source);
  if (old?.track?.mediaStreamTrack === track) return;
  if (old?.track) await lp.unpublishTrack(old.track, true).catch(() => undefined);
  if (track && useRemoteVoice.getState().canSpeak) await lp.publishTrack(track, { source, name: source }).catch(() => undefined);
}

export const livekitAdapter: VoiceAdapter = {
  join: connect,
  leave: async () => {
    const r = room, name = roomName; room = null; roomName = null; answering.clear(); setReactionOut(null); useOutgoing.setState({ call: null });
    host().querySelectorAll('audio').forEach((el) => el.remove());
    useRemoteVoice.setState({ peers: {}, room: null });
    await r?.disconnect().catch(() => undefined);
    if (name) await api('/voice/leave', { body: { room: name } }).catch(() => undefined);
  },
  setMuted: () => { /* o silêncio é feito desligando a faixa (veja useLivekitSync) */ },
  setCamera: () => undefined, setScreen: () => undefined,
};
/** Liga a voz do servidor (chame quando a conta online estiver ativa). */
export const enableLivekit = () => setVoiceAdapter(livekitAdapter);
export const disableLivekit = () => setVoiceAdapter(null);

/** Mantém o que você publica igual ao que está ligado (microfone, câmera, tela), o silêncio e o "ensurdecer". Monte uma vez, no shell. */
export function useLivekitSync() {
  const mic = useMedia((s) => s.mic), cam = useMedia((s) => s.cam), scr = useMedia((s) => s.scr);
  const joined = useVoiceStore((s) => s.joinedKey), muted = useVoiceStore((s) => s.muted), deaf = useVoiceStore((s) => s.deafened), room_ = useRemoteVoice((s) => s.room);
  useEffect(() => { if (room_) void publish(Track.Source.Microphone, mic?.getAudioTracks()[0]); }, [mic, room_]);
  useEffect(() => { const pub = room?.localParticipant.getTrackPublication(Track.Source.Microphone); if (pub) void (muted ? pub.mute() : pub.unmute()).catch(() => undefined); }, [muted, mic, room_]);   // só silencia: o microfone escolhido continua publicado
  useEffect(() => { if (room_) void publish(Track.Source.Camera, cam?.getVideoTracks()[0]); }, [cam, room_]);
  useEffect(() => { if (room_) void publish(Track.Source.ScreenShare, scr?.getVideoTracks()[0]); }, [scr, room_]);
  useEffect(() => { host().querySelectorAll('audio').forEach((el) => { (el as HTMLAudioElement).muted = deaf; }); }, [deaf, joined, room_]);
}
export { useRemoteVoice as _useRemoteVoice };
