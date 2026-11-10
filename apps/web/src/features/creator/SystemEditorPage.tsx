import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, MenuItem, Paper, Stack, Switch, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Delete from '@mui/icons-material/DeleteOutline';
import { SystemSheet } from '@td/core';
import { useApp } from '@td/core';
import { Empty, PageHeader } from '../../components/ui';
import { WikiWorkspace } from '../wiki/WikiWorkspace';
import { SheetEditor } from '../../components/SheetEditor';
import { AssetGrid } from '../../components/Assets';
import { LibraryManager } from '../../components/LibraryManager';

export function SystemEditorPage() {
  const { id = '' } = useParams();
  const systems = useApp((s) => s.systems), meId = useApp((s) => s.meId);
  const updateSystem = useApp((s) => s.updateSystem);
  const [tab, setTab] = useState(2);
  const [sh, setSh] = useState('main');
  const [add, setAdd] = useState<{ name: string; kind: SystemSheet['kind']; from: string } | null>(null);
  const { addAsset, removeAsset, addSystemSheet, updateSystemSheet, deleteSystemSheet } = useApp.getState();
  const s = systems.find((x) => x.id === id);
  if (!s) return <Empty>Sistema não encontrado.</Empty>;
  if (s.authorId !== meId) return <Alert severity="warning">Apenas o autor pode editar este sistema.</Alert>;
  return (
    <>
      <PageHeader back title={s.name} subtitle="Editor de sistema" actions={<FormControlLabel control={<Switch checked={s.published} onChange={(e) => updateSystem(s.id, { published: e.target.checked })} />} label="Publicado" />} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Informações" /><Tab label="Wiki" /><Tab label="Ficha" /><Tab label="Recursos do mapa" /><Tab label="Emojis e sons" /></Tabs>
      {tab === 0 && <Paper elevation={0} sx={{ p: 3, maxWidth: 560, borderRadius: 3 }}><Stack spacing={2}>
        <TextField label="Nome" value={s.name} onChange={(e) => updateSystem(s.id, { name: e.target.value })} />
        <TextField label="Etiquetas (Explorar)" value={(s.tags ?? []).join(', ')} onChange={(e) => updateSystem(s.id, { tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8) })} helperText="Separadas por vírgula — usadas nos filtros do marketplace" />
        <TextField label="Resumo" multiline minRows={3} value={s.summary} onChange={(e) => updateSystem(s.id, { summary: e.target.value })} />
      </Stack></Paper>}
      {tab === 1 && <WikiWorkspace explorer scope={{ kind: 'system', id: s.id }} />}
      {tab === 2 && <>
        <Paper elevation={0} sx={{ p: 1.5, mb: 2, borderRadius: 3 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
            <Chip label="Ficha principal" color={sh === 'main' ? 'primary' : 'default'} onClick={() => setSh('main')} />
            {(s.sheets ?? []).map((x) => <Chip key={x.id} label={x.name} variant={x.kind === 'expansion' ? 'outlined' : 'filled'} color={sh === x.id ? 'primary' : 'default'} onClick={() => setSh(x.id)} icon={<Typography variant="caption" sx={{ pl: 1 }}>{x.kind === 'type' ? 'Tipo' : 'Expansão'}</Typography>} />)}
            <Button size="small" onClick={() => setAdd({ name: '', kind: 'type', from: '' })}>+ Nova ficha</Button>
          </Stack>
          {sh !== 'main' && (() => { const x = (s.sheets ?? []).find((y) => y.id === sh); return x && (
            <Stack direction="row" spacing={1.5} sx={{ mt: 1.5, alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
              <TextField size="small" label="Nome" value={x.name} onChange={(e) => updateSystemSheet(s.id, x.id, { name: e.target.value })} />
              <ToggleButtonGroup exclusive size="small" value={x.kind} onChange={(_, v) => v && updateSystemSheet(s.id, x.id, { kind: v })}><ToggleButton value="type">Tipo (substitui a principal)</ToggleButton><ToggleButton value="expansion">Expansão (soma à ficha)</ToggleButton></ToggleButtonGroup>
              <IconButton aria-label="excluir ficha" onClick={() => { if (confirm(`Excluir “${x.name}”?`)) { deleteSystemSheet(s.id, x.id); setSh('main'); } }}><Delete /></IconButton>
            </Stack>); })()}
        </Paper>
        <SheetEditor key={s.id + sh} system={s} sheetId={sh === 'main' ? undefined : sh} />
        <Dialog open={!!add} onClose={() => setAdd(null)} fullWidth maxWidth="xs">
          <DialogTitle>Nova ficha do sistema</DialogTitle>
          <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
            <TextField autoFocus label="Nome" value={add?.name ?? ''} onChange={(e) => add && setAdd({ ...add, name: e.target.value })} />
            <ToggleButtonGroup exclusive size="small" value={add?.kind} onChange={(_, v) => v && add && setAdd({ ...add, kind: v })}><ToggleButton value="type">Tipo</ToggleButton><ToggleButton value="expansion">Expansão</ToggleButton></ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary">{add?.kind === 'type' ? 'Um tipo substitui a ficha principal para quem o escolher (ex.: NPC, monstro, veículo).' : 'Uma expansão é somada à ficha do personagem quando ativada (ex.: grimório, classe, módulo).'}</Typography>
            <TextField select label="Começar a partir de" value={add?.from ?? ''} onChange={(e) => add && setAdd({ ...add, from: e.target.value })}><MenuItem value="">Em branco</MenuItem><MenuItem value="main">Ficha principal</MenuItem>{(s.sheets ?? []).map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>
          </DialogContent>
          <DialogActions><Button onClick={() => setAdd(null)}>Cancelar</Button><Button variant="contained" disabled={!add?.name.trim()} onClick={() => { if (add) { setSh(addSystemSheet(s.id, add.name, add.kind, add.from || null)); setAdd(null); } }}>Criar</Button></DialogActions>
        </Dialog>
      </>}
      {tab === 4 && <LibraryManager target={{ kind: 'system', id: s.id }} items={s.library} canEdit intro="Emojis para o chat e sons para o soundboard das chamadas, disponíveis para toda mesa que usar este sistema." />}
      {tab === 3 && <AssetGrid assets={s.assets} onAdd={(a) => addAsset({ kind: 'system', id: s.id }, a)} onRemove={(aid) => removeAsset({ kind: 'system', id: s.id }, aid)} />}
    </>
  );
}
