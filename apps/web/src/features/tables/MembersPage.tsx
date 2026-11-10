import { useState } from 'react';
import { Box, Button, Checkbox, Chip, FormControlLabel, IconButton, List, ListItemButton, ListItemText, Paper, Stack, Switch, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material';
import ArrowUp from '@mui/icons-material/ArrowUpward';
import ArrowDown from '@mui/icons-material/ArrowDownward';
import Lock from '@mui/icons-material/LockOutlined';
import { PERMISSIONS, Table, can, topRole, useApp, userName } from '@td/core';
import { UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';

export function Roles({ table, manage }: { table: Table; manage: boolean }) {
  const { c } = useM3();
  const { createRole, updateRole, deleteRole, moveRole } = useApp.getState();
  const [sel, setSel] = useState(table.roles[2]?.id ?? table.roles[0].id);
  const role = table.roles.find((r) => r.id === sel) ?? table.roles[0];
  const locked = !!role.locked || !manage;
  const groups = Array.from(new Set(PERMISSIONS.map((p) => p.group)));
  return (
    <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', md: 'row' }, alignItems: 'flex-start' }}>
      <Paper elevation={0} sx={{ width: { xs: '100%', md: 260 }, flexShrink: 0, p: 1 }}>
        <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>Hierarquia</Typography>
        <List dense>
          {table.roles.map((r, i) => (
            <ListItemButton key={r.id} selected={r.id === role.id} onClick={() => setSel(r.id)} sx={{ borderRadius: 1.5 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: r.color, mr: 1.5, flexShrink: 0 }} />
              <ListItemText primary={r.name} secondary={`${table.members.filter((m) => m.roleIds.includes(r.id) || (r.id === 'r-gm' && m.userId === table.gmId)).length} membros`} />
              {r.locked ? <Lock fontSize="small" /> : manage && <>
                <IconButton size="small" aria-label={`subir ${r.name}`} disabled={i <= 1} onClick={(e) => { e.stopPropagation(); moveRole(table.id, r.id, -1); }}><ArrowUp fontSize="small" /></IconButton>
                <IconButton size="small" aria-label={`descer ${r.name}`} disabled={i === table.roles.length - 1} onClick={(e) => { e.stopPropagation(); moveRole(table.id, r.id, 1); }}><ArrowDown fontSize="small" /></IconButton>
              </>}
            </ListItemButton>
          ))}
        </List>
        {manage && <Button fullWidth variant="outlined" onClick={() => setSel(useApp.getState().createRole(table.id, 'Novo cargo'))}>Novo cargo</Button>}
      </Paper>
      <Paper elevation={0} sx={{ flex: 1, p: 2.5, width: '100%' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2 }}>
          <TextField size="small" label="Nome do cargo" value={role.name} disabled={locked} onChange={(e) => updateRole(table.id, role.id, { name: e.target.value })} />
          <input type="color" value={role.color} disabled={locked} onChange={(e) => updateRole(table.id, role.id, { color: e.target.value })} aria-label="cor do cargo" style={{ width: 44, height: 40, border: 0, background: 'none' }} />
          {role.locked && <Chip size="small" icon={<Lock />} label="Dono da mesa: todas as permissões" />}
          <Box sx={{ flex: 1 }} />
          {!role.locked && manage && <Button color="error" onClick={() => { deleteRole(table.id, role.id); setSel(table.roles[2]?.id ?? table.roles[0].id); }}>Excluir cargo</Button>}
        </Stack>
        {groups.map((g) => (
          <Box key={g} sx={{ mb: 2 }}>
            <Typography variant="overline" color="text.secondary">{g}</Typography>
            {PERMISSIONS.filter((p) => p.group === g).map((p) => (
              <Box key={p.id} sx={{ display: 'flex', alignItems: 'center', py: 0.5 }}>
                <Box sx={{ flex: 1 }}><Typography variant="body2" sx={{ fontWeight: 500 }}>{p.label}</Typography><Typography variant="caption" color="text.secondary">{p.help}</Typography></Box>
                <Switch checked={role.permissions.includes(p.id)} disabled={locked} inputProps={{ 'aria-label': p.label }}
                  onChange={(e) => updateRole(table.id, role.id, { permissions: e.target.checked ? [...role.permissions, p.id] : role.permissions.filter((x) => x !== p.id) })} />
              </Box>
            ))}
          </Box>
        ))}
      </Paper>
    </Box>
  );
}

export function Members({ table, manage }: { table: Table; manage: boolean }) {
  const { c } = useM3();
  const users = useApp((s) => s.users), meId = useApp((s) => s.meId);
  const { setMemberRoles, removeMember } = useApp.getState();
  return (
    <Paper elevation={0} sx={{ p: 1 }}>
      {table.members.map((m) => {
        const owner = m.userId === table.gmId;
        return (
          <Box key={m.userId} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.25, flexWrap: 'wrap', borderBottom: `1px solid ${c.outlineVariant}`, '&:last-child': { borderBottom: 0 } }}>
            <UserAvatar id={m.userId} size={40} />
            <Box sx={{ width: 140 }}><Typography sx={{ color: topRole(table, m.userId)?.color, fontWeight: 500 }}>{userName(users, m.userId)}</Typography>{owner && <Typography variant="caption" color="text.secondary">Dono</Typography>}</Box>
            <Stack direction="row" spacing={0.5} sx={{ flex: 1, flexWrap: 'wrap', rowGap: 0.5 }}>
              {table.roles.filter((r) => !r.locked).map((r) => {
                const on = m.roleIds.includes(r.id);
                return <Chip key={r.id} size="small" label={r.name} clickable={manage && !owner} disabled={owner || !manage} variant={on ? 'filled' : 'outlined'}
                  sx={on ? { bgcolor: r.color, color: '#fff' } : { borderColor: r.color }} onClick={() => setMemberRoles(table.id, m.userId, on ? m.roleIds.filter((x) => x !== r.id) : [...m.roleIds, r.id])} />;
              })}
              {owner && <Chip size="small" label="Mestre" sx={{ bgcolor: table.roles[0].color, color: '#fff' }} />}
            </Stack>
            {manage && !owner && m.userId !== meId && <Button size="small" color="error" onClick={() => removeMember(table.id, m.userId)}>Remover</Button>}
          </Box>
        );
      })}
    </Paper>
  );
}

export function MembersPage({ table }: { table: Table }) {
  const meId = useApp((s) => s.meId);
  const manage = can(table, meId, 'members.manage');
  const [tab, setTab] = useState(0);
  return (
    <Box sx={{ maxWidth: 1000 }}>
      <Typography variant="h5" sx={{ mb: 0.5 }}>Membros e cargos</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Os cargos definem o que cada pessoa pode fazer na mesa. A ordem da lista é a hierarquia.{!manage && ' Você pode ver, mas não editar.'}</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}><Tab label={`Membros (${table.members.length})`} /><Tab label={`Cargos (${table.roles.length})`} /></Tabs>
      {tab === 0 ? <Members table={table} manage={manage} /> : <Roles table={table} manage={manage} />}
    </Box>
  );
}
