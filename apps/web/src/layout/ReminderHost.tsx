import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Snackbar } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { dueReminders, useApp, usePrefs } from '@td/core';

/** Lembretes de sessão: aviso dentro do app e, se o navegador permitir, notificação do sistema. Roda enquanto o app está aberto. */
export function ReminderHost() {
  const nav = useNavigate();
  const events = useApp((s) => s.events), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId), on = usePrefs((s) => s.reminders);
  const seen = useRef(new Set<string>());
  const [msg, setMsg] = useState<{ text: string; to: string } | null>(null);
  useEffect(() => {
    if (!on) return;
    const tick = () => {
      for (const r of dueReminders(events, tables, meId, Date.now())) {
        const k = `${r.ev.id}:${r.occ}:${meId}`; if (seen.current.has(k)) continue; seen.current.add(k);
        const text = r.minutes <= 0 ? `${r.ev.title} está começando` : `${r.ev.title} começa em ${r.minutes} min`;
        setMsg({ text, to: `/tables/${r.ev.tableId}/${r.ev.channelId ?? ''}` });
        try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('T&D', { body: text }); } catch { /* ignora */ }
      }
    };
    tick(); const id = setInterval(tick, 30000); return () => clearInterval(id);
  }, [events, tables, meId, on]);
  return (
    <Snackbar open={!!msg} onClose={() => setMsg(null)} autoHideDuration={15000} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
      <Alert severity="info" onClose={() => setMsg(null)} action={<Button color="inherit" size="small" onClick={() => { if (msg) nav(msg.to); setMsg(null); }}>Abrir</Button>}>{msg?.text}</Alert>
    </Snackbar>
  );
}
