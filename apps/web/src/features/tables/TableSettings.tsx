import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Box, Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { Table, can, useApp } from '@td/core';
import { UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';

export function TableSettings({ table }: { table: Table }) {
  const { c } = useM3();
  const users = useApp((s) => s.users), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId);
  const { inviteUser, setTableSystem } = useApp.getState();
  const manage = can(table, meId, 'table.manage'), invite = can(table, meId, 'members.invite');
  const candidates = useMemo(() => users.filter((u) => !table.members.some((m) => m.userId === u.id) && !table.invites.some((i) => i.userId === u.id)), [users, table]);
  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5">Configurações da mesa</Typography>
      {manage && (
        <Paper elevation={0} sx={{ p: 2.5 }}>
          <Typography variant="overline" color="text.secondary">Sistema</Typography>
          <TextField select size="small" fullWidth sx={{ mt: 1 }} value={table.systemId ?? ''} onChange={(e) => setTableSystem(table.id, e.target.value || null)} label="Sistema">
            <MenuItem value="">(nenhum)</MenuItem>{systems.filter((s) => s.published).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
          {table.systemId && <Button component={Link} to={`/systems/${table.systemId}`} size="small" sx={{ mt: 1 }}>Ver sistema, ficha e presets</Button>}
        </Paper>
      )}
      {invite && (
        <Paper elevation={0} sx={{ p: 2.5, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer, borderColor: 'transparent' }}>
          <Typography variant="overline">Convidar pessoas</Typography>
          <Typography variant="h5" sx={{ letterSpacing: 4, my: 1 }}>{table.inviteCode}</Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {candidates.map((u) => <Chip key={u.id} avatar={<UserAvatar id={u.id} size={24} />} label={`Convidar ${u.name}`} onClick={() => inviteUser(table.id, u.id)} />)}
            {candidates.length === 0 && <Typography variant="caption">Todos os usuários conhecidos já foram convidados.</Typography>}
          </Stack>
          {table.invites.length > 0 && <Box sx={{ mt: 2 }}><Typography variant="caption">Pendentes: {table.invites.map((i) => users.find((u) => u.id === i.userId)?.name).join(', ')}</Typography></Box>}
        </Paper>
      )}
    </Stack>
  );
}
