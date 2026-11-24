import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar, Typography } from '@mui/material';
import { api, onRemoteEvent, useApp } from '@td/core';
import { UserAvatar } from '../components/ui';
import { joinCall } from '../features/voice/callMedia';
import { markAnswering, useOutgoing, useRemoteVoice } from '../features/voice/livekit';
import { leaveCall } from '../features/voice/callMedia';
import { loopSfx } from '../features/voice/sfx';

interface Call { callId: string; conversationId: string; from: string }

/** Ligação privada recebida: toca, mostra quem está chamando e deixa atender ou recusar. */
export function IncomingCall() {
  const [call, setCall] = useState<Call | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => onRemoteEvent((e) => {
    if (e.type === 'call.incoming' && typeof e.callId === 'string') setCall({ callId: e.callId, conversationId: String(e.conversationId), from: String(e.from) });
    else if (e.type === 'call.state' && e.state !== 'ringing') setCall((c) => (c && c.callId === e.callId ? null : c));
  }), []);
  useEffect(() => {   // toque: melodia curta (sol–mi–dó) com ataque suave e eco, repetida a cada 3 s
    if (!call) return;
    let ctx: AudioContext | null = null;
    const ring = () => {
      if (!ctx) return;
      const out = ctx.createGain(); out.gain.value = 0.5;
      const echo = ctx.createDelay(); echo.delayTime.value = 0.18; const fb = ctx.createGain(); fb.gain.value = 0.3;
      out.connect(ctx.destination); out.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(ctx.destination);
      const t0 = ctx.currentTime + 0.02;
      [[784, 0], [659.25, 0.22], [523.25, 0.44], [784, 0.9], [659.25, 1.12], [523.25, 1.34]].forEach(([hz, at]) => {
        for (const [mul, vol] of [[1, 0.16], [2, 0.05]] as const) {   // fundamental + oitava: timbre de sino
          const o = ctx!.createOscillator(), g = ctx!.createGain(); o.type = 'sine'; o.frequency.value = hz * mul;
          g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.5);
          o.connect(g); g.connect(out); o.start(t0 + at); o.stop(t0 + at + 0.55);
        }
      });
    };
    try { ctx = new AudioContext(); void ctx.resume(); ring(); timer.current = window.setInterval(ring, 3000); } catch { /* sem áudio */ }
    const stop = window.setTimeout(() => setCall(null), 45000);   // o servidor marca como perdida
    return () => { if (timer.current) clearInterval(timer.current); clearTimeout(stop); void ctx?.close().catch(() => undefined); };
  }, [call]);
  if (!call) return null;
  const u = useApp.getState().users.find((x) => x.id === call.from);
  const name = u?.displayName || u?.name || 'Alguém';
  const respond = async (accept: boolean) => {
    const c = call; setCall(null);
    try { await api(`/calls/${c.callId}/respond`, { body: { accept } }); } catch { /* chamada já encerrada */ }
    if (accept) { const key = `conv/${c.conversationId}`; markAnswering(key); await joinCall(key); }
  };
  return (
    <Dialog open aria-labelledby="inc-title" maxWidth="xs" fullWidth>
      <DialogTitle id="inc-title" sx={{ textAlign: 'center' }}>Ligação de {name}</DialogTitle>
      <DialogContent sx={{ display: 'grid', justifyItems: 'center', gap: 1.5, pt: 1 }}>
        <Box sx={{ borderRadius: '50%', animation: 'tdring 1.6s ease-out infinite', '@keyframes tdring': { '0%': { boxShadow: '0 0 0 0 rgba(103,80,164,.5)' }, '100%': { boxShadow: '0 0 0 28px rgba(103,80,164,0)' } } }}><UserAvatar id={call.from} size={84} /></Box>
        <Typography color="text.secondary">Chamada de voz privada</Typography>
      </DialogContent>
      <DialogActions><Button color="error" onClick={() => void respond(false)}>Recusar</Button><Button variant="contained" onClick={() => void respond(true)}>Atender</Button></DialogActions>
    </Dialog>
  );
}

/** Quem eu liguei: toca o "discando" enquanto a outra pessoa não atende e avisa se ela recusar ou não atender. */
export function OutgoingCall() {
  const call = useOutgoing((s) => s.call), peers = useRemoteVoice((s) => s.peers);
  const [msg, setMsg] = useState<string | null>(null);
  const answered = Object.keys(peers).length > 0;   // alguém entrou na sala: acabou de tocar
  useEffect(() => {
    if (!call || answered) return;
    const stop = loopSfx('dialing');
    return stop;
  }, [call, answered]);
  useEffect(() => onRemoteEvent((e) => {
    const cur = useOutgoing.getState().call;
    if (e.type !== 'call.state' || !cur || e.callId !== cur.callId) return;
    if (e.state === 'accepted') return;
    if (e.state === 'declined' || e.state === 'missed') {
      const s = useApp.getState(), conv = s.conversations.find((c) => c.id === cur.conversationId);
      const other = conv?.memberIds.filter((id) => id !== s.meId).map((id) => s.users.find((u) => u.id === id)).find((u) => u && (!e.by || u.id === e.by)) ?? s.users.find((u) => u.id === e.by);
      const name = other?.displayName || other?.name || (conv?.kind === 'group' ? 'O grupo' : 'A pessoa');
      setMsg(e.state === 'declined' ? `${name} recusou a chamada` : `${name} não atendeu`);
      useOutgoing.setState({ call: null }); void leaveCall();
    }
  }), []);
  return (
    <Snackbar key={msg ?? ''} open={!!msg} onClose={() => setMsg(null)} autoHideDuration={6000} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
      <Alert severity="info" onClose={() => setMsg(null)} role="status">{msg}</Alert>
    </Snackbar>
  );
}
