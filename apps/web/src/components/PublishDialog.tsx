import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';

export interface PublishValue { summary: string; tags: string[] }
export const parseTags = (s: string) => [...new Set(s.split(',').map((t) => t.trim()).filter(Boolean))].slice(0, 8);

/** Publicar no marketplace: resumo + etiquetas (usadas pelos filtros). */
export function PublishDialog({ open, title, initial, published, onClose, onSave, onUnpublish }: { open: boolean; title: string; initial: PublishValue; published: boolean; onClose: () => void; onSave: (v: PublishValue) => void; onUnpublish: () => void }) {
  const [summary, setSummary] = useState(initial.summary), [tags, setTags] = useState(initial.tags.join(', '));
  useEffect(() => { if (open) { setSummary(initial.summary); setTags(initial.tags.join(', ')); } }, [open]);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{published ? 'Publicação' : 'Publicar no Explorar'} — {title}</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        <TextField label="Resumo" multiline minRows={2} value={summary} onChange={(e) => setSummary(e.target.value)} helperText="Aparece no card do Explorar" />
        <TextField label="Etiquetas" value={tags} onChange={(e) => setTags(e.target.value)} helperText="Separadas por vírgula — ex.: Masmorra, Interior, Fantasia" />
        <Typography variant="caption" color="text.secondary">Qualquer pessoa poderá ver e copiar para a própria biblioteca. Sua versão original continua só sua.</Typography>
      </Stack></DialogContent>
      <DialogActions>{published && <Button color="error" onClick={() => { onUnpublish(); onClose(); }}>Despublicar</Button>}<Button onClick={onClose}>Cancelar</Button><Button variant="contained" onClick={() => { onSave({ summary: summary.trim(), tags: parseTags(tags) }); onClose(); }}>{published ? 'Salvar' : 'Publicar'}</Button></DialogActions>
    </Dialog>
  );
}
