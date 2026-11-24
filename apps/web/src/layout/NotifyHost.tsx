import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Snackbar } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { conversationTitle, onRemoteEvent, useApp } from '@td/core';

/** Aviso de mensagem nova (som suave + notificação do sistema com o app em segundo plano + aviso dentro do app). */
let ctx: AudioContext | null = null;
function ping() {
  try {
    ctx ??= new AudioContext(); void ctx.resume();
    const t = ctx.currentTime;
    for (const [hz, at] of [[880, 0], [1318.5, 0.11]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.12, t + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.32);
      o.connect(g); g.connect(ctx.destination); o.start(t + at); o.stop(t + at + 0.35);
    }
  } catch { /* sem áudio */ }
}

export function NotifyHost() {
  const nav = useNavigate(), loc = useLocation();
  const here = useRef(loc.pathname + loc.search); here.current = loc.pathname + loc.search;
  const [toast, setToast] = useState<{ title: string; text: string; to: string } | null>(null);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'default' && !localStorage.getItem('td-notify-asked')) setAsk(true); } catch { /* ignora */ }
    return onRemoteEvent((e) => {
      if (e.type !== 'message.new') return;
      const s = useApp.getState(), m = ((e as { message?: Record<string, unknown> }).message ?? e) as { authorId?: string; conversationId?: string; text?: string };
      if (!m.authorId || m.authorId === s.meId || !m.conversationId) return;
      const conv = s.conversations.find((c) => c.id === m.conversationId);
      const author = s.users.find((u) => u.id === m.authorId), who = author?.displayName || author?.name || 'Alguém';
      const tableId = conv?.tableId ?? (m.conversationId.startsWith('table:') ? m.conversationId.slice(6) : m.conversationId.startsWith('ch:') ? m.conversationId.split(':')[1] : null);
      const table = tableId ? s.tables.find((t) => t.id === tableId) : undefined;
      const title = conv && conv.kind !== 'table' ? conversationTitle(conv, s.users, s.meId) : table?.name ?? 'Mensagem';
      const to = conv && conv.kind !== 'table' ? `/social?c=${conv.id}` : table ? `/tables/${table.id}` : '/social';
      const viewing = !document.hidden && (here.current.includes(m.conversationId) || (tableId && here.current.startsWith(`/tables/${tableId}`) && !conv?.kind?.match(/dm|group/)));
      if (viewing) return;   // já está olhando a conversa
      const text = String(m.text ?? '').replace(/\s+/g, ' ').slice(0, 120) || 'Enviou um anexo';
      ping();
      if (document.hidden) { try { if (Notification.permission === 'granted') { const n = new Notification(`${who} · ${title}`, { body: text, tag: m.conversationId }); n.onclick = () => { window.focus(); nav(to); }; } } catch { /* ignora */ } }
      else setToast({ title: `${who} · ${title}`, text, to });
    });
  }, [nav]);
  return (
    <>
      <Snackbar open={!!toast} onClose={() => setToast(null)} autoHideDuration={6000} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity="info" icon={false} onClose={() => setToast(null)} action={<Button color="inherit" size="small" onClick={() => { if (toast) nav(toast.to); setToast(null); }}>Abrir</Button>}><strong>{toast?.title}</strong><br />{toast?.text}</Alert>
      </Snackbar>
      <Snackbar open={ask} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
        <Alert severity="info" action={<>
          <Button color="inherit" size="small" onClick={() => { try { localStorage.setItem('td-notify-asked', '1'); void Notification.requestPermission(); } catch { /* ignora */ } setAsk(false); }}>Ativar</Button>
          <Button color="inherit" size="small" onClick={() => { try { localStorage.setItem('td-notify-asked', '1'); } catch { /* ignora */ } setAsk(false); }}>Agora não</Button>
        </>}>Quer receber notificações de mensagens novas?</Alert>
      </Snackbar>
    </>
  );
}
