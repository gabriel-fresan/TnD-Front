import { useParams } from 'react-router-dom';
import { Alert, Box, InputBase } from '@mui/material';
import { useApp } from '@td/core';
import { PageHeader } from '../../components/ui';
import { SheetEditor } from '../../components/SheetEditor';

/** Editor de uma ficha avulsa (sem sistema). */
export function SheetEditorPage() {
  const { id = '' } = useParams();
  const meId = useApp((s) => s.meId), sh = useApp((s) => s.savedSheets.find((x) => x.id === id)), update = useApp((s) => s.updateSheet);
  if (!sh || sh.ownerId !== meId) return <Alert severity="warning">Ficha não encontrada.</Alert>;
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <PageHeader back title={sh.name} subtitle="Editor de ficha avulsa" actions={<InputBase value={sh.name} onChange={(e) => update(sh.id, { name: e.target.value })} inputProps={{ 'aria-label': 'nome da ficha' }} sx={{ px: 1.5, height: 40, borderRadius: 2, border: 1, borderColor: 'divider' }} />} />
      <SheetEditor key={sh.id} standalone={sh} />
    </Box>
  );
}
