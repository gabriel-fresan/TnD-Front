import { useEffect, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { describeRejection, onRejected } from '@td/core';

/** Quando o servidor recusa uma mudança, mostra o motivo (antes ela só sumia). */
export function SyncNotice() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => onRejected((r) => setMsg(describeRejection(r))), []);
  return (
    <Snackbar open={!!msg} onClose={() => setMsg(null)} autoHideDuration={12000} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert severity="warning" variant="filled" onClose={() => setMsg(null)} role="alert">{msg}</Alert>
    </Snackbar>
  );
}
