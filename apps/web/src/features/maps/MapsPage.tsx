import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardActionArea, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Delete from '@mui/icons-material/DeleteOutline';
import Public from '@mui/icons-material/PublicOutlined';
import { PublishDialog } from '../../components/PublishDialog';
import { normMap, useApp, useMapStore } from '@td/core';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';
import { CardGrid, Cover, EmptyState, PageHeader } from '../../components/ui';
import { usePageFab } from '../../fab';

/** Criar → Mapas: biblioteca pessoal de mapas reutilizáveis em qualquer sessão. */
export function MapsPage() {
  const nav = useNavigate();
  const meId = useApp((s) => s.meId), saved = useApp((s) => s.savedMaps), systems = useApp((s) => s.systems);
  const { createLibraryMap, deleteLibraryMap, updateLibraryMap } = useApp.getState(); const [pub, setPub] = useState<string | null>(null); const pubMap = saved.find((m) => m.id === pub);
  const maps = useMapStore((s) => s.maps);
  const mine = saved.filter((m) => m.ownerId === meId);
  const [dlg, setDlg] = useState(false); const [f, setF] = useState({ name: '', systemId: '' });
  type M = typeof mine[number];
  const cols: Col<M>[] = [
    { id: 'system', label: 'Sistema', value: (m) => systems.find((s) => s.id === m.systemId)?.name ?? '—', sort: (a, b) => (systems.find((s) => s.id === a.systemId)?.name ?? '').localeCompare(systems.find((s) => s.id === b.systemId)?.name ?? ''), on: true },
    { id: 'tokens', label: 'Tokens', value: (m) => normMap(maps[`lib/${m.id}`]).tokens.length, sort: (a, b) => normMap(maps[`lib/${a.id}`]).tokens.length - normMap(maps[`lib/${b.id}`]).tokens.length, on: true },
    { id: 'strokes', label: 'Traços', value: (m) => { const d = normMap(maps[`lib/${m.id}`]); return d.walls.length + d.strokes.length; } },
    { id: 'snap', label: 'Snap', value: (m) => (normMap(maps[`lib/${m.id}`]).bg.snap ? 'Sim' : 'Livre') },
    { id: 'at', label: 'Atualizado', value: (m) => new Date(m.updatedAt).toLocaleDateString('pt-BR'), sort: (a, b) => a.updatedAt - b.updatedAt, on: true },
    { id: 'pub', label: 'Publicado', value: (m) => (m.published ? 'Sim' : 'Não'), sort: (a, b) => +!!a.published - +!!b.published },
    { id: 'name', label: 'Nome', value: () => null, sort: (a, b) => a.name.localeCompare(b.name) },
  ];
  const v = useCollection('creator-maps', mine, cols, 'at');
  usePageFab('Novo mapa', () => setDlg(true));
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <PageHeader title="Mapas" subtitle="Monte mapas e carregue em qualquer sessão" actions={mine.length > 0 ? <ViewToggle view={v} /> : undefined} />
      {mine.length === 0 ? <EmptyState title="Nenhum mapa ainda" body="Crie um mapa aqui ou salve o de uma sessão na biblioteca." action={<Button variant="contained" onClick={() => setDlg(true)}>Novo mapa</Button>} /> : (
        v.mode === 'list' ? <DenseList items={v.items} cols={v.cols} id={(m) => m.id} to={(m) => `/maps/${m.id}`} primary={(m) => m.name} /> :
        <CardGrid min={280}>
          {v.items.map((m) => {
            const d = normMap(maps[`lib/${m.id}`]);
            return (
              <Card key={m.id} elevation={0}>
                <CardActionArea component={Link} to={`/maps/${m.id}`}>
                  <Cover seed={m.id} height={84} banner={d.bg.image ? { uri: d.bg.image.uri } : d.bg.color ? { color: d.bg.color } : undefined} />
                  <CardContent>
                    <Typography variant="subtitle1">{m.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{d.tokens.length} tokens · {d.images.length} imagens · {d.strokes.length + d.walls.length} traços{m.systemId ? ` · ${systems.find((s) => s.id === m.systemId)?.name ?? ''}` : ''}</Typography>
                  </CardContent>
                </CardActionArea>
                <Stack direction="row" sx={{ px: 1, pb: 1, justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ pl: 1 }}>{new Date(m.updatedAt).toLocaleDateString('pt-BR')}</Typography>
                  <Box sx={{ display: 'flex' }}><Button size="small" startIcon={<Public />} onClick={() => setPub(m.id)}>{m.published ? 'Publicado' : 'Publicar'}</Button>
                  <IconButton size="small" aria-label={`excluir ${m.name}`} onClick={() => { if (confirm(`Excluir “${m.name}”?`)) deleteLibraryMap(m.id); }}><Delete fontSize="small" /></IconButton></Box>
                </Stack>
              </Card>
            );
          })}
        </CardGrid>
      )}
      {pubMap && <PublishDialog open title={pubMap.name} published={!!pubMap.published} initial={{ summary: pubMap.summary ?? '', tags: pubMap.tags ?? [] }} onClose={() => setPub(null)} onSave={(v) => updateLibraryMap(pubMap.id, { ...v, published: true })} onUnpublish={() => updateLibraryMap(pubMap.id, { published: false })} />}
      <Dialog open={dlg} onClose={() => setDlg(false)} fullWidth maxWidth="xs">
        <DialogTitle>Novo mapa</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <TextField autoFocus label="Nome" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField select label="Sistema (presets de tokens)" value={f.systemId} onChange={(e) => setF({ ...f, systemId: e.target.value })}><MenuItem value="">(nenhum)</MenuItem>{systems.filter((s) => s.published || s.authorId === meId).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}</TextField>
        </DialogContent>
        <DialogActions><Button onClick={() => setDlg(false)}>Cancelar</Button><Button variant="contained" disabled={!f.name.trim()} onClick={() => { const id = createLibraryMap(f.name, f.systemId || null); setDlg(false); setF({ name: '', systemId: '' }); nav(`/maps/${id}`); }}>Criar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
