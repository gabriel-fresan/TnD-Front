import { useState } from 'react';
import { Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Menu, MenuItem, Paper, Stack, TextField, Tooltip, Typography } from '@mui/material';
import DragIndicator from '@mui/icons-material/DragIndicator';
import ArrowUp from '@mui/icons-material/ArrowUpward';
import ArrowDown from '@mui/icons-material/ArrowDownward';
import Delete from '@mui/icons-material/DeleteOutline';
import Visibility from '@mui/icons-material/VisibilityOutlined';
import VisibilityOff from '@mui/icons-material/VisibilityOffOutlined';
import Lock from '@mui/icons-material/LockOutlined';
import LockOpen from '@mui/icons-material/LockOpenOutlined';
import { CHANNEL_KINDS, Channel, ChannelKind, HiddenFrom, Table, kindLabel, useApp, userName } from '@td/core';
import { CHANNEL_ICON } from '../../layout/Sidebar';
import { useM3 } from '../../theme';

function AccessDialog({ table, channel, onClose }: { table: Table; channel: Channel | null; onClose: () => void }) {
  const updateChannel = useApp((s) => s.updateChannel);
  const [draft, setDraft] = useState<{ id: string; description: string; view: string[]; write: string[] } | null>(null);
  if (channel && draft?.id !== channel.id) setDraft({ id: channel.id, description: channel.description ?? '', view: channel.access?.view ?? [], write: channel.access?.write ?? [] });
  const roles = table.roles.filter((r) => !r.locked);   // o dono sempre tem acesso
  const toggle = (k: 'view' | 'write', id: string) => setDraft((d) => d && ({ ...d, [k]: d[k].includes(id) ? d[k].filter((x) => x !== id) : [...d[k], id] }));
  const group = (k: 'view' | 'write', title: string, help: string) => (
    <Box><Typography variant="subtitle2">{title}</Typography><Typography variant="caption" color="text.secondary">{help}</Typography>
      <Stack direction="row" spacing={0.5} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.5 }}>
        {roles.map((r) => { const on = draft?.[k].includes(r.id); return <Chip key={r.id} label={r.name} size="small" onClick={() => toggle(k, r.id)} variant={on ? 'filled' : 'outlined'} sx={on ? { bgcolor: r.color, color: '#fff' } : { borderColor: r.color }} />; })}
      </Stack></Box>
  );
  return (
    <Dialog open={!!channel} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Acesso e descrição · {channel?.name}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2.5, pt: '8px !important' }}>
        <TextField label="Descrição (aparece no topo do canal)" value={draft?.description ?? ''} onChange={(e) => setDraft((d) => d && { ...d, description: e.target.value })} />
        {group('view', 'Quem pode ver', 'Nenhum cargo marcado = todos os cargos com acesso à mesa. O mestre sempre vê.')}
        {group('write', 'Quem pode escrever / agir', 'Chat: enviar mensagens · Mapa: editar · Wiki: editar ou propor · Voz: falar. Além da permissão do cargo.')}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" onClick={() => { if (channel && draft) updateChannel(table.id, channel.id, { description: draft.description.trim() || undefined, access: draft.view.length || draft.write.length ? { view: draft.view, write: draft.write } : undefined }); setDraft(null); onClose(); }}>Salvar</Button></DialogActions>
    </Dialog>
  );
}

/** Ocultar um canal ou uma categoria inteira: de todos, de cargos ou de pessoas específicas. */
function HideDialog({ table, target, onClose }: { table: Table; target: { kind: 'channel' | 'category'; id: string } | null; onClose: () => void }) {
  const s = useApp.getState(); const users = useApp((x) => x.users);
  const ent = target ? (target.kind === 'channel' ? table.channels.find((x) => x.id === target.id) : table.categories.find((x) => x.id === target.id)) : undefined;
  const [d, setD] = useState<{ id: string; all: boolean; roles: string[]; users: string[] } | null>(null);
  if (ent && d?.id !== ent.id) setD({ id: ent.id, all: !!ent.hidden, roles: ent.hiddenFrom?.roles ?? [], users: ent.hiddenFrom?.users ?? [] });
  const roles = table.roles.filter((r) => !r.locked); const people = table.members.filter((m) => m.userId !== table.gmId);
  const tog = (k: 'roles' | 'users', id: string) => setD((x) => x && ({ ...x, [k]: x[k].includes(id) ? x[k].filter((y) => y !== id) : [...x[k], id] }));
  const save = () => {
    if (!ent || !target || !d) return;
    const hiddenFrom: HiddenFrom | undefined = d.roles.length || d.users.length ? { roles: d.roles, users: d.users } : undefined;
    const patch = { hidden: d.all || undefined, hiddenFrom };
    if (target.kind === 'channel') s.updateChannel(table.id, ent.id, patch); else s.updateCategory(table.id, ent.id, patch);
    onClose();
  };
  return (
    <Dialog open={!!ent} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Ocultar {target?.kind === 'category' ? 'categoria' : 'canal'} · {ent?.name}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <Typography variant="body2" color="text.secondary">Ocultar some completamente: a pessoa não vê na barra, na busca nem consegue abrir pelo link. {target?.kind === 'category' ? 'Em uma categoria, vale para todos os canais dela. ' : ''}O mestre e quem gerencia canais sempre veem.</Typography>
        <FormControlLabel control={<Checkbox checked={d?.all ?? false} onChange={(_, v) => setD((x) => x && { ...x, all: v })} />} label="Ocultar de todos os membros" />
        <Box sx={{ opacity: d?.all ? 0.4 : 1, pointerEvents: d?.all ? 'none' : 'auto' }}>
          <Typography variant="subtitle2">Ocultar de cargos</Typography>
          <Stack direction="row" spacing={0.5} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.5 }}>{roles.map((r) => { const on = d?.roles.includes(r.id); return <Chip key={r.id} label={r.name} size="small" onClick={() => tog('roles', r.id)} variant={on ? 'filled' : 'outlined'} sx={on ? { bgcolor: r.color, color: '#fff' } : { borderColor: r.color }} />; })}</Stack>
          <Typography variant="subtitle2" sx={{ mt: 2 }}>Ocultar de pessoas</Typography>
          <Stack direction="row" spacing={0.5} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.5 }}>{people.map((m) => { const on = d?.users.includes(m.userId); return <Chip key={m.userId} label={userName(users, m.userId)} size="small" onClick={() => tog('users', m.userId)} variant={on ? 'filled' : 'outlined'} color={on ? 'primary' : 'default'} />; })}</Stack>
        </Box>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancelar</Button><Button variant="contained" onClick={save}>Salvar</Button></DialogActions>
    </Dialog>
  );
}

/** Editor de categorias e canais: criar, renomear, ordenar (setas ou arrastar), ocultar, restringir por cargo e excluir. */
export function ChannelEditor({ table }: { table: Table }) {
  const { c } = useM3();
  const s = useApp.getState();
  const [addMenu, setAddMenu] = useState<{ el: HTMLElement; cat: string } | null>(null);
  const [access, setAccess] = useState<Channel | null>(null);
  const [hide, setHide] = useState<{ kind: 'channel' | 'category'; id: string } | null>(null);
  const isHid = (e: { hidden?: boolean; hiddenFrom?: HiddenFrom }) => !!(e.hidden || e.hiddenFrom?.roles?.length || e.hiddenFrom?.users?.length);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const used = (k: ChannelKind) => table.channels.some((ch) => ch.kind === k);
  const drop = (catId: string, index: number) => { if (drag) s.placeChannel(table.id, drag, catId, index); setDrag(null); setOver(null); };

  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      <Typography variant="body2" color="text.secondary">Monte a estrutura da mesa: várias categorias e canais do mesmo tipo (mapa, voz, wiki, chat…) permitem grupos e mestres em paralelo. Arraste os canais ou use as setas.</Typography>
      {table.categories.map((cat, ci) => {
        const chs = table.channels.filter((ch) => ch.categoryId === cat.id);
        return (
          <Paper key={cat.id} elevation={0} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(`cat:${cat.id}`); } }} onDrop={(e) => { e.preventDefault(); drop(cat.id, chs.length); }}
            sx={{ p: 1.5, outline: over === `cat:${cat.id}` ? `2px dashed ${c.primary}` : 'none' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
              <TextField variant="standard" value={cat.name} onChange={(e) => s.renameCategory(table.id, cat.id, e.target.value)} slotProps={{ htmlInput: { 'aria-label': `nome da categoria ${cat.name}`, style: { fontWeight: 500 } } }} sx={{ flex: 1 }} />
              <Tooltip title="Subir categoria"><span><IconButton size="small" aria-label={`subir categoria ${cat.name}`} disabled={ci === 0} onClick={() => s.moveCategory(table.id, cat.id, -1)}><ArrowUp fontSize="small" /></IconButton></span></Tooltip>
              <Tooltip title="Descer categoria"><span><IconButton size="small" aria-label={`descer categoria ${cat.name}`} disabled={ci === table.categories.length - 1} onClick={() => s.moveCategory(table.id, cat.id, 1)}><ArrowDown fontSize="small" /></IconButton></span></Tooltip>
              <Tooltip title="Ocultar categoria de cargos ou pessoas"><IconButton size="small" aria-label={`ocultar categoria ${cat.name}`} onClick={() => setHide({ kind: 'category', id: cat.id })}>{isHid(cat) ? <VisibilityOff fontSize="small" color="primary" /> : <Visibility fontSize="small" />}</IconButton></Tooltip>
              <Button size="small" onClick={(e) => setAddMenu({ el: e.currentTarget, cat: cat.id })}>+ Canal</Button>
              <Tooltip title="Excluir categoria (os canais vão para outra)"><span><IconButton size="small" aria-label={`excluir categoria ${cat.name}`} onClick={() => s.deleteCategory(table.id, cat.id)}><Delete fontSize="small" /></IconButton></span></Tooltip>
            </Stack>
            {chs.length === 0 && <Typography variant="caption" color="text.secondary" sx={{ px: 1 }}>Sem canais — arraste um para cá ou use “+ Canal”.</Typography>}
            {chs.map((ch, i) => (
              <Box key={ch.id} draggable onDragStart={() => setDrag(ch.id)} onDragEnd={() => { setDrag(null); setOver(null); }}
                onDragOver={(e) => { if (drag && drag !== ch.id) { e.preventDefault(); e.stopPropagation(); setOver(ch.id); } }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(cat.id, i); }}
                sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 0.5, py: 0.25, borderRadius: 2, opacity: drag === ch.id ? 0.4 : 1, borderTop: over === ch.id ? `2px solid ${c.primary}` : '2px solid transparent', '&:hover': { bgcolor: c.surfaceContainerHighest } }}>
                <DragIndicator fontSize="small" sx={{ cursor: 'grab', color: c.onSurfaceVariant }} />
                <Box sx={{ display: 'flex', color: c.onSurfaceVariant }}>{CHANNEL_ICON[ch.kind]}</Box>
                <TextField variant="standard" value={ch.name} onChange={(e) => s.updateChannel(table.id, ch.id, { name: e.target.value })} slotProps={{ htmlInput: { 'aria-label': `nome do canal ${ch.name}` } }} sx={{ flex: 1 }} />
                <Chip size="small" variant="outlined" label={kindLabel(ch.kind)} />
                <Tooltip title={isHid(ch) ? 'Oculto para alguém (clique para ajustar)' : 'Visível para todos (clique para ocultar)'}><IconButton size="small" aria-label={`ocultar ${ch.name}`} aria-pressed={isHid(ch)} onClick={() => setHide({ kind: 'channel', id: ch.id })}>{isHid(ch) ? <VisibilityOff fontSize="small" color="primary" /> : <Visibility fontSize="small" />}</IconButton></Tooltip>
                <Tooltip title="Acesso por cargo e descrição"><IconButton size="small" aria-label={`acesso de ${ch.name}`} onClick={() => setAccess(ch)}>{(ch.access?.view?.length || ch.access?.write?.length) ? <Lock fontSize="small" color="primary" /> : <LockOpen fontSize="small" />}</IconButton></Tooltip>
                <IconButton size="small" aria-label={`subir ${ch.name}`} disabled={ci === 0 && i === 0} onClick={() => s.moveChannel(table.id, ch.id, -1)}><ArrowUp fontSize="small" /></IconButton>
                <IconButton size="small" aria-label={`descer ${ch.name}`} disabled={ci === table.categories.length - 1 && i === chs.length - 1} onClick={() => s.moveChannel(table.id, ch.id, 1)}><ArrowDown fontSize="small" /></IconButton>
                <IconButton size="small" aria-label={`excluir ${ch.name}`} onClick={() => s.deleteChannel(table.id, ch.id)}><Delete fontSize="small" /></IconButton>
              </Box>
            ))}
          </Paper>
        );
      })}
      <Box><Button variant="outlined" onClick={() => setNewCat('')}>Nova categoria</Button></Box>

      <Menu anchorEl={addMenu?.el} open={!!addMenu} onClose={() => setAddMenu(null)}>
        {CHANNEL_KINDS.map((k) => <MenuItem key={k.kind} disabled={!k.multiple && used(k.kind)} onClick={() => { if (addMenu) s.addChannel({ tableId: table.id, categoryId: addMenu.cat, kind: k.kind, name: k.label }); setAddMenu(null); }}>{k.label}{!k.multiple && used(k.kind) ? ' (já existe)' : ''}</MenuItem>)}
      </Menu>
      <Dialog open={newCat !== null} onClose={() => setNewCat(null)} fullWidth maxWidth="xs">
        <DialogTitle>Nova categoria</DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}><TextField autoFocus fullWidth label="Nome" value={newCat ?? ''} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && newCat?.trim()) { s.addCategory(table.id, newCat.trim()); setNewCat(null); } }} /></DialogContent>
        <DialogActions><Button onClick={() => setNewCat(null)}>Cancelar</Button><Button variant="contained" disabled={!newCat?.trim()} onClick={() => { s.addCategory(table.id, newCat!.trim()); setNewCat(null); }}>Criar</Button></DialogActions>
      </Dialog>
      <AccessDialog table={table} channel={access} onClose={() => setAccess(null)} />
      <HideDialog table={table} target={hide} onClose={() => setHide(null)} />
    </Stack>
  );
}
