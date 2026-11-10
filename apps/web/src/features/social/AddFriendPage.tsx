import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, IconButton, InputBase, Paper, Stack, Tooltip, Typography } from '@mui/material';
import ContentCopy from '@mui/icons-material/ContentCopy';
import Chat from '@mui/icons-material/ChatBubbleOutline';
import PersonRemove from '@mui/icons-material/PersonRemoveOutlined';
import { friendsOf, isMember, useApp, friendRequest } from '@td/core';
import { EmptyState, UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';

const MSG = { ok: 'Pedido enviado.', accepted: 'Vocês agora são amigos!', unknown: 'Não encontrei ninguém com esse identificador.', self: 'Esse é o seu próprio identificador.', exists: 'Já existe um pedido ou amizade com essa pessoa.' } as const;

/** Social → Adicionar amigo: seu identificador, pedidos, sugestões das suas mesas e a lista de amigos. */
export function AddFriendPage() {
  const { c } = useM3();
  const nav = useNavigate();
  const meId = useApp((s) => s.meId), users = useApp((s) => s.users), fr = useApp((s) => s.friendships), tables = useApp((s) => s.tables);
  const { respondFriend, removeFriend, openDm } = useApp.getState();
  const me = users.find((u) => u.id === meId)!;
  const { friends, incoming, outgoing } = useMemo(() => friendsOf(fr, meId), [fr, meId]);
  const [q, setQ] = useState(''); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const user = (id: string) => users.find((u) => u.id === id);
  const related = new Set(fr.flatMap((f) => [f.from, f.to]));
  const suggestions = useMemo(() => [...new Set(tables.filter((t) => isMember(t, meId)).flatMap((t) => t.members.map((m) => m.userId)))].filter((id) => id !== meId && !related.has(id)), [tables, meId, fr]);
  const send = (key: string) => { void friendRequest(key).then((r) => { setMsg({ ok: r === 'ok' || r === 'accepted', t: MSG[r] }); if (r === 'ok' || r === 'accepted') setQ(''); }).catch(() => setMsg({ ok: false, t: 'Sem conexão com o servidor.' })); };
  const row = (id: string, actions: React.ReactNode) => (
    <Stack key={id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 1 }}>
      <UserAvatar id={id} size={40} /><Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="subtitle2" noWrap>{user(id)?.displayName || user(id)?.name}</Typography><Typography variant="caption" color="text.secondary">@{user(id)?.handle}</Typography></Box>{actions}
    </Stack>
  );
  return (
    <Box sx={{ maxWidth: 720, mx: 'auto' }}>
      <Paper elevation={0} sx={{ p: 3, mb: 2, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer, borderColor: 'transparent' }}>
        <Typography variant="overline">Seu identificador</Typography>
        <Stack direction="row" sx={{ alignItems: 'center' }}><Typography variant="h5" sx={{ flex: 1 }}>@{me.handle}</Typography>
          <Tooltip title="Copiar"><IconButton aria-label="copiar identificador" onClick={() => navigator.clipboard?.writeText(`@${me.handle}`)} sx={{ color: 'inherit' }}><ContentCopy /></IconButton></Tooltip></Stack>
        <Typography variant="caption">Passe esse identificador para quem quiser te adicionar (dá para trocar em Configurações → Perfil).</Typography>
      </Paper>

      <Paper elevation={0} sx={{ p: 2.5, mb: 2 }}>
        <Typography variant="subtitle1" sx={{ mb: 1.5 }}>Adicionar amigo</Typography>
        <Stack direction="row" spacing={1.5}>
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 0.5, px: 2, height: 48, borderRadius: 7, bgcolor: c.surfaceContainerHigh }}>
            <Typography color="text.secondary">@</Typography><InputBase fullWidth placeholder="identificador" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && q.trim() && send(q)} inputProps={{ 'aria-label': 'identificador do amigo' }} />
          </Box>
          <Button variant="contained" disabled={!q.trim()} onClick={() => send(q)}>Enviar pedido</Button>
        </Stack>
        {msg && <Alert severity={msg.ok ? 'success' : 'warning'} onClose={() => setMsg(null)} sx={{ mt: 1.5 }}>{msg.t}</Alert>}
      </Paper>

      {incoming.length > 0 && <Paper elevation={0} sx={{ p: 2.5, mb: 2 }}><Typography variant="subtitle1">Pedidos recebidos <Chip size="small" color="primary" label={incoming.length} /></Typography>
        {incoming.map((f) => row(f.from, <><Button size="small" onClick={() => respondFriend(f.id, false)}>Recusar</Button><Button size="small" variant="contained" onClick={() => respondFriend(f.id, true)}>Aceitar</Button></>))}</Paper>}
      {outgoing.length > 0 && <Paper elevation={0} sx={{ p: 2.5, mb: 2 }}><Typography variant="subtitle1">Pedidos enviados</Typography>
        {outgoing.map((f) => row(f.to, <Button size="small" onClick={() => respondFriend(f.id, false)}>Cancelar</Button>))}</Paper>}
      {suggestions.length > 0 && <Paper elevation={0} sx={{ p: 2.5, mb: 2 }}><Typography variant="subtitle1">Pessoas das suas mesas</Typography>
        {suggestions.map((id) => row(id, <Button size="small" variant="outlined" onClick={() => send(user(id)!.handle ?? id)}>Adicionar</Button>))}</Paper>}

      <Paper elevation={0} sx={{ p: 2.5 }}>
        <Typography variant="subtitle1">Amigos ({friends.length})</Typography>
        {friends.length === 0 ? <EmptyState title="Você ainda não tem amigos" body="Envie um pedido usando o identificador de alguém." />
          : friends.map((id) => row(id, <>
            <Tooltip title="Enviar mensagem"><IconButton aria-label={`mensagem para ${user(id)?.name}`} onClick={() => nav(`/social?c=${openDm(id)}`)}><Chat /></IconButton></Tooltip>
            <Tooltip title="Desfazer amizade"><IconButton aria-label={`remover ${user(id)?.name}`} onClick={() => { if (confirm(`Desfazer amizade com ${user(id)?.name}?`)) removeFriend(id); }}><PersonRemove /></IconButton></Tooltip></>))}
      </Paper>
    </Box>
  );
}
