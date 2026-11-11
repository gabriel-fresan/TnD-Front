import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { create } from 'zustand';

interface Req { title: string; label: string; initial: string; resolve: (v: string | null) => void }
const useAsk = create<{ req: Req | null }>(() => ({ req: null }));

/** Pergunta um texto numa janela do app. Substitui `prompt()`, que não existe no Electron. Devolve null se cancelar. */
export const askText = (title: string, initial = '', label = 'Nome') => new Promise<string | null>((resolve) => {
  useAsk.getState().req?.resolve(null);
  useAsk.setState({ req: { title, label, initial, resolve } });
});

export function AskHost() {
  const req = useAsk((s) => s.req);
  const [v, setV] = useState('');
  const [seen, setSeen] = useState<Req | null>(null);
  if (req !== seen) { setSeen(req); setV(req?.initial ?? ''); }
  const done = (val: string | null) => { req?.resolve(val); useAsk.setState({ req: null }); };
  return (
    <Dialog open={!!req} onClose={() => done(null)} fullWidth maxWidth="xs">
      <DialogTitle>{req?.title}</DialogTitle>
      <DialogContent sx={{ pt: '8px !important' }}><TextField autoFocus fullWidth label={req?.label} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && v.trim()) done(v.trim()); }} onFocus={(e) => e.target.select()} /></DialogContent>
      <DialogActions><Button onClick={() => done(null)}>Cancelar</Button><Button variant="contained" disabled={!v.trim()} onClick={() => done(v.trim())}>OK</Button></DialogActions>
    </Dialog>
  );
}
