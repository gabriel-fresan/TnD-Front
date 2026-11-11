import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardActionArea, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Character, System, useApp, templateFields } from '@td/core';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';
import { CardGrid, EmptyState, Monogram, PageHeader } from '../../components/ui';
import { useM3 } from '../../theme';
import { useNewParam } from '../../hooks';
import { usePageFab } from '../../fab';

/** Até 3 números da ficha (ex.: PV, CA) para o resumo do card. */
export function topStats(c: Character, system?: System) {
  if (!system) return [];
  return templateFields(system.template).flatMap((b) => (b.type === 'number' && c.values[b.key] !== undefined && c.values[b.key] !== '' ? [{ label: b.label, value: c.values[b.key] as number }] : [])).slice(0, 3);
}

export function CharactersPage() {
  const nav = useNavigate();
  const { accent } = useM3();
  const chars = useApp((s) => s.characters), tables = useApp((s) => s.tables), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId);
  const createCharacter = useApp((s) => s.createCharacter);
  usePageFab('Novo personagem', () => setOpen(true));
  const mine = useMemo(() => chars.filter((c) => c.ownerId === meId && c.kind === 'pc'), [chars, meId]);
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useNewParam();
  const [f, setF] = useState({ name: '', tableId: '', systemId: '', sheet: '' });
  const savedSheets = useApp((s) => s.savedSheets);
  const myTables = tables.filter((t) => t.members.some((m) => m.userId === meId));
  const shown = mine.filter((c) => filter === 'all' || (filter === 'free' ? !c.tableId : c.tableId === filter));
  type C = typeof shown[number];
  const sysOf = (c: C) => systems.find((s) => s.id === (tables.find((t) => t.id === c.tableId)?.systemId ?? c.systemId));
  const cols: Col<C>[] = [
    { id: 'table', label: 'Mesa', value: (c) => tables.find((t) => t.id === c.tableId)?.name ?? 'Avulso', sort: (a, b) => (tables.find((t) => t.id === a.tableId)?.name ?? '').localeCompare(tables.find((t) => t.id === b.tableId)?.name ?? ''), on: true },
    { id: 'system', label: 'Sistema', value: (c) => sysOf(c)?.name ?? '—', sort: (a, b) => (sysOf(a)?.name ?? '').localeCompare(sysOf(b)?.name ?? ''), on: true },
    { id: 'stats', label: 'Números da ficha', value: (c) => topStats(c, sysOf(c)).map((x) => `${x.label} ${x.value}`).join(' · ') || '—' },
    { id: 'at', label: 'Atualizado', value: (c) => new Date(c.updatedAt).toLocaleDateString('pt-BR'), sort: (a, b) => a.updatedAt - b.updatedAt, on: true },
    { id: 'name', label: 'Nome', value: () => null, sort: (a, b) => a.name.localeCompare(b.name) },
  ];
  const v = useCollection('creator-characters', shown, cols, 'at');
  const tableSys = f.tableId ? tables.find((t) => t.id === f.tableId)?.systemId ?? '' : f.systemId;
  const sysPick = systems.find((x) => x.id === tableSys);
  const variants = (sysPick?.sheets ?? []).filter((x) => x.kind === 'type');
  const loose = savedSheets.filter((x) => x.ownerId === meId || x.published);
  const nf = (t: Parameters<typeof templateFields>[0]) => templateFields(t).length;
  return (
    <>
      <PageHeader title="Personagens" subtitle="Avulsos ou vinculados a uma mesa" actions={mine.length > 0 ? <ViewToggle view={v} /> : undefined} />
      <Stack direction="row" spacing={1} sx={{ mb: 3, overflowX: 'auto', pb: 0.5 }}>
        {[['all', 'Todos'], ['free', 'Avulsos'], ...myTables.map((t) => [t.id, t.name])].map(([k, l]) => <Chip key={k} label={l} clickable variant={filter === k ? 'filled' : 'outlined'} color={filter === k ? 'primary' : 'default'} onClick={() => setFilter(k)} />)}
      </Stack>
      {shown.length === 0 ? <EmptyState title="Nenhum personagem" action={<Button variant="contained" onClick={() => setOpen(true)}>Criar personagem</Button>} /> : (
        v.mode === 'list' ? <DenseList items={v.items} cols={v.cols} id={(c) => c.id} to={(c) => `/characters/${c.id}`} primary={(c) => c.name} lead={(c) => <Monogram seed={c.id} label={c.name} size={32} />} /> :
        <CardGrid min={230}>
          {v.items.map((c) => {
            const sys = systems.find((s) => s.id === (tables.find((t) => t.id === c.tableId)?.systemId ?? c.systemId));
            const a = accent(c.id); const stats = topStats(c, sys);
            return (
              <Card key={c.id} elevation={0} sx={{ borderRadius: 3 }}>
                <CardActionArea component={Link} to={`/characters/${c.id}`} sx={{ p: 2.5, textAlign: 'center' }}>
                  <Box sx={{ mx: 'auto', mb: 1.5, width: 88, height: 88, borderRadius: '50%', p: '4px', background: `conic-gradient(${a.solid}, ${a.faint}, ${a.solid})` }}>
                    <Box sx={{ width: '100%', height: '100%', borderRadius: '50%', border: '4px solid', borderColor: 'background.paper', overflow: 'hidden' }}><Monogram seed={c.id} label={c.name} size={80} /></Box>
                  </Box>
                  <Typography variant="subtitle1">{c.name}</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">{tables.find((t) => t.id === c.tableId)?.name ?? 'Avulso'} · {sys?.name ?? 'sem sistema'}</Typography>
                  {stats.length > 0 && <Stack direction="row" sx={{ mt: 1.5, justifyContent: 'center' }} spacing={2}>{stats.map((s) => <Box key={s.label}><Typography variant="h6" sx={{ lineHeight: 1 }}>{s.value}</Typography><Typography variant="caption" color="text.secondary">{s.label.split(' ')[0]}</Typography></Box>)}</Stack>}
                </CardActionArea>
              </Card>
            );
          })}
        </CardGrid>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Novo personagem</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <TextField label="Nome" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField select label="Mesa" value={f.tableId} onChange={(e) => setF({ ...f, tableId: e.target.value, sheet: '' })}>
            <MenuItem value="">Avulso (sem mesa)</MenuItem>{myTables.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}
          </TextField>
          {!f.tableId && <TextField select label="Sistema" value={f.systemId} onChange={(e) => setF({ ...f, systemId: e.target.value, sheet: '' })}><MenuItem value="">(nenhum)</MenuItem>{systems.filter((s) => s.published).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}</TextField>}
          {sysPick ? (
            <TextField select label="Ficha" value={f.sheet} onChange={(e) => setF({ ...f, sheet: e.target.value })} helperText={variants.length ? 'Modelo de ficha do sistema' : 'Este sistema tem só a ficha principal'}>
              <MenuItem value="">Principal — {sysPick.name} ({nf(sysPick.template)} campos)</MenuItem>
              {variants.map((x) => <MenuItem key={x.id} value={`v:${x.id}`}>{x.name} ({nf(x.template)} campos)</MenuItem>)}
            </TextField>
          ) : (
            <TextField select label="Ficha" value={f.sheet} onChange={(e) => setF({ ...f, sheet: e.target.value })} helperText={loose.length ? 'Suas fichas e as copiadas do Explorar' : 'Nenhuma ficha disponível — crie uma em Criar › Fichas'}>
              <MenuItem value="">(nenhuma por enquanto)</MenuItem>
              {loose.map((x) => <MenuItem key={x.id} value={`s:${x.id}`}>{x.name} ({nf(x.template)} campos){x.ownerId === meId ? '' : ' · comunidade'}</MenuItem>)}
            </TextField>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" disabled={!f.name.trim()} onClick={() => { const id = createCharacter({ name: f.name.trim(), kind: 'pc', tableId: f.tableId || null, systemId: tableSys || null, variantId: f.sheet.startsWith('v:') ? f.sheet.slice(2) : null, sheetId: !sysPick && f.sheet.startsWith('s:') ? f.sheet.slice(2) : null }); setOpen(false); setF({ name: '', tableId: '', systemId: '', sheet: '' }); nav(`/characters/${id}`); }}>Criar</Button></DialogActions>
      </Dialog>
    </>
  );
}
