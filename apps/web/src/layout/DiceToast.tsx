import { useEffect, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { DICE_REVEAL_MS, onRemoteEvent, useApp } from '@td/core';

/** Aviso na tela quando outra pessoa da mesa rola dados (o resultado também entra no histórico do painel). */
export function DiceToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => onRemoteEvent((e) => {
    if (e.type !== 'dice.rolled') return;
    const s = useApp.getState(), by = String(e.userId ?? e.by ?? '');
    if (by === s.meId) return;
    const who = s.users.find((u) => u.id === by);
    const text = `${who?.displayName || who?.name || 'Alguém'} rolou ${String(e.notation ?? '')} = ${String(e.total ?? '?')}`;
    setTimeout(() => setMsg(text), DICE_REVEAL_MS);   // depois que a bandeja de quem rolou termina
  }), []);
  return (
    <Snackbar key={msg ?? ''} open={!!msg} onClose={() => setMsg(null)} autoHideDuration={5000} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
      <Alert icon={<span aria-hidden>🎲</span>} severity="info" onClose={() => setMsg(null)} role="status">{msg}</Alert>
    </Snackbar>
  );
}
