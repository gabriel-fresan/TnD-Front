import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, InputBase, MenuItem, Paper, TextField } from '@mui/material';
import { characterSheets, useApp } from '@td/core';
import { Chip, Stack, Typography } from '@mui/material';
import { Empty, Monogram, PageHeader } from '../../components/ui';
import { SheetView } from '../../components/SheetView';

/** Corpo da ficha de um personagem (tipo/expansões + blocos). Usado na página do personagem e na gaveta do mapa. */
export function CharacterSheetBody({ id }: { id: string }) {
  const chars = useApp((s) => s.characters), systems = useApp((s) => s.systems), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId);
  const { setCharacterValue, setCharacterText } = useApp.getState();
  const c = chars.find((x) => x.id === id);
  if (!c) return null;
  const table = tables.find((t) => t.id === c.tableId);
  const canEdit = c.ownerId === meId || table?.gmId === meId;
  const system = systems.find((s) => s.id === (table?.systemId ?? c.systemId));
  const sheets = useApp.getState().savedSheets.filter((x) => x.ownerId === meId);
  const sheet = !system ? useApp.getState().savedSheets.find((x) => x.id === c.sheetId) : undefined;
  return (
    <>
        {sheet && <SheetView template={sheet.template} values={c.values} readOnly={!canEdit} texts={c.texts} onText={(iid, t) => setCharacterText(c.id, iid, t)} canEditLocked={c.ownerId === meId} onChange={(k, v) => setCharacterValue(c.id, k, v)} />}
        {!system && canEdit && <TextField select size="small" label="Ficha avulsa" value={c.sheetId ?? ''} onChange={(e) => useApp.getState().setCharacterSheet(c.id, e.target.value || null)} sx={{ mt: sheet ? 2 : 0, minWidth: 240 }}><MenuItem value="">(nenhuma)</MenuItem>{sheets.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>}
        {system && (system.sheets?.length ?? 0) > 0 && canEdit && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            {system.sheets!.some((x) => x.kind === 'type') && <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}><Typography variant="caption" color="text.secondary">Tipo de ficha</Typography><Chip label="Principal" color={!c.variantId ? 'primary' : 'default'} onClick={() => useApp.getState().setCharacterVariant(c.id, null)} />{system.sheets!.filter((x) => x.kind === 'type').map((x) => <Chip key={x.id} label={x.name} color={c.variantId === x.id ? 'primary' : 'default'} onClick={() => useApp.getState().setCharacterVariant(c.id, x.id)} />)}</Stack>}
            {system.sheets!.some((x) => x.kind === 'expansion') && <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}><Typography variant="caption" color="text.secondary">Expansões</Typography>{system.sheets!.filter((x) => x.kind === 'expansion').map((x) => <Chip key={x.id} label={x.name} variant={(c.expansionIds ?? []).includes(x.id) ? 'filled' : 'outlined'} color={(c.expansionIds ?? []).includes(x.id) ? 'primary' : 'default'} onClick={() => useApp.getState().toggleCharacterExpansion(c.id, x.id)} />)}</Stack>}
          </Stack>)}
        {system ? <Stack spacing={3}>{characterSheets(system, c).map((r) => <Box key={r.id}>{r.kind === 'expansion' && <Typography variant="overline" color="text.secondary">{r.name}</Typography>}<SheetView template={r.template} values={c.values} readOnly={!canEdit} texts={c.texts} onText={(iid, t) => setCharacterText(c.id, iid, t)} canEditLocked={table?.gmId === meId || system.authorId === meId} onChange={(k, v) => setCharacterValue(c.id, k, v)} /></Box>)}</Stack>
          : !sheet && <Alert severity="info" sx={{ mb: 2 }}>Este personagem não tem sistema. Escolha uma ficha avulsa abaixo ou vincule-o a uma mesa com sistema.</Alert>}
    </>
  );
}

export function CharacterPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const chars = useApp((s) => s.characters), systems = useApp((s) => s.systems), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId);
  const { setCharacterValue, renameCharacter, deleteCharacter, setCharacterText } = useApp.getState();
  const c = chars.find((x) => x.id === id);
  if (!c) return <Empty>Personagem não encontrado.</Empty>;
  const table = tables.find((t) => t.id === c.tableId);
  const canEdit = c.ownerId === meId || table?.gmId === meId;
  const system = systems.find((s) => s.id === (table?.systemId ?? c.systemId));
  const sheets = useApp.getState().savedSheets.filter((x) => x.ownerId === meId);
  const sheet = !system ? useApp.getState().savedSheets.find((x) => x.id === c.sheetId) : undefined;
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <PageHeader back title={c.name} subtitle={`${c.kind === 'pc' ? 'Personagem' : c.kind === 'npc' ? 'NPC' : 'Monstro'} · ${table?.name ?? 'Avulso'} · ${system?.name ?? 'sem sistema'}`}
        actions={canEdit && <Button color="error" onClick={() => { deleteCharacter(c.id); nav(-1); }}>Excluir</Button>} />
      <Paper elevation={0} sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
          <Monogram seed={c.id} label={c.name} size={64} />
          <InputBase value={c.name} readOnly={!canEdit} onChange={(e) => renameCharacter(c.id, e.target.value)} inputProps={{ 'aria-label': 'nome' }} sx={{ fontSize: 28, flex: 1 }} />
        </Box>
        <CharacterSheetBody id={c.id} />
      </Paper>
    </Box>
  );
}
