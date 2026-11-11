import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, ButtonBase, Divider, Menu, MenuItem, Typography } from '@mui/material';
import { Table, can, topRole, useApp } from '@td/core';
import { useM3 } from '../theme';
import { UserAvatar } from '../components/ui';

export const MEMBER_W = 264;

/** Membros agrupados por cargo (painel de apoio M3). */
export function MemberPane({ table }: { table: Table }) {
  const { c } = useM3();
  const nav = useNavigate();
  const users = useApp((s) => s.users), meId = useApp((s) => s.meId), openDm = useApp((s) => s.openDm), removeMember = useApp((s) => s.removeMember);
  const [menu, setMenu] = useState<{ el: HTMLElement; id: string } | null>(null);
  const manage = can(table, meId, 'members.manage');
  const groups = table.roles.map((r) => ({ r, ms: table.members.filter((m) => topRole(table, m.userId)?.id === r.id) })).filter((g) => g.ms.length);
  return (
    <Box component="aside" aria-label="membros" sx={{ width: MEMBER_W, flexShrink: 0, overflowY: 'auto', p: 2, mt: 2, mb: 3, mr: 3, alignSelf: 'stretch', bgcolor: c.surfaceContainerLow, borderRadius: 4 }}>
      {groups.map(({ r, ms }) => (
        <Box key={r.id} sx={{ mb: 2 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ px: 0.5, mb: 0.5 }}>{r.name} · {ms.length}</Typography>
          {ms.map((m) => (
            <ButtonBase key={m.userId} onClick={(e) => setMenu({ el: e.currentTarget, id: m.userId })} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 1, py: 0.75, borderRadius: 7, '&:hover': { bgcolor: c.surfaceContainerHighest } }}>
              <UserAvatar id={m.userId} size={32} />
              <Typography variant="body2" noWrap sx={{ color: r.color, fontWeight: 500 }}>{users.find((u) => u.id === m.userId)?.name}{m.userId === meId ? ' (você)' : ''}</Typography>
            </ButtonBase>
          ))}
        </Box>
      ))}
      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {menu && menu.id !== meId && <MenuItem onClick={() => { const id = openDm(menu.id); setMenu(null); nav(`/social?c=${id}`); }}>Enviar mensagem</MenuItem>}
        {menu && manage && <MenuItem onClick={() => { setMenu(null); nav(`/tables/${table.id}/members`); }}>Gerenciar cargos</MenuItem>}
        {menu && manage && menu.id !== table.gmId && menu.id !== meId && [<Divider key="d" />, <MenuItem key="r" sx={{ color: 'error.main' }} onClick={() => { removeMember(table.id, menu.id); setMenu(null); }}>Remover da mesa</MenuItem>]}
      </Menu>
    </Box>
  );
}
