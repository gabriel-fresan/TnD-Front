import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardActionArea, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { useApp, countFields } from '@td/core';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';
import { CardGrid, Cover, EmptyState, PageHeader } from '../../components/ui';
import { useNewParam } from '../../hooks';
import { usePageFab } from '../../fab';

export function CreatorPage() {
  const nav = useNavigate();
  const systems = useApp((s) => s.systems), pages = useApp((s) => s.pages), meId = useApp((s) => s.meId);
  const createSystem = useApp((s) => s.createSystem);
  const [open, setOpen] = useNewParam();
  const [f, setF] = useState({ name: '', summary: '' });
  const mine = systems.filter((s) => s.authorId === meId);
  type S = typeof mine[number];
  const cols: Col<S>[] = [
    { id: 'updated', label: 'Atualizado', value: (s) => new Date(s.updatedAt).toLocaleDateString('pt-BR'), sort: (a, b) => a.updatedAt - b.updatedAt, on: true },
    { id: 'status', label: 'Situação', value: (s) => (s.published ? 'Publicado' : 'Rascunho'), sort: (a, b) => +a.published - +b.published, on: true },
    { id: 'pages', label: 'Páginas', value: (s) => pages.filter((p) => p.scope.kind === 'system' && p.scope.id === s.id).length, sort: (a, b) => pages.filter((p) => p.scope.kind === 'system' && p.scope.id === a.id).length - pages.filter((p) => p.scope.kind === 'system' && p.scope.id === b.id).length, on: true },
    { id: 'fields', label: 'Campos', value: (s) => countFields(s.template), sort: (a, b) => a.template.blocks.length - b.template.blocks.length },
    { id: 'sheets', label: 'Fichas extras', value: (s) => s.sheets?.length ?? 0, sort: (a, b) => (a.sheets?.length ?? 0) - (b.sheets?.length ?? 0) },
    { id: 'tags', label: 'Etiquetas', value: (s) => (s.tags ?? []).join(', ') || '—' },
    { id: 'name', label: 'Nome', value: () => null, sort: (a, b) => a.name.localeCompare(b.name) },
  ];
  const v = useCollection('creator-systems', mine, cols, 'updated');
  usePageFab('Novo sistema', () => setOpen(true));
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <PageHeader title="Sistemas" subtitle="Wikis, fichas e recursos — publique no Explorar" actions={mine.length > 0 ? <ViewToggle view={v} /> : undefined} />
      {mine.length === 0 ? <EmptyState title="Você ainda não criou nenhum sistema" body="Comece com uma ficha em branco e vá adicionando campos, páginas e recursos." action={<Button variant="contained" onClick={() => setOpen(true)}>Criar sistema</Button>} /> : (
        v.mode === 'list' ? <DenseList items={v.items} cols={v.cols} id={(s) => s.id} to={(s) => `/creator/${s.id}`} primary={(s) => s.name} lead={(s) => <Cover seed={s.id} height={32} sx={{ width: 32, borderRadius: 1 }} />} /> :
        <CardGrid min={280}>
          {v.items.map((s) => (
            <Card key={s.id} elevation={0}>
              <CardActionArea component={Link} to={`/creator/${s.id}`}>
                <Cover seed={s.id} height={84} />
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Typography variant="subtitle1" sx={{ flex: 1 }}>{s.name}</Typography><Chip size="small" color={s.published ? 'primary' : 'default'} label={s.published ? 'Publicado' : 'Rascunho'} /></Box>
                  <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                    <Typography variant="caption" color="text.secondary">{pages.filter((p) => p.scope.kind === 'system' && p.scope.id === s.id).length} páginas</Typography>
                    <Typography variant="caption" color="text.secondary">{countFields(s.template)} campos</Typography>
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </CardGrid>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Novo sistema</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <TextField label="Nome" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField label="Resumo" multiline minRows={2} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" disabled={!f.name.trim()} onClick={() => { const id = createSystem(f.name.trim(), f.summary); setOpen(false); setF({ name: '', summary: '' }); nav(`/creator/${id}`); }}>Criar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
