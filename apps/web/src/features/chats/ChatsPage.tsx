import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Button, Chip, Divider, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemButton, MenuItem, Paper, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Groups from '@mui/icons-material/GroupsOutlined';
import Logout from '@mui/icons-material/Logout';
import Call from '@mui/icons-material/CallOutlined';
import Chat from '@mui/icons-material/ChatBubbleOutline';
import { useVoiceStore } from '@td/core';
import { VoiceRoom } from '../voice/VoiceRoom';
import { joinCall, leaveCall } from '../voice/callMedia';
import { Conversation, conversationTitle, friendsOf, isMember, messagePreview, shortWhen, useApp } from '@td/core';
import { AvatarStack, EmptyState, Monogram, UserAvatar } from '../../components/ui';
import { ChatThread } from '../../components/ChatThread';
import { usePageFab } from '../../fab';
import { useM3 } from '../../theme';

/** Membros de uma conversa; em grupos dá para sair. */
function Members({ conv, onLeft, action }: { conv: Conversation; onLeft: () => void; action?: React.ReactNode }) {
  const users = useApp((s) => s.users), meId = useApp((s) => s.meId), leave = useApp((s) => s.leaveConversation);
  const ids = conv.kind === 'table' ? (useApp.getState().tables.find((t) => t.id === conv.tableId)?.members.map((m) => m.userId) ?? []) : conv.memberIds;
  return (
    <Box sx={{ p: 2 }}>
      {action && <Box sx={{ mb: 1.5, '& .MuiButton-root': { width: '100%' } }}>{action}</Box>}
      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Membros · {ids.length}</Typography>
      {ids.map((id) => { const u = users.find((x) => x.id === id); return (
        <Box key={id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75 }}><UserAvatar id={id} size={32} /><Box sx={{ minWidth: 0 }}><Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>{u?.displayName || u?.name}{id === meId ? ' (você)' : ''}</Typography>{u?.handle && <Typography variant="caption" color="text.secondary">@{u.handle}</Typography>}</Box></Box>
      ); })}
      {conv.kind === 'group' && <><Divider sx={{ my: 1.5 }} /><Button color="error" startIcon={<Logout />} onClick={() => { if (confirm(`Sair do grupo “${conv.name}”?`)) { leave(conv.id); onLeft(); } }}>Sair do grupo</Button></>}
    </Box>
  );
}

/** Conversas: com a barra lateral visível ela já lista as conversas; aqui fica só a conversa aberta (o título e o tipo ficam no cabeçalho do app). */
export function ChatsPage() {
  const { c } = useM3();
  const wide = useMediaQuery('(min-width:900px)');
  const convs = useApp((s) => s.conversations), tables = useApp((s) => s.tables), users = useApp((s) => s.users), messages = useApp((s) => s.messages), meId = useApp((s) => s.meId);
  const { openDm, createGroup } = useApp.getState();
  const [sp, setSp] = useSearchParams();
  const sel = sp.get('c'); const dlg = sp.get('new') === '1';
  const set = (k: string, v: string | null) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const [membersOpen, setMembersOpen] = useState(false);
  const [mode, setMode] = useState<'dm' | 'group'>('dm');
  const [f, setF] = useState({ name: '', tableId: '', members: [] as string[], dm: '' });
  usePageFab(sel ? null : 'Nova conversa', () => set('new', '1'));   // com uma conversa aberta o botão some (já existe na barra lateral)
  const lastAt = useMemo(() => { const m = new Map<string, number>(); for (const x of messages) m.set(x.conversationId, Math.max(m.get(x.conversationId) ?? 0, x.at)); return m; }, [messages]);
  // conversas da mais recente para a mais antiga
  const list = useMemo(() => convs.filter((x) => x.kind === 'table' ? isMember(tables.find((t) => t.id === x.tableId), meId) : x.memberIds.includes(meId)).sort((a, b) => (lastAt.get(b.id) ?? 0) - (lastAt.get(a.id) ?? 0)), [convs, tables, meId, lastAt]);
  const fr = useApp((s) => s.friendships);
  const known = new Set([...friendsOf(fr, meId).friends, ...tables.filter((t) => isMember(t, meId)).flatMap((t) => t.members.map((m) => m.userId))]);   // amigos e colegas de mesa
  const others = users.filter((u) => u.id !== meId && known.has(u.id));
  const last = (id: string) => messages.filter((m) => m.conversationId === id).at(-1);
  const current = list.find((x) => x.id === sel);
  const inView = sp.get('call') === '1';
  const create = () => { const id = mode === 'dm' ? openDm(f.dm) : createGroup({ name: f.name.trim(), memberIds: f.members, tableId: f.tableId || null }); const n = new URLSearchParams(sp); n.set('c', id); n.delete('new'); setSp(n, { replace: true }); setF({ name: '', tableId: '', members: [], dm: '' }); };

  const listPane = (
    <Paper elevation={0} sx={{ width: '100%', borderRadius: 3, p: 1, '&.MuiPaper-elevation0': { border: 'none' }, bgcolor: c.surfaceContainerLow }}>
      {list.map((x) => {
        const l = last(x.id); const other = x.kind === 'dm' ? x.memberIds.find((m) => m !== meId) : null;
        return (
          <ListItemButton key={x.id} onClick={() => set('c', x.id)} sx={{ borderRadius: 2, gap: 1.5 }}>
            {other ? <UserAvatar id={other} size={44} /> : <Monogram seed={x.id} label={x.name} size={44} />}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}><Typography variant="subtitle2" noWrap sx={{ flex: 1 }}>{conversationTitle(x, users, meId)}</Typography>{l && <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{shortWhen(l.at)}</Typography>}</Box>
              <Typography variant="caption" color="text.secondary" noWrap display="block">{({ dm: '', group: 'Grupo · ', table: 'Mesa · ' } as const)[x.kind]}{messagePreview(l, users, meId)}</Typography>
            </Box>
          </ListItemButton>
        );
      })}
    </Paper>
  );
  return (
    <>
      {current ? (
        <Box sx={{ height: '100%', display: 'flex', gap: 2 }}>
          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {!wide && <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><IconButton aria-label="voltar" onClick={() => set('c', null)}><ArrowBack /></IconButton><Typography variant="subtitle1" sx={{ flex: 1 }} noWrap>{conversationTitle(current, users, meId)}</Typography></Box>}
            {current.kind !== 'dm' && !wide && <Button onClick={() => setMembersOpen(true)} startIcon={<Groups />} sx={{ alignSelf: 'flex-start' }}><AvatarStack ids={current.memberIds} size={24} /><Box component="span" sx={{ ml: 1 }}>{current.memberIds.length} membros</Box></Button>}
            <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{inView && current.kind !== 'table' ? <VoiceRoom conv={current} onBack={() => set('call', null)} /> : <ChatThread conversationId={current.id} tableId={current.tableId} height="100%" />}</Box>
          </Box>
          {wide && current.kind !== 'dm' && <Paper elevation={0} sx={{ width: 264, flexShrink: 0, overflowY: 'auto', borderRadius: 3, '&.MuiPaper-elevation0': { border: 'none' }, bgcolor: c.surfaceContainerLow }}><Members conv={current} onLeft={() => set('c', null)} /></Paper>}
          <Dialog open={membersOpen} onClose={() => setMembersOpen(false)} fullWidth maxWidth="xs"><DialogTitle>{conversationTitle(current, users, meId)}</DialogTitle><DialogContent><Members conv={current} onLeft={() => { setMembersOpen(false); set('c', null); }} /></DialogContent></Dialog>
        </Box>
      ) : list.length === 0 ? <EmptyState title="Nenhuma conversa ainda" body="Fale com um amigo ou crie um grupo." /> : <Box sx={{ maxWidth: 680, mx: 'auto' }}>{wide && <Typography variant="subtitle2" color="text.secondary" sx={{ px: 1, mb: 1 }}>Conversas recentes</Typography>}{listPane}</Box>}

      <Dialog open={dlg} onClose={() => set('new', null)} fullWidth maxWidth="xs">
        <DialogTitle>Nova conversa</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, v) => v && setMode(v)}><ToggleButton value="dm">Privada</ToggleButton><ToggleButton value="group">Grupo</ToggleButton></ToggleButtonGroup>
          {mode === 'dm' ? <TextField select label="Com" value={f.dm} onChange={(e) => setF({ ...f, dm: e.target.value })}>{others.map((u) => <MenuItem key={u.id} value={u.id}>{u.displayName || u.name}</MenuItem>)}</TextField> : <>
            <TextField label="Nome do grupo" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <TextField select label="Membros" value={f.members} slotProps={{ select: { multiple: true } }} onChange={(e) => setF({ ...f, members: e.target.value as unknown as string[] })}>{others.map((u) => <MenuItem key={u.id} value={u.id}>{u.displayName || u.name}</MenuItem>)}</TextField>
            <TextField select label="Filiar a uma mesa (opcional)" value={f.tableId} onChange={(e) => setF({ ...f, tableId: e.target.value })}><MenuItem value="">Nenhuma</MenuItem>{tables.filter((t) => isMember(t, meId)).map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}</TextField>
          </>}
        </DialogContent>
        <DialogActions><Button onClick={() => set('new', null)}>Cancelar</Button><Button variant="contained" disabled={mode === 'dm' ? !f.dm : !f.name.trim() || !f.members.length} onClick={create}>Criar</Button></DialogActions>
      </Dialog>
    </>
  );
}
