import { useRef, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Paper, Stack, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material';
import Close from '@mui/icons-material/Close';
import { AssetKind, AssetPreset, tokenSvg } from '@td/core';
import { readImage } from './image';
import { useM3 } from '../theme';

const KINDS: { v: AssetKind; l: string }[] = [{ v: 'token', l: 'Token' }, { v: 'prop', l: 'Objeto' }, { v: 'image', l: 'Imagem / mapa' }];

/** Importar uma imagem ou gerar um token com cor e iniciais. */
export function AssetDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (a: Omit<AssetPreset, 'id'>) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState(0);
  const [name, setName] = useState(''); const [kind, setKind] = useState<AssetKind>('token'); const [color, setColor] = useState('#1E5AA8');
  const [img, setImg] = useState<{ uri: string; w: number; h: number } | null>(null); const [err, setErr] = useState('');
  const reset = () => { setName(''); setImg(null); setErr(''); onClose(); };
  const pick = async (f?: File) => { if (!f) return; try { const r = await readImage(f, kind === 'image' ? 1024 : 512); setImg(r); if (!name) setName(f.name.replace(/\.[^.]+$/, '')); } catch { setErr('Não consegui ler essa imagem.'); } };
  const ok = tab === 0 ? !!img && !!name.trim() : !!name.trim();
  return (
    <Dialog open={open} onClose={reset} fullWidth maxWidth="xs">
      <DialogTitle>Novo recurso</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth"><Tab label="Importar imagem" /><Tab label="Gerar token" /></Tabs>
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField select label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as AssetKind)}>{KINDS.map((k) => <MenuItem key={k.v} value={k.v}>{k.l}</MenuItem>)}</TextField>
        {tab === 0 ? (
          <Box>
            <Button variant="outlined" onClick={() => file.current?.click()}>{img ? 'Trocar imagem' : 'Escolher imagem'}</Button>
            <input ref={file} type="file" accept="image/*" hidden aria-label="arquivo do recurso" onChange={(e) => pick(e.target.files?.[0])} />
            {img && <Box component="img" src={img.uri} alt="" sx={{ display: 'block', mt: 1.5, maxWidth: '100%', maxHeight: 140, borderRadius: 1 }} />}
            {err && <Typography color="error" variant="caption">{err}</Typography>}
          </Box>
        ) : (
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="cor do token" style={{ width: 56, height: 40, border: 0, background: 'none' }} />
            <Box component="img" src={tokenSvg(name || '?', color, kind === 'prop' ? 'square' : 'circle')} alt="" sx={{ width: 64, height: 64 }} />
          </Stack>
        )}
      </DialogContent>
      <DialogActions><Button onClick={reset}>Cancelar</Button>
        <Button variant="contained" disabled={!ok} onClick={() => { onAdd(tab === 0 ? { name: name.trim(), kind, uri: img!.uri, w: img!.w, h: img!.h } : { name: name.trim(), kind, uri: tokenSvg(name, color, kind === 'prop' ? 'square' : 'circle'), w: 96, h: 96, gen: { color, shape: kind === 'prop' ? 'square' : 'circle', text: name.trim().slice(0, 2).toUpperCase() } }); reset(); }}>Adicionar</Button></DialogActions>
    </Dialog>
  );
}

/** Grade de recursos com remoção; usada no editor do sistema. */
export function AssetGrid({ assets, onAdd, onRemove, canEdit = true }: { assets: AssetPreset[]; onAdd: (a: Omit<AssetPreset, 'id'>) => void; onRemove: (id: string) => void; canEdit?: boolean }) {
  const { c } = useM3();
  const [open, setOpen] = useState(false);
  return (
    <Box>
      {canEdit && <Button variant="contained" onClick={() => setOpen(true)} sx={{ mb: 2 }}>Adicionar recurso</Button>}
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
        {assets.map((a) => (
          <Paper key={a.id} elevation={0} sx={{ p: 1.5, textAlign: 'center', position: 'relative' }}>
            <Box component="img" src={a.uri} alt={a.name} sx={{ width: 64, height: 64, objectFit: 'contain', borderRadius: 1, bgcolor: c.surfaceContainerHighest }} />
            <Typography variant="caption" display="block" noWrap sx={{ mt: 0.5, fontWeight: 500 }}>{a.name}</Typography>
            <Typography variant="caption" color="text.secondary">{KINDS.find((k) => k.v === a.kind)?.l}</Typography>
            {canEdit && <Tooltip title="Remover"><IconButton size="small" aria-label={`remover ${a.name}`} onClick={() => onRemove(a.id)} sx={{ position: 'absolute', top: 2, right: 2 }}><Close fontSize="small" /></IconButton></Tooltip>}
          </Paper>
        ))}
      </Box>
      {assets.length === 0 && <Typography color="text.secondary">Nenhum recurso ainda. Tokens e imagens criados aqui aparecem na barra rápida de quem usa o sistema.</Typography>}
      <AssetDialog open={open} onClose={() => setOpen(false)} onAdd={onAdd} />
    </Box>
  );
}
