import { useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Paper, Slider, Stack, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import PlayArrow from '@mui/icons-material/PlayArrow';
import { EMOJI_MAX_BYTES, LibItem, LibKind, SOUND_MAX_BYTES, dataBytes, normCode, useApp } from '@td/core';
import { readImage } from './image';
import { audioDuration, fileToDataUrl, playSound } from './sound';
import { useM3 } from '../theme';

type Target = { kind: 'system' | 'table' | 'user'; id: string };

function ItemDialog({ target, kind, initial, open, onClose }: { target: Target; kind: LibKind; initial?: LibItem; open: boolean; onClose: () => void }) {
  const { addLibItem, updateLibItem, removeLibItem } = useApp.getState();
  const meId = useApp((s) => s.meId), chars = useApp((s) => s.characters), tables = useApp((s) => s.tables);
  const file = useRef<HTMLInputElement>(null);
  const [f, setF] = useState<{ name: string; code: string; uri: string; glyph: string; mode: 'image' | 'glyph'; volume: number; characterId: string } | null>(null);
  const [err, setErr] = useState('');
  if (open && !f) setF({ name: initial?.name ?? '', code: initial?.code ?? '', uri: initial?.uri ?? '', glyph: initial?.glyph ?? '', mode: initial?.glyph ? 'glyph' : 'image', volume: initial?.volume ?? 0.8, characterId: initial?.characterId ?? '' });
  if (!open && f) { setF(null); setErr(''); }
  const mine = chars.filter((c) => c.ownerId === meId);
  const pick = async (file: File | undefined) => {
    if (!file || !f) return; setErr('');
    try {
      if (kind === 'emoji') { const r = await readImage(file, 128); if (dataBytes(r.uri) > EMOJI_MAX_BYTES) return setErr('Imagem muito grande (máx. ~140 KB).'); setF({ ...f, uri: r.uri, name: f.name || file.name.replace(/\.[^.]+$/, ''), code: f.code || normCode(file.name.replace(/\.[^.]+$/, '')) }); }
      else {
        if (file.size > SOUND_MAX_BYTES) return setErr('Áudio muito grande (máx. ~700 KB).');
        const uri = await fileToDataUrl(file); const d = await audioDuration(uri);
        if (d > 8) return setErr('O som deve ter no máximo 8 segundos.');
        setF({ ...f, uri, name: f.name || file.name.replace(/\.[^.]+$/, ''), code: f.code || normCode(file.name.replace(/\.[^.]+$/, '')) });
      }
    } catch (e) { setErr(e instanceof Error ? e.message : 'Arquivo inválido'); }
  };
  const valid = !!f && !!f.name.trim() && (kind === 'sound' ? !!f.uri : f.mode === 'glyph' ? !!f.glyph.trim() : !!f.uri);
  const save = () => {
    if (!f || !valid) return;
    const base = { kind, name: f.name.trim(), code: f.code.trim() || f.name, uri: kind === 'emoji' && f.mode === 'glyph' ? '' : f.uri, ...(kind === 'emoji' && f.mode === 'glyph' ? { glyph: f.glyph.trim() } : {}), ...(kind === 'sound' ? { volume: f.volume } : {}), ...(target.kind === 'user' ? { characterId: f.characterId || null } : {}) };
    if (initial) updateLibItem(target, initial.id, { name: base.name, code: base.code, ...(kind === 'sound' ? { volume: f.volume } : {}), ...(target.kind === 'user' ? { characterId: f.characterId || null } : {}) }); else addLibItem(target, base);
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{initial ? 'Editar' : 'Adicionar'} {kind === 'emoji' ? 'emoji' : 'som'}</DialogTitle>
      {f && <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        {err && <Alert severity="error">{err}</Alert>}
        {!initial && (kind === 'emoji' ? (
          <Stack spacing={1}>
            <ToggleButtonGroup exclusive size="small" value={f.mode} onChange={(_, v) => v && setF({ ...f, mode: v })}><ToggleButton value="image">Imagem</ToggleButton><ToggleButton value="glyph">Emoji de texto</ToggleButton></ToggleButtonGroup>
            {f.mode === 'glyph' ? <TextField label="Emoji" value={f.glyph} onChange={(e) => setF({ ...f, glyph: e.target.value })} placeholder="🎲" slotProps={{ htmlInput: { 'aria-label': 'glifo do emoji' } }} />
              : <Box><Button variant="outlined" onClick={() => file.current?.click()}>{f.uri ? 'Trocar imagem' : 'Escolher imagem'}</Button>{f.uri && <Box component="img" src={f.uri} alt="" sx={{ display: 'block', mt: 1, height: 64, objectFit: 'contain' }} />}</Box>}
          </Stack>
        ) : <Box><Button variant="outlined" onClick={() => file.current?.click()}>{f.uri ? 'Trocar áudio' : 'Escolher áudio'}</Button>{f.uri && <IconButton aria-label="testar som" onClick={() => playSound(f.uri, f.volume)}><PlayArrow /></IconButton>}</Box>)}
        <input ref={file} type="file" accept={kind === 'emoji' ? 'image/*' : 'audio/*'} hidden aria-label="arquivo" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        <TextField label="Nome" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, code: f.code || normCode(e.target.value) })} />
        <TextField label="Atalho" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} helperText={`Digite :${normCode(f.code || f.name) || 'atalho'}: no chat`} />
        {kind === 'sound' && <Box><Typography variant="caption" color="text.secondary">Volume {Math.round(f.volume * 100)}%</Typography><Slider size="small" min={0.1} max={1} step={0.05} value={f.volume} onChange={(_, v) => setF({ ...f, volume: v as number })} aria-label="volume" /></Box>}
        {target.kind === 'user' && (
          <TextField select label="Vale para" value={f.characterId} onChange={(e) => setF({ ...f, characterId: e.target.value })} helperText="Ligado a um personagem, só pode ser usado nas mesas onde ele está.">
            <MenuItem value="">Avulso (qualquer lugar permitido)</MenuItem>{mine.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}{c.tableId ? ` · ${tables.find((t) => t.id === c.tableId)?.name}` : ' · avulso'}</MenuItem>)}
          </TextField>
        )}
      </DialogContent>}
      <DialogActions>
        {initial && <Button color="error" onClick={() => { removeLibItem(target, initial.id); onClose(); }} sx={{ mr: 'auto' }}>Excluir</Button>}
        <Button onClick={onClose}>Cancelar</Button><Button variant="contained" disabled={!valid} onClick={save}>Salvar</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Biblioteca de emojis e sons de um sistema, mesa ou usuário. */
export function LibraryManager({ target, items, canEdit, intro }: { target: Target; items: LibItem[]; canEdit: boolean; intro?: string }) {
  const { c } = useM3();
  const chars = useApp((s) => s.characters), tables = useApp((s) => s.tables);
  const [tab, setTab] = useState<LibKind>('emoji');
  const [dlg, setDlg] = useState<{ initial?: LibItem } | null>(null);
  const list = items.filter((i) => i.kind === tab);
  return (
    <Box>
      {intro && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{intro}</Typography>}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ flex: 1 }}><Tab value="emoji" label={`Emojis (${items.filter((i) => i.kind === 'emoji').length})`} /><Tab value="sound" label={`Sons (${items.filter((i) => i.kind === 'sound').length})`} /></Tabs>
        {canEdit && <Button variant="contained" onClick={() => setDlg({})}>{tab === 'emoji' ? 'Novo emoji' : 'Novo som'}</Button>}
      </Stack>
      {!canEdit && <Alert severity="info" sx={{ mb: 2 }}>Você pode ver, mas não editar esta biblioteca.</Alert>}
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {list.map((i) => {
          const ch = i.characterId ? chars.find((x) => x.id === i.characterId) : null;
          return (
            <Paper key={i.id} elevation={0} sx={{ p: 1.5, textAlign: 'center', cursor: canEdit ? 'pointer' : 'default', '&:hover': canEdit ? { bgcolor: c.surfaceContainerHigh } : undefined }} onClick={() => canEdit && setDlg({ initial: i })}>
              <Box sx={{ height: 44, display: 'grid', placeItems: 'center', fontSize: 32 }}>
                {i.kind === 'sound' ? <Tooltip title="Tocar"><IconButton aria-label={`tocar ${i.name}`} onClick={(e) => { e.stopPropagation(); playSound(i.uri, i.volume ?? 1); }} sx={{ bgcolor: c.secondaryContainer }}><PlayArrow /></IconButton></Tooltip>
                  : i.glyph ? <span>{i.glyph}</span> : <Box component="img" src={i.uri} alt={i.name} sx={{ height: 40, width: 40, objectFit: 'contain' }} />}
              </Box>
              <Typography variant="subtitle2" noWrap sx={{ mt: 0.5 }}>{i.name}</Typography>
              <Typography variant="caption" color="text.secondary">:{i.code}:</Typography>
              {target.kind === 'user' && <Box sx={{ mt: 0.5 }}><Chip size="small" variant="outlined" label={ch ? `👤 ${ch.name}${ch.tableId ? ` · ${tables.find((t) => t.id === ch.tableId)?.name ?? ''}` : ''}` : 'Avulso'} /></Box>}
            </Paper>
          );
        })}
      </Box>
      {list.length === 0 && <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{tab === 'emoji' ? 'Nenhum emoji ainda.' : 'Nenhum som ainda.'}</Typography>}
      <ItemDialog target={target} kind={tab} initial={dlg?.initial} open={!!dlg} onClose={() => setDlg(null)} />
    </Box>
  );
}
