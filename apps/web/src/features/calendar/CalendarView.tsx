import { useMemo, useState } from 'react';
import { Alert, Avatar, Box, Button, ButtonGroup, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, MenuItem, Paper, Radio, RadioGroup, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import Download from '@mui/icons-material/FileDownloadOutlined';
import Repeat from '@mui/icons-material/Repeat';
import { monthTitle, CalEvent, Rsvp, Table, audienceMembers, can, isMember, occurrences, rsvpCounts, rsvpOf, toIcs, useApp, userName } from '@td/core';
import { usePageFab } from '../../fab';
import { useM3 } from '../../theme';
import { EmptyState, UserAvatar } from '../../components/ui';

const DAY = 86400000;
const startOfDay = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const fmtDay = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const toLocalInput = (ms: number) => { const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const RSVP: { v: Rsvp; l: string }[] = [{ v: 'yes', l: 'Vou' }, { v: 'maybe', l: 'Talvez' }, { v: 'no', l: 'Não vou' }];
const REM = [{ v: -1, l: 'Sem lembrete' }, { v: 15, l: '15 minutos antes' }, { v: 30, l: '30 minutos antes' }, { v: 60, l: '1 hora antes' }, { v: 1440, l: '1 dia antes' }];

interface Occ { ev: CalEvent; occ: number }

function EventDialog({ open, onClose, tables, tableId, channelId, initial, start }: { open: boolean; onClose: () => void; tables: Table[]; tableId?: string; channelId?: string; initial?: CalEvent; start: number }) {
  const saveEvent = useApp((s) => s.saveEvent), deleteEvent = useApp((s) => s.deleteEvent), users = useApp((s) => s.users);
  const [f, setF] = useState<{ title: string; description: string; where: string; tableId: string; start: string; duration: number; aud: 'all' | 'roles' | 'members'; roleIds: string[]; memberIds: string[]; freq: '' | 'weekly' | 'biweekly' | 'monthly'; until: string; reminder: number } | null>(null);
  if (open && !f) {
    const e = initial;
    setF({ title: e?.title ?? '', description: e?.description ?? '', where: e?.where ?? '', tableId: e?.tableId ?? tableId ?? tables[0]?.id ?? '', start: toLocalInput(e?.start ?? start), duration: e?.durationMin ?? 180,
      aud: e?.audience.kind ?? 'all', roleIds: e?.audience.roleIds ?? [], memberIds: e?.audience.memberIds ?? [], freq: e?.recurrence?.freq ?? '', until: e?.recurrence?.until ? toLocalInput(e.recurrence.until).slice(0, 10) : '', reminder: e?.reminderMin ?? 60 });
  }
  if (!open && f) setF(null);
  const table = tables.find((t) => t.id === f?.tableId);
  const toggle = (k: 'roleIds' | 'memberIds', id: string) => setF((x) => x && ({ ...x, [k]: x[k].includes(id) ? x[k].filter((i) => i !== id) : [...x[k], id] }));
  const valid = !!f && !!f.title.trim() && !!f.tableId && !Number.isNaN(new Date(f.start).getTime()) && (f.aud !== 'roles' || f.roleIds.length > 0) && (f.aud !== 'members' || f.memberIds.length > 0);
  const save = () => {
    if (!f || !valid) return;
    saveEvent({ id: initial?.id, tableId: f.tableId, channelId: initial?.channelId ?? channelId ?? tables.find((t) => t.id === f.tableId)?.channels.find((c) => c.kind === 'calendar')?.id ?? null,
      title: f.title.trim(), description: f.description, where: f.where.trim() || undefined, start: new Date(f.start).getTime(), durationMin: f.duration,
      audience: f.aud === 'all' ? { kind: 'all' } : f.aud === 'roles' ? { kind: 'roles', roleIds: f.roleIds } : { kind: 'members', memberIds: f.memberIds },
      recurrence: f.freq ? { freq: f.freq, ...(f.until ? { until: new Date(`${f.until}T23:59`).getTime() } : {}) } : undefined, reminderMin: f.reminder < 0 ? null : f.reminder });
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{initial ? 'Editar sessão' : 'Agendar sessão'}</DialogTitle>
      {f && <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <TextField label="Título" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus />
        {!tableId && <TextField select label="Mesa" value={f.tableId} onChange={(e) => setF({ ...f, tableId: e.target.value, roleIds: [], memberIds: [] })} disabled={!!initial}>{tables.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}</TextField>}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label="Início" type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
          <TextField select label="Duração" value={f.duration} onChange={(e) => setF({ ...f, duration: Number(e.target.value) })} sx={{ width: 160 }}>{[60, 90, 120, 180, 240, 300].map((m) => <MenuItem key={m} value={m}>{m >= 60 ? `${m / 60} h` : `${m} min`}</MenuItem>)}</TextField>
        </Stack>
        <TextField label="Onde (opcional)" placeholder="Ex.: canal de voz da mesa" value={f.where} onChange={(e) => setF({ ...f, where: e.target.value })} />
        <TextField label="Descrição" multiline minRows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <Box>
          <Typography variant="subtitle2">Quem é convidado</Typography>
          <RadioGroup row value={f.aud} onChange={(e) => setF({ ...f, aud: e.target.value as 'all' })}>
            <FormControlLabel value="all" control={<Radio />} label="Toda a mesa" /><FormControlLabel value="roles" control={<Radio />} label="Por cargo" /><FormControlLabel value="members" control={<Radio />} label="Membros específicos" />
          </RadioGroup>
          {f.aud === 'roles' && <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5 }}>{table?.roles.map((r) => { const on = f.roleIds.includes(r.id); return <Chip key={r.id} label={r.name} onClick={() => toggle('roleIds', r.id)} variant={on ? 'filled' : 'outlined'} sx={on ? { bgcolor: r.color, color: '#fff' } : { borderColor: r.color }} />; })}</Stack>}
          {f.aud === 'members' && <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5 }}>{table?.members.map((m) => <Chip key={m.userId} avatar={<UserAvatar id={m.userId} size={24} />} label={userName(users, m.userId)} onClick={() => toggle('memberIds', m.userId)} variant={f.memberIds.includes(m.userId) ? 'filled' : 'outlined'} color={f.memberIds.includes(m.userId) ? 'primary' : 'default'} />)}</Stack>}
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField select label="Repetir" value={f.freq} onChange={(e) => setF({ ...f, freq: e.target.value as '' })} sx={{ flex: 1 }}><MenuItem value="">Não repete</MenuItem><MenuItem value="weekly">Toda semana</MenuItem><MenuItem value="biweekly">A cada 2 semanas</MenuItem><MenuItem value="monthly">Todo mês</MenuItem></TextField>
          {f.freq && <TextField label="Até (opcional)" type="date" value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />}
          <TextField select label="Lembrete" value={f.reminder} onChange={(e) => setF({ ...f, reminder: Number(e.target.value) })} sx={{ flex: 1 }}>{REM.map((r) => <MenuItem key={r.v} value={r.v}>{r.l}</MenuItem>)}</TextField>
        </Stack>
      </DialogContent>}
      <DialogActions>
        {initial && <Button color="error" onClick={() => { deleteEvent(initial.id); onClose(); }} sx={{ mr: 'auto' }}>Excluir</Button>}
        <Button onClick={onClose}>Cancelar</Button><Button variant="contained" disabled={!valid} onClick={save}>{initial ? 'Salvar' : 'Agendar'}</Button>
      </DialogActions>
    </Dialog>
  );
}

function Detail({ o, table, canEdit, onClose, onEdit }: { o: Occ; table?: Table; canEdit: boolean; onClose: () => void; onEdit: () => void }) {
  const setRsvp = useApp((s) => s.setRsvp), users = useApp((s) => s.users), meId = useApp((s) => s.meId);
  const ev = useApp((s) => s.events.find((e) => e.id === o.ev.id)) ?? o.ev;
  const ids = audienceMembers(table, ev), mine = rsvpOf(ev, o.occ, meId), counts = rsvpCounts(ev, o.occ, table);
  const label = { yes: 'Vai', maybe: 'Talvez', no: 'Não vai' } as const;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{ev.title}{ev.recurrence && <Repeat fontSize="small" sx={{ ml: 1, verticalAlign: -3 }} />}</DialogTitle>
      <DialogContent>
        <Typography>{fmtDay(o.occ)} · {fmtTime(o.occ)}–{fmtTime(o.occ + ev.durationMin * 60000)}</Typography>
        <Typography variant="body2" color="text.secondary">{table?.name}{ev.where ? ` · ${ev.where}` : ''}</Typography>
        {ev.description && <Typography sx={{ mt: 1.5, whiteSpace: 'pre-wrap' }}>{ev.description}</Typography>}
        {ids.includes(meId) && (
          <Box sx={{ mt: 2 }}><Typography variant="subtitle2" sx={{ mb: 0.5 }}>Sua resposta</Typography>
            <ToggleButtonGroup exclusive size="small" value={mine ?? null} onChange={(_, v) => setRsvp(ev.id, o.occ, v)}>{RSVP.map((r) => <ToggleButton key={r.v} value={r.v} aria-label={r.l}>{r.l}</ToggleButton>)}</ToggleButtonGroup></Box>
        )}
        <Typography variant="subtitle2" sx={{ mt: 2 }}>Convidados · {counts.yes} vão · {counts.maybe} talvez · {counts.no} não · {counts.pending} sem resposta</Typography>
        <Stack spacing={0.5} sx={{ mt: 1 }}>{ids.map((id) => { const r = rsvpOf(ev, o.occ, id); return (
          <Stack key={id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}><UserAvatar id={id} size={28} /><Typography sx={{ flex: 1 }}>{userName(users, id)}</Typography><Chip size="small" variant={r ? 'filled' : 'outlined'} color={r === 'yes' ? 'success' : r === 'no' ? 'error' : r === 'maybe' ? 'warning' : 'default'} label={r ? label[r] : 'sem resposta'} /></Stack>); })}</Stack>
      </DialogContent>
      <DialogActions>{canEdit && <Button onClick={onEdit}>Editar</Button>}<Button onClick={onClose}>Fechar</Button></DialogActions>
    </Dialog>
  );
}

/** Calendário de sessões: mês e agenda. Com `tableId` mostra só aquela mesa; sem, todas as suas mesas. */
export function CalendarView({ tableId, channelId }: { tableId?: string; channelId?: string }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId), allTables = useApp((s) => s.tables), events = useApp((s) => s.events);
  const tables = useMemo(() => allTables.filter((t) => isMember(t, meId) && (!tableId || t.id === tableId)), [allTables, meId, tableId]);
  const schedulable = tables.filter((t) => can(t, meId, 'sessions.schedule'));
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const [view, setView] = useState<'month' | 'agenda'>('month');
  const [sel, setSel] = useState<number | null>(null);
  const [dlg, setDlg] = useState<{ initial?: CalEvent; start: number } | null>(null);
  const [detail, setDetail] = useState<Occ | null>(null);
  usePageFab(schedulable.length ? 'Agendar sessão' : null, () => setDlg({ start: (sel ?? Date.now()) + (sel ? 20 * 3600000 : 3600000) }));

  const visible = useMemo(() => events.filter((e) => tables.some((t) => t.id === e.tableId) && (!channelId || !e.channelId || e.channelId === channelId)
    && (audienceMembers(tables.find((t) => t.id === e.tableId), e).includes(meId) || can(tables.find((t) => t.id === e.tableId), meId, 'sessions.schedule'))), [events, tables, channelId, meId]);
  const first = new Date(month), gridStart = new Date(first); gridStart.setDate(1 - first.getDay());
  const gs = gridStart.getTime(), ge = gs + 42 * DAY;
  const occs = useMemo(() => visible.flatMap((ev) => occurrences(ev, gs, ge).map((occ) => ({ ev, occ }))).sort((a, b) => a.occ - b.occ), [visible, gs, ge]);
  const byDay = (d: number) => occs.filter((o) => o.occ >= d && o.occ < d + DAY);
  const agenda = useMemo(() => { const from = startOfDay(Date.now()); return visible.flatMap((ev) => occurrences(ev, from, from + 90 * DAY, 120).map((occ) => ({ ev, occ }))).sort((a, b) => a.occ - b.occ).slice(0, 60); }, [visible]);
  const today = startOfDay(Date.now());
  const tableOf = (id: string) => allTables.find((t) => t.id === id);
  const exportIcs = () => { const blob = new Blob([toIcs(visible, allTables)], { type: 'text/calendar' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sessoes-td.ics'; a.click(); URL.revokeObjectURL(a.href); };

  const card = (o: Occ) => {
    const t = tableOf(o.ev.tableId), mine = rsvpOf(o.ev, o.occ, meId), cnt = rsvpCounts(o.ev, o.occ, t);
    return (
      <Paper key={`${o.ev.id}:${o.occ}`} elevation={0} onClick={() => setDetail(o)} sx={{ p: 1.5, cursor: 'pointer', display: 'flex', gap: 1.5, alignItems: 'center', '&:hover': { bgcolor: c.surfaceContainerHigh } }}>
        <Box sx={{ width: 52, textAlign: 'center' }}><Typography variant="caption" color="text.secondary">{new Date(o.occ).toLocaleDateString('pt-BR', { month: 'short' })}</Typography><Typography variant="h5" sx={{ lineHeight: 1 }}>{new Date(o.occ).getDate()}</Typography></Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap>{o.ev.title}{o.ev.recurrence && <Repeat sx={{ fontSize: 14, ml: 0.5, verticalAlign: -2 }} />}</Typography>
          <Typography variant="caption" color="text.secondary">{fmtTime(o.occ)}–{fmtTime(o.occ + o.ev.durationMin * 60000)}{!tableId && t ? ` · ${t.name}` : ''} · {cnt.yes} vão / {cnt.pending} sem resposta</Typography>
        </Box>
        {mine && <Chip size="small" label={{ yes: 'Você vai', maybe: 'Talvez', no: 'Não vai' }[mine]} color={mine === 'yes' ? 'success' : mine === 'no' ? 'error' : 'warning'} />}
      </Paper>
    );
  };

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2, flexWrap: 'wrap', rowGap: 1 }}>
        <ButtonGroup size="small" variant="outlined"><Button aria-label="mês anterior" onClick={() => { const d = new Date(month); d.setMonth(d.getMonth() - 1); setMonth(d.getTime()); }}><ChevronLeft /></Button><Button onClick={() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); setMonth(d.getTime()); setSel(null); }}>Hoje</Button><Button aria-label="próximo mês" onClick={() => { const d = new Date(month); d.setMonth(d.getMonth() + 1); setMonth(d.getTime()); }}><ChevronRight /></Button></ButtonGroup>
        <Typography variant="h6" sx={{ flex: 1 }}>{monthTitle(month)}</Typography>
        <ToggleButtonGroup exclusive size="small" value={view} onChange={(_, v) => v && setView(v)}><ToggleButton value="month">Mês</ToggleButton><ToggleButton value="agenda">Agenda</ToggleButton></ToggleButtonGroup>
        <Tooltip title="Exportar para Google/Apple Calendar (.ics)"><span><IconButton aria-label="exportar .ics" disabled={!visible.length} onClick={exportIcs}><Download /></IconButton></span></Tooltip>
      </Stack>
      {typeof Notification !== 'undefined' && Notification.permission === 'default' && <Alert severity="info" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => Notification.requestPermission()}>Ativar</Button>}>Ative as notificações do navegador para receber lembretes das sessões.</Alert>}

      {view === 'month' ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 300px' }, alignItems: 'start' }}>
          <Paper elevation={0} sx={{ overflow: 'hidden' }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', borderBottom: `1px solid ${c.outlineVariant}` }}>
              {['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((d) => <Typography key={d} variant="caption" color="text.secondary" sx={{ p: 1, textAlign: 'center' }}>{d}</Typography>)}
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
              {Array.from({ length: 42 }, (_, i) => gs + i * DAY).map((d) => {
                const inMonth = new Date(d).getMonth() === new Date(month).getMonth(), list = byDay(d), isSel = sel === d;
                return (
                  <Box key={d} component="button" aria-label={new Date(d).toLocaleDateString('pt-BR')} onClick={() => setSel(isSel ? null : d)} sx={{ minHeight: 92, p: 0.5, textAlign: 'left', border: 0, borderRight: `1px solid ${c.outlineVariant}`, borderBottom: `1px solid ${c.outlineVariant}`, bgcolor: isSel ? c.secondaryContainer : 'transparent', opacity: inMonth ? 1 : 0.45, cursor: 'pointer', color: 'inherit', font: 'inherit', '&:hover': { bgcolor: isSel ? c.secondaryContainer : c.surfaceContainerHigh } }}>
                    <Avatar sx={{ width: 24, height: 24, fontSize: 12, bgcolor: d === today ? c.primary : 'transparent', color: d === today ? c.onPrimary : c.onSurface }}>{new Date(d).getDate()}</Avatar>
                    {list.slice(0, 2).map((o) => <Box key={`${o.ev.id}${o.occ}`} onClick={(e) => { e.stopPropagation(); setDetail(o); }} sx={{ mt: 0.25, px: 0.5, borderRadius: 0.75, bgcolor: c.primaryContainer, color: c.onPrimaryContainer, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fmtTime(o.occ)} {o.ev.title}</Box>)}
                    {list.length > 2 && <Typography variant="caption" color="text.secondary">+{list.length - 2}</Typography>}
                  </Box>
                );
              })}
            </Box>
          </Paper>
          <Stack spacing={1}>
            <Typography variant="subtitle1">{sel ? fmtDay(sel) : 'Próximas sessões'}</Typography>
            {(sel ? byDay(sel) : agenda.slice(0, 6)).map(card)}
            {(sel ? byDay(sel) : agenda).length === 0 && <Typography variant="body2" color="text.secondary">Nada agendado.</Typography>}
            {sel && schedulable.length > 0 && <Button onClick={() => setDlg({ start: sel + 20 * 3600000 })}>Agendar neste dia</Button>}
          </Stack>
        </Box>
      ) : (
        <Stack spacing={1}>{agenda.length ? agenda.map(card) : <EmptyState title="Nenhuma sessão agendada" body={schedulable.length ? 'Use “Agendar sessão” para criar a primeira.' : 'Quando o mestre agendar, ela aparece aqui.'} />}</Stack>
      )}

      {dlg && <EventDialog open onClose={() => setDlg(null)} tables={schedulable} tableId={tableId} channelId={channelId} initial={dlg.initial} start={dlg.start} />}
      {detail && <Detail o={detail} table={tableOf(detail.ev.tableId)} canEdit={can(tableOf(detail.ev.tableId), meId, 'sessions.schedule')} onClose={() => setDetail(null)} onEdit={() => { setDlg({ initial: detail.ev, start: detail.ev.start }); setDetail(null); }} />}
    </Box>
  );
}
