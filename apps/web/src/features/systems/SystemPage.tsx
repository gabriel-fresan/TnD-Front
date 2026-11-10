import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Box, Button, Chip, Menu, MenuItem, Paper, Tab, Tabs, Typography } from '@mui/material';
import { isGm, useApp, userName } from '@td/core';
import { Cover, Empty, PageHeader, UserAvatar } from '../../components/ui';
import { WikiWorkspace } from '../wiki/WikiWorkspace';
import { SheetView } from '../../components/SheetView';

export function SystemPage() {
  const { id = '' } = useParams();
  const systems = useApp((s) => s.systems), users = useApp((s) => s.users), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId);
  const setTableSystem = useApp((s) => s.setTableSystem);
  const [tab, setTab] = useState(0);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const s = systems.find((x) => x.id === id);
  if (!s) return <Empty>Sistema não encontrado.</Empty>;
  const myGmTables = tables.filter((t) => isGm(t, meId));
  return (
    <>
      <Cover seed={s.id} height={150} radius={12} sx={{ mb: 2 }}>
        <Box sx={{ p: 3, height: '100%', display: 'flex', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Typography variant="h4" sx={{ fontWeight: 400 }}>{s.name}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}><UserAvatar id={s.authorId} size={24} /><Typography variant="body2">{userName(users, s.authorId)}</Typography><Chip size="small" label="Grátis" /></Box>
          </Box>
          {s.authorId === meId && <Button component={Link} to={`/creator/${s.id}`}>Editar</Button>}
          <Button variant="contained" disabled={!myGmTables.length} onClick={(e) => setAnchor(e.currentTarget)}>Usar numa mesa</Button>
        </Box>
      </Cover>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {myGmTables.map((t) => <MenuItem key={t.id} selected={t.systemId === s.id} onClick={() => { setTableSystem(t.id, s.id); setAnchor(null); }}>{t.name}</MenuItem>)}
      </Menu>
      <Typography sx={{ mb: 2, maxWidth: 720 }}>{s.summary}</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Wiki" /><Tab label="Ficha" /></Tabs>
      {tab === 0 ? <WikiWorkspace explorer scope={{ kind: 'system', id: s.id }} /> : <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3 }}><SheetView template={s.template} values={{}} readOnly /></Paper>}
    </>
  );
}
