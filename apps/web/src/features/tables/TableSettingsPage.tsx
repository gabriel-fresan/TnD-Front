import { useMemo, useRef } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Chip, MenuItem, Paper, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { TABLE_COLORS } from '@td/theme';
import { Table, can, useApp } from '@td/core';
import { Cover, UserAvatar } from '../../components/ui';
import { readImage } from '../../components/image';
import { LibraryManager } from '../../components/LibraryManager';
import { useM3 } from '../../theme';
import { SETTINGS_SECTIONS, SettingsSection } from '../../layout/routeContext';
import { ChannelEditor } from './ChannelEditor';
import { InviteManager } from './InviteManager';
import { Members, Roles } from './MembersPage';

const LABEL: Record<SettingsSection, string> = { geral: 'Geral', canais: 'Canais e categorias', membros: 'Membros', cargos: 'Cargos e permissões', biblioteca: 'Emojis e sons' };

function General({ table }: { table: Table }) {
  const { c } = useM3();
  const users = useApp((s) => s.users), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId);
  const { inviteUser, setTableSystem, updateTable } = useApp.getState();
  const nav = useNavigate();
  const manage = can(table, meId, 'table.manage'), invite = can(table, meId, 'members.invite');
  const bannerFile = useRef<HTMLInputElement>(null);
  const candidates = useMemo(() => users.filter((u) => !table.members.some((m) => m.userId === u.id) && !table.invites.some((i) => i.userId === u.id)), [users, table]);
  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      {manage ? (
        <Paper elevation={0} sx={{ p: 2.5 }}>
          <Stack spacing={2}>
            <TextField label="Nome da mesa" value={table.name} onChange={(e) => updateTable(table.id, { name: e.target.value })} />
            <TextField label="Descrição" multiline minRows={2} value={table.description} onChange={(e) => updateTable(table.id, { description: e.target.value })} />
            <Box>
              <Typography variant="subtitle2">Banner da mesa</Typography>
              <Typography variant="caption" color="text.secondary">Aparece no painel, na lista de mesas e no topo dos canais.</Typography>
              <Cover seed={table.id} banner={table.banner} accentColor={table.color} height={110} radius={2} sx={{ my: 1 }} />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
                <Button variant="outlined" size="small" onClick={() => bannerFile.current?.click()}>{table.banner?.uri ? 'Trocar imagem' : 'Enviar imagem'}</Button>
                <input ref={bannerFile} type="file" accept="image/*" hidden aria-label="imagem do banner" onChange={async (e) => { const f = e.target.files?.[0]; if (f) updateTable(table.id, { banner: { uri: (await readImage(f, 1400)).uri } }); e.target.value = ''; }} />
                {TABLE_COLORS.map((col) => <Box key={col} component="button" aria-label={`banner cor ${col}`} aria-pressed={table.banner?.color === col && !table.banner?.uri} onClick={() => updateTable(table.id, { banner: { color: col } })} sx={{ width: 26, height: 26, borderRadius: '50%', bgcolor: col, border: `3px solid ${table.banner?.color === col && !table.banner?.uri ? c.onSurface : 'transparent'}`, cursor: 'pointer', p: 0 }} />)}
                {table.banner && <Button size="small" color="error" onClick={() => updateTable(table.id, { banner: undefined })}>Remover banner</Button>}
              </Stack>
            </Box>
            <Box>
              <Typography variant="subtitle2">Cor da mesa</Typography>
              <Typography variant="caption" color="text.secondary">Muda a cor do app enquanto você está nesta mesa.</Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
                <Chip label="Padrão" size="small" variant={table.color ? 'outlined' : 'filled'} onClick={() => updateTable(table.id, { color: undefined })} />
                {TABLE_COLORS.map((col) => <Box key={col} component="button" aria-label={`cor ${col}`} aria-pressed={table.color === col} onClick={() => updateTable(table.id, { color: col })} sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: col, border: `3px solid ${table.color === col ? c.onSurface : 'transparent'}`, cursor: 'pointer', p: 0, outline: `1px solid ${c.outlineVariant}` }} />)}
                <input type="color" aria-label="cor livre da mesa" value={table.color ?? '#6750A4'} onChange={(e) => updateTable(table.id, { color: e.target.value })} style={{ width: 36, height: 32, border: 0, background: 'none', padding: 0 }} />
              </Stack>
            </Box>
            <TextField select label="Sistema" value={table.systemId ?? ''} onChange={(e) => setTableSystem(table.id, e.target.value || null)}>
              <MenuItem value="">(nenhum)</MenuItem>{systems.filter((s) => s.published).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
            </TextField>
            {table.systemId && <Box><Button component={Link} to={`/systems/${table.systemId}`} size="small">Ver sistema, ficha e presets</Button></Box>}
          </Stack>
        </Paper>
      ) : <Alert severity="info">Você não tem permissão para alterar o nome, a cor e o sistema da mesa.</Alert>}
      {invite && (
        <Paper elevation={0} sx={{ p: 2.5, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer, borderColor: 'transparent' }}>
          <Typography variant="subtitle1">Convidar pessoas</Typography>
          <InviteManager table={table} />
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {candidates.map((u) => <Chip key={u.id} avatar={<UserAvatar id={u.id} size={24} />} label={`Convidar ${u.displayName || u.name}`} onClick={() => inviteUser(table.id, u.id)} />)}
            {candidates.length === 0 && <Typography variant="caption">Todos os usuários conhecidos já foram convidados.</Typography>}
          </Stack>
          {table.invites.length > 0 && <Typography variant="caption" sx={{ display: 'block', mt: 2 }}>Pendentes: {table.invites.map((i) => users.find((u) => u.id === i.userId)?.name).join(', ')}</Typography>}
        </Paper>
      )}
      {table.gmId === meId && (
        <Paper elevation={0} sx={{ p: 2.5, border: `1px solid ${c.error}` }}>
          <Typography variant="subtitle1" sx={{ color: c.error }}>Apagar mesa</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>Remove a mesa e tudo dela (canais, fichas, notas, eventos, mapas e conversas) para todos os membros. Não dá para desfazer.</Typography>
          <Button color="error" variant="outlined" onClick={() => { if (prompt(`Para apagar, digite o nome da mesa: ${table.name}`)?.trim() === table.name) { useApp.getState().deleteTable(table.id); nav('/'); } }}>Apagar mesa</Button>
        </Paper>
      )}
    </Stack>
  );
}

/** Configurações da mesa (separadas dos canais): geral, canais, membros e cargos. */
export function TableSettingsPage() {
  const { id = '', section } = useParams();
  const nav = useNavigate();
  const table = useApp((s) => s.tables.find((t) => t.id === id)), meId = useApp((s) => s.meId);
  if (!table || !table.members.some((m) => m.userId === meId)) return <Alert severity="warning">Mesa não encontrada ou sem acesso.</Alert>;
  const P = (p: Parameters<typeof can>[2]) => can(table, meId, p);
  if (!section) return <Navigate to={`/tables/${id}/settings/geral`} replace />;
  const sec = (SETTINGS_SECTIONS.includes(section as SettingsSection) ? section : 'geral') as SettingsSection;
  const manageMembers = P('members.manage');
  return (
    <Box sx={{ maxWidth: 820, mx: 'auto' }}>
      <Tabs value={sec} onChange={(_, v) => nav(`/tables/${id}/settings/${v}`)} variant="scrollable" sx={{ mb: 3 }}>
        {SETTINGS_SECTIONS.map((k) => <Tab key={k} value={k} label={LABEL[k]} />)}
      </Tabs>
      {sec === 'geral' && <General table={table} />}
      {sec === 'canais' && (P('channels.manage') ? <ChannelEditor table={table} /> : <Alert severity="warning">Seu cargo não pode gerenciar canais.</Alert>)}
      {sec === 'membros' && <Box><Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{manageMembers ? 'Atribua cargos e remova membros.' : 'Você pode ver, mas não editar.'}</Typography><Members table={table} manage={manageMembers} /></Box>}
      {sec === 'biblioteca' && <LibraryManager target={{ kind: 'table', id: table.id }} items={table.library} canEdit={P('library.manage')} intro={`Emojis e sons exclusivos desta mesa (além dos do sistema e dos pessoais de cada jogador). Quem pode usar cada tipo é definido nos cargos.`} />}
      {sec === 'cargos' && <Box><Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Os cargos definem o que cada pessoa pode fazer. A ordem da lista é a hierarquia.{!manageMembers && ' Você pode ver, mas não editar.'}</Typography><Roles table={table} manage={manageMembers} /></Box>}
    </Box>
  );
}
