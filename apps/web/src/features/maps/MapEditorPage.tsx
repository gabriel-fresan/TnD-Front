import { useParams } from 'react-router-dom';
import { Alert, Box, InputBase, MenuItem, Stack, TextField } from '@mui/material';
import { useApp } from '@td/core';
import { PageHeader } from '../../components/ui';
import { MapWorkbench } from '../session/MapWorkbench';

export function MapEditorPage() {
  const { id = '' } = useParams();
  const meId = useApp((s) => s.meId), m = useApp((s) => s.savedMaps.find((x) => x.id === id)), systems = useApp((s) => s.systems);
  const update = useApp((s) => s.updateLibraryMap);
  if (!m || m.ownerId !== meId) return <Alert severity="warning">Mapa não encontrado.</Alert>;
  const system = systems.find((s) => s.id === m.systemId);
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader back title={m.name} subtitle="Editor de mapa da biblioteca" actions={
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <InputBase value={m.name} onChange={(e) => update(m.id, { name: e.target.value })} inputProps={{ 'aria-label': 'nome do mapa' }} sx={{ px: 1.5, height: 40, borderRadius: 2, border: 1, borderColor: 'divider' }} />
          <TextField select size="small" label="Sistema" value={m.systemId ?? ''} onChange={(e) => update(m.id, { systemId: e.target.value || null })} sx={{ minWidth: 200 }}><MenuItem value="">(nenhum)</MenuItem>{systems.filter((s) => s.published || s.authorId === meId).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}</TextField>
        </Stack>} />
      <MapWorkbench fill mapId={`lib/${m.id}`} canTokens canEdit system={system} />
    </Box>
  );
}
