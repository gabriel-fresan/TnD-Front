import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardActionArea, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Delete from '@mui/icons-material/DeleteOutline';
import Public from '@mui/icons-material/PublicOutlined';
import { PublishDialog } from '../../components/PublishDialog';
import { SheetTemplate, useApp, countFields } from '@td/core';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';
import { CardGrid, EmptyState, PageHeader } from '../../components/ui';
import { SheetThumb } from '../../components/SheetThumb';
import { usePageFab } from '../../fab';
import { useM3 } from '../../theme';

export function Preview({ template }: { template: SheetTemplate }) { return <SheetThumb template={template} />; }

/** Criar → Fichas: fichas avulsas (sem sistema) e as fichas dos seus sistemas. */
export function SheetsPage() {
  const nav = useNavigate();
  const meId = useApp((s) => s.meId), systems = useApp((s) => s.systems), saved = useApp((s) => s.savedSheets);
  const { createSystem, createSheet, deleteSheet, updateSheet } = useApp.getState(); const [pub, setPub] = useState<string | null>(null); const pubSheet = saved.find((x) => x.id === pub);
  const mine = systems.filter((s) => s.authorId === meId), standalone = saved.filter((x) => x.ownerId === meId);
  const [dlg, setDlg] = useState(false); const [f, setF] = useState({ name: '', where: 'standalone' as 'standalone' | 'system', from: '' });
  type Row = { id: string; name: string; kind: 'Avulsa' | 'Sistema'; fields: number; at: number; state: string; to: string; template: SheetTemplate };
  const rows: Row[] = [
    ...standalone.map((x): Row => ({ id: x.id, name: x.name, kind: 'Avulsa', fields: countFields(x.template), at: x.updatedAt, state: x.published ? 'Publicada' : 'Privada', to: `/sheets/${x.id}`, template: x.template })),
    ...mine.map((s): Row => ({ id: s.id, name: `Ficha de ${s.name}`, kind: 'Sistema', fields: countFields(s.template), at: s.updatedAt, state: s.published ? 'Publicada' : 'Rascunho', to: `/creator/${s.id}`, template: s.template })),
  ];
  const cols: Col<Row>[] = [
    { id: 'kind', label: 'Origem', value: (r) => r.kind, sort: (a, b) => a.kind.localeCompare(b.kind), on: true },
    { id: 'fields', label: 'Campos', value: (r) => r.fields, sort: (a, b) => a.fields - b.fields, on: true },
    { id: 'at', label: 'Atualizada', value: (r) => new Date(r.at).toLocaleDateString('pt-BR'), sort: (a, b) => a.at - b.at, on: true },
    { id: 'state', label: 'Situação', value: (r) => r.state, sort: (a, b) => a.state.localeCompare(b.state) },
    { id: 'name', label: 'Nome', value: () => null, sort: (a, b) => a.name.localeCompare(b.name) },
  ];
  const v = useCollection('creator-sheets', rows, cols, 'at');
  usePageFab('Nova ficha', () => setDlg(true));
  const create = () => {
    const id = f.where === 'standalone' ? createSheet(f.name, f.from || null) : createSystem(f.name.trim(), '');
    setDlg(false); setF({ name: '', where: 'standalone', from: '' }); nav(f.where === 'standalone' ? `/sheets/${id}` : `/creator/${id}`);
  };
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <PageHeader title="Fichas" subtitle="Modelos de ficha avulsos ou de um sistema" actions={rows.length > 0 ? <ViewToggle view={v} /> : undefined} />
      {standalone.length + mine.length === 0 ? <EmptyState title="Nenhuma ficha ainda" body="Crie uma ficha avulsa ou uma que nasce dentro de um sistema." action={<Button variant="contained" onClick={() => setDlg(true)}>Nova ficha</Button>} /> : (
        v.mode === 'list' ? <DenseList items={v.items} cols={v.cols} id={(r) => r.id} to={(r) => r.to} primary={(r) => r.name} /> :
        <CardGrid min={280}>
          {standalone.map((x) => (
            <Card key={x.id} elevation={0}>
              <CardActionArea component={Link} to={`/sheets/${x.id}`}>
                <Preview template={x.template} />
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="subtitle1" sx={{ flex: 1 }} noWrap>{x.name}</Typography><Chip size="small" label="Avulsa" /></Stack>
                  <Typography variant="caption" color="text.secondary">{countFields(x.template)} campos · {new Date(x.updatedAt).toLocaleDateString('pt-BR')}</Typography>
                </CardContent>
              </CardActionArea>
              <Stack direction="row" sx={{ px: 1, pb: 1, justifyContent: 'space-between' }}><Button size="small" startIcon={<Public />} onClick={() => setPub(x.id)}>{x.published ? 'Publicada' : 'Publicar'}</Button><IconButton size="small" aria-label={`excluir ${x.name}`} onClick={() => { if (confirm(`Excluir “${x.name}”?`)) deleteSheet(x.id); }}><Delete fontSize="small" /></IconButton></Stack>
            </Card>
          ))}
          {mine.map((s) => (
            <Card key={s.id} elevation={0}>
              <CardActionArea component={Link} to={`/creator/${s.id}`}>
                <Preview template={s.template} />
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="subtitle1" sx={{ flex: 1 }} noWrap>Ficha de {s.name}</Typography><Chip size="small" variant="outlined" label="Sistema" /></Stack>
                  <Typography variant="caption" color="text.secondary">{countFields(s.template)} campos{(s.sheets?.length ?? 0) > 0 ? ` · +${s.sheets!.length} ficha${s.sheets!.length > 1 ? 's' : ''}` : ''} · {new Date(s.updatedAt).toLocaleDateString('pt-BR')} · {s.published ? 'publicada' : 'rascunho'}</Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </CardGrid>
      )}
      {pubSheet && <PublishDialog open title={pubSheet.name} published={!!pubSheet.published} initial={{ summary: pubSheet.summary ?? '', tags: pubSheet.tags ?? [] }} onClose={() => setPub(null)} onSave={(v) => updateSheet(pubSheet.id, { ...v, published: true })} onUnpublish={() => updateSheet(pubSheet.id, { published: false })} />}
      <Dialog open={dlg} onClose={() => setDlg(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nova ficha</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <TextField autoFocus fullWidth label="Nome" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <ToggleButtonGroup exclusive size="small" value={f.where} onChange={(_, v) => v && setF({ ...f, where: v })}><ToggleButton value="standalone">Ficha avulsa</ToggleButton><ToggleButton value="system">Dentro de um novo sistema</ToggleButton></ToggleButtonGroup>
          {f.where === 'standalone'
            ? <TextField select label="Começar a partir de" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} helperText="A cópia é independente do sistema."><MenuItem value="">Ficha em branco</MenuItem>{systems.filter((s) => s.published || s.authorId === meId).map((s) => <MenuItem key={s.id} value={s.id}>Ficha de {s.name}</MenuItem>)}</TextField>
            : <Typography variant="caption" color="text.secondary">Cria um sistema com esse nome e uma ficha em branco.</Typography>}
        </DialogContent>
        <DialogActions><Button onClick={() => setDlg(false)}>Cancelar</Button><Button variant="contained" disabled={!f.name.trim()} onClick={create}>Criar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
