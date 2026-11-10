import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { IconButton, Paper, Tooltip, Box, Button, Card, CardActionArea, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { friendsOf, isGm, isMember, nextOccurrence, audienceMembers, topRole, useApp, userName, joinTable, remoteEnabled } from '@td/core';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { AvatarStack, CardGrid, Cover, EmptyState, PageHeader, Section, UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';
import { useNewParam } from '../../hooks';
import { usePageFab } from '../../fab';

export function TablesPage() {
  const nav = useNavigate();
  const { c } = useM3();
  const tables = useApp((s) => s.tables), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId), users = useApp((s) => s.users);
  const { createTable, respondInvite } = useApp.getState();
  const mine = useMemo(() => tables.filter((t) => isMember(t, meId)), [tables, meId]);
  const invites = useMemo(() => tables.filter((t) => t.invites.some((i) => i.userId === meId && i.status === 'pending')), [tables, meId]);
  const [newOpen, setNew] = useNewParam();
  const [sp, setSp] = useSearchParams();
  const join = sp.get('join') === '1';
  const setJoin = (v: boolean) => { const n = new URLSearchParams(sp); if (v) n.set('join', '1'); else n.delete('join'); setSp(n, { replace: true }); };
  const [f, setF] = useState({ name: '', description: '', systemId: '' });
  const [code, setCode] = useState(''); const [err, setErr] = useState('');
  const sysName = (id: string | null) => systems.find((s) => s.id === id)?.name ?? 'Sem sistema';
  const [hero, ...rest] = mine;
  const meUser = useApp((s) => s.users.find((u) => u.id === s.meId)), events = useApp((s) => s.events), fr = useApp((s) => s.friendships);
  const { togglePinTable } = useApp.getState();
  const isPinned = (id: string) => !!meUser?.pinnedTables?.includes(id);
  const requests = friendsOf(fr, meId).incoming.length;
  const upcoming = useMemo(() => events.filter((e) => audienceMembers(tables.find((t) => t.id === e.tableId), e).includes(meId)).map((ev) => ({ ev, at: nextOccurrence(ev, Date.now()) })).filter((x) => x.at).sort((a, b) => a.at! - b.at!).slice(0, 3), [events, tables, meId]);
  const Pin = ({ id, inline }: { id: string; inline?: boolean }) => <Tooltip title={isPinned(id) ? 'Desafixar da barra lateral' : 'Fixar na barra lateral'}><IconButton aria-label={isPinned(id) ? 'desafixar mesa' : 'fixar mesa'} onClick={(e) => { e.preventDefault(); e.stopPropagation(); togglePinTable(id); }} sx={inline ? undefined : { position: 'absolute', top: 8, right: 8, zIndex: 2, bgcolor: 'rgba(0,0,0,.35)', color: '#fff', '&:hover': { bgcolor: 'rgba(0,0,0,.55)' } }}>{isPinned(id) ? <PushPin fontSize="small" /> : <PushPinOutlined fontSize="small" />}</IconButton></Tooltip>;
  const chars = useApp((s) => s.characters);
  type T = typeof mine[number];
  const lastSession = (t: T) => events.filter((e) => e.tableId === t.id && e.start <= Date.now()).reduce((m, e) => Math.max(m, e.start), 0);
  const nextSession = (t: T) => events.filter((e) => e.tableId === t.id).map((e) => nextOccurrence(e, Date.now()) ?? 0).filter(Boolean).sort((a, b) => a - b)[0] ?? 0;
  const day = (n: number) => (n ? new Date(n).toLocaleDateString('pt-BR') : '—');
  const myChars = (t: T) => chars.filter((c) => c.tableId === t.id && c.ownerId === meId && c.kind === 'pc').map((c) => c.name).join(', ') || '—';
  const cols: Col<T>[] = [
    { id: 'system', label: 'Sistema', value: (t) => sysName(t.systemId), sort: (a, b) => sysName(a.systemId).localeCompare(sysName(b.systemId)), on: true },
    { id: 'gm', label: 'Mestre', value: (t) => userName(users, t.gmId), sort: (a, b) => userName(users, a.gmId).localeCompare(userName(users, b.gmId)), on: true },
    { id: 'role', label: 'Meu cargo', value: (t) => topRole(t, meId)?.name ?? '—' },
    { id: 'char', label: 'Meu personagem', value: myChars, sort: (a, b) => myChars(a).localeCompare(myChars(b)), on: true },
    { id: 'members', label: 'Membros', value: (t) => t.members.length, sort: (a, b) => a.members.length - b.members.length },
    { id: 'next', label: 'Próxima sessão', value: (t) => day(nextSession(t)), sort: (a, b) => (nextSession(a) || Infinity) - (nextSession(b) || Infinity), on: true },
    { id: 'last', label: 'Última sessão', value: (t) => day(lastSession(t)), sort: (a, b) => lastSession(a) - lastSession(b) },
    { id: 'created', label: 'Criada em', value: (t) => day(t.createdAt), sort: (a, b) => a.createdAt - b.createdAt },
    { id: 'name', label: 'Nome', value: () => null, sort: (a, b) => a.name.localeCompare(b.name) },
  ];
  const v = useCollection('tables', mine, cols, 'name');
  usePageFab('Nova mesa', () => setNew(true));

  return (
    <>
      <PageHeader title="Painel" subtitle={`${mine.length} ${mine.length === 1 ? 'mesa' : 'mesas'} · ${mine.filter((t) => isGm(t, meId)).length} como mestre`}
        actions={<>{mine.length > 0 && <ViewToggle view={v} />}<Button onClick={() => { setErr(''); setJoin(true); }}>Entrar com código</Button></>} />

      {invites.map((t) => (
        <Box key={t.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, mb: 2, borderRadius: 3, bgcolor: c.tertiaryContainer, color: c.onTertiaryContainer, flexWrap: 'wrap' }}>
          <UserAvatar id={t.gmId} size={40} />
          <Typography sx={{ flex: 1, minWidth: 200 }}><b>{userName(users, t.gmId)}</b> convidou você para <b>{t.name}</b></Typography>
          <Button color="inherit" onClick={() => respondInvite(t.id, false)}>Recusar</Button>
          <Button variant="contained" onClick={() => respondInvite(t.id, true)}>Aceitar</Button>
        </Box>
      ))}

      {requests > 0 && <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, mb: 2, borderRadius: 3, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer }}><Typography sx={{ flex: 1 }}>Você tem {requests} pedido{requests > 1 ? 's' : ''} de amizade.</Typography><Button component={Link} to="/social/add" color="inherit">Ver</Button></Box>}
      {upcoming.length > 0 && <Section title="Próximas sessões" action={<Button component={Link} to="/calendar" size="small">Calendário</Button>}><Stack spacing={1} sx={{ mb: 3 }}>{upcoming.map(({ ev, at }) => <Paper key={ev.id} elevation={0} component={Link} to={`/tables/${ev.tableId}`} sx={{ p: 1.5, display: 'flex', gap: 2, alignItems: 'center', textDecoration: 'none', color: 'inherit' }}><Box sx={{ width: 52, textAlign: 'center' }}><Typography variant="caption" color="text.secondary">{new Date(at!).toLocaleDateString('pt-BR', { month: 'short' })}</Typography><Typography variant="h5" sx={{ lineHeight: 1 }}>{new Date(at!).getDate()}</Typography></Box><Box sx={{ flex: 1 }}><Typography variant="subtitle2">{ev.title}</Typography><Typography variant="caption" color="text.secondary">{new Date(at!).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · {tables.find((t) => t.id === ev.tableId)?.name}</Typography></Box></Paper>)}</Stack></Section>}
      {mine.length === 0 ? (
        <EmptyState title="Nenhuma mesa ainda" body="Crie a sua como mestre ou entre com o código de um convite." action={<Button variant="contained" onClick={() => setNew(true)}>Nova mesa</Button>} />
      ) : v.mode === 'list' ? (
        <DenseList items={v.items} cols={v.cols} id={(t) => t.id} to={(t) => `/tables/${t.id}/session`} primary={(t) => t.name} lead={(t) => <Cover seed={t.id} banner={t.banner} accentColor={t.color} height={32} sx={{ width: 32, borderRadius: 1 }} />} trailing={(t) => <Pin id={t.id} inline />} />
      ) : (
        <>
          <Card elevation={0} sx={{ mb: 4, borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
            <Pin id={hero.id} />
            <Cover seed={hero.id} banner={hero.banner} accentColor={hero.color} height={220}>
              <Box sx={{ p: { xs: 2.5, md: 4 }, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 1 }}>
                <Stack direction="row" spacing={1}><Chip size="small" label={isGm(hero, meId) ? 'Mestre' : 'Jogador'} sx={{ bgcolor: 'rgba(255,255,255,.55)' }} /><Chip size="small" label={sysName(hero.systemId)} sx={{ bgcolor: 'rgba(255,255,255,.55)' }} /></Stack>
                <Typography variant="h3" sx={{ fontWeight: 400 }}>{hero.name}</Typography>
                <Typography variant="body1" sx={{ maxWidth: 560, opacity: 0.85 }}>{hero.description || 'Sem descrição.'}</Typography>
              </Box>
            </Cover>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2, flexWrap: 'wrap' }}>
              <AvatarStack ids={hero.members.map((m) => m.userId)} />
              <Box sx={{ flex: 1 }} />
              <Button component={Link} to={`/tables/${hero.id}/wiki`}>Wiki</Button>
              <Button variant="contained" component={Link} to={`/tables/${hero.id}/session`}>Abrir sessão</Button>
            </Box>
          </Card>

          {rest.length > 0 && (
            <Section title="Outras mesas">
              <CardGrid>
                {rest.map((t) => (
                  <Card key={t.id} elevation={0} sx={{ borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
                    <Pin id={t.id} />
                    <CardActionArea component={Link} to={`/tables/${t.id}/session`}>
                      <Cover seed={t.id} banner={t.banner} accentColor={t.color} height={96} />
                      <CardContent>
                        <Typography variant="subtitle1">{t.name}</Typography>
                        <Typography variant="caption" color="text.secondary">{sysName(t.systemId)}</Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', mt: 1.5 }}>
                          <AvatarStack ids={t.members.map((m) => m.userId)} size={24} />
                          <Box sx={{ flex: 1 }} /><Chip size="small" variant={isGm(t, meId) ? 'filled' : 'outlined'} color={isGm(t, meId) ? 'primary' : 'default'} label={isGm(t, meId) ? 'Mestre' : 'Jogador'} />
                        </Box>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                ))}
              </CardGrid>
            </Section>
          )}
        </>
      )}

      <Dialog open={newOpen} onClose={() => setNew(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nova mesa</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <TextField label="Nome" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
          <TextField label="Descrição" multiline minRows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <TextField select label="Sistema" value={f.systemId} onChange={(e) => setF({ ...f, systemId: e.target.value })}>
            <MenuItem value="">(escolher depois)</MenuItem>{systems.filter((s) => s.published).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
        </DialogContent>
        <DialogActions><Button onClick={() => setNew(false)}>Cancelar</Button>
          <Button variant="contained" disabled={!f.name.trim()} onClick={() => { const id = createTable({ name: f.name.trim(), description: f.description, systemId: f.systemId || null }); setNew(false); setF({ name: '', description: '', systemId: '' }); nav(`/tables/${id}`); }}>Criar</Button></DialogActions>
      </Dialog>
      <Dialog open={join} onClose={() => setJoin(false)} fullWidth maxWidth="xs">
        <DialogTitle>Entrar com código</DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}><TextField label="Código de convite" fullWidth value={code} onChange={(e) => setCode(e.target.value)} error={!!err} helperText={err || 'Peça o código ao mestre'} autoFocus /></DialogContent>
        <DialogActions><Button onClick={() => setJoin(false)}>Cancelar</Button>
          <Button variant="contained" onClick={() => { void joinTable(code).then((id) => { if (id) { setJoin(false); setCode(''); nav(`/tables/${id}`); } else setErr(remoteEnabled() ? 'Código inválido.' : 'Código não encontrado neste dispositivo (requer servidor para mesas de outros).'); }).catch(() => setErr('Sem conexão com o servidor.')); }}>Entrar</Button></DialogActions>
      </Dialog>
    </>
  );
}
