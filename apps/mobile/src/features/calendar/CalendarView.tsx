import { useMemo, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Button, Chip, IconButton, Surface, Text, TextInput } from 'react-native-paper';
import { monthTitle, capitalize, CalEvent, Rsvp, Table, audienceMembers, can, isMember, occurrences, rsvpCounts, rsvpOf, toIcs, useApp, userName } from '@td/core';
import { EmptyState, FormDialog, Select, UserAvatar, SegmentedButtons } from '../../components/ui';
import { useM3 } from '../../theme';

const DAY = 86400000;
const startOfDay = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const fmtDay = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const pad = (n: number) => String(n).padStart(2, '0');
const dateStr = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const timeStr = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const parse = (d: string, t: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.trim()), h = /^(\d{1,2}):(\d{2})$/.exec(t.trim()); return m && h ? new Date(+m[1], +m[2] - 1, +m[3], +h[1], +h[2]).getTime() : NaN; };
const RSVP: { v: Rsvp; l: string }[] = [{ v: 'yes', l: 'Vou' }, { v: 'maybe', l: 'Talvez' }, { v: 'no', l: 'Não vou' }];
const REM = [{ value: '-1', label: 'Sem lembrete' }, { value: '15', label: '15 min antes' }, { value: '30', label: '30 min antes' }, { value: '60', label: '1 hora antes' }, { value: '1440', label: '1 dia antes' }];
interface Occ { ev: CalEvent; occ: number }

function EventForm({ visible, onClose, tables, tableId, channelId, initial, start }: { visible: boolean; onClose: () => void; tables: Table[]; tableId?: string; channelId?: string; initial?: CalEvent; start: number }) {
  const saveEvent = useApp((s) => s.saveEvent), deleteEvent = useApp((s) => s.deleteEvent), users = useApp((s) => s.users);
  const [f, setF] = useState<{ title: string; description: string; where: string; tableId: string; date: string; time: string; dur: string; aud: 'all' | 'roles' | 'members'; roleIds: string[]; memberIds: string[]; freq: string; until: string; reminder: string } | null>(null);
  if (visible && !f) { const e = initial; setF({ title: e?.title ?? '', description: e?.description ?? '', where: e?.where ?? '', tableId: e?.tableId ?? tableId ?? tables[0]?.id ?? '', date: dateStr(e?.start ?? start), time: timeStr(e?.start ?? start), dur: String(e?.durationMin ?? 180), aud: e?.audience.kind ?? 'all', roleIds: e?.audience.roleIds ?? [], memberIds: e?.audience.memberIds ?? [], freq: e?.recurrence?.freq ?? '', until: e?.recurrence?.until ? dateStr(e.recurrence.until) : '', reminder: String(e?.reminderMin ?? 60) }); }
  if (!visible && f) setF(null);
  const table = tables.find((t) => t.id === f?.tableId);
  const toggle = (k: 'roleIds' | 'memberIds', id: string) => setF((x) => x && ({ ...x, [k]: x[k].includes(id) ? x[k].filter((i) => i !== id) : [...x[k], id] }));
  const ts = f ? parse(f.date, f.time) : NaN;
  const valid = !!f && !!f.title.trim() && !!f.tableId && !Number.isNaN(ts) && Number(f.dur) > 0 && (f.aud !== 'roles' || f.roleIds.length > 0) && (f.aud !== 'members' || f.memberIds.length > 0);
  const shift = (days: number) => f && setF({ ...f, date: dateStr(new Date(`${f.date}T12:00`).getTime() + days * DAY) });
  return (
    <FormDialog visible={visible} title={initial ? 'Editar sessão' : 'Agendar sessão'} submitLabel={initial ? 'Salvar' : 'Agendar'} disabled={!valid} onDismiss={onClose}
      onSubmit={() => { if (!f || !valid) return; saveEvent({ id: initial?.id, tableId: f.tableId, channelId: initial?.channelId ?? channelId ?? tables.find((t) => t.id === f.tableId)?.channels.find((c) => c.kind === 'calendar')?.id ?? null, title: f.title.trim(), description: f.description, where: f.where.trim() || undefined, start: ts, durationMin: Number(f.dur),
        audience: f.aud === 'all' ? { kind: 'all' } : f.aud === 'roles' ? { kind: 'roles', roleIds: f.roleIds } : { kind: 'members', memberIds: f.memberIds },
        recurrence: f.freq ? { freq: f.freq as 'weekly', ...(f.until ? { until: new Date(`${f.until}T23:59`).getTime() } : {}) } : undefined, reminderMin: Number(f.reminder) < 0 ? null : Number(f.reminder) }); onClose(); }}>
      {f && <>
        <TextInput mode="outlined" label="Título" value={f.title} onChangeText={(v) => setF({ ...f, title: v })} />
        {!tableId && <Select label="Mesa" value={f.tableId} onChange={(v) => setF({ ...f, tableId: v, roleIds: [], memberIds: [] })} options={tables.map((t) => ({ value: t.id, label: t.name }))} />}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput mode="outlined" label="Data (AAAA-MM-DD)" value={f.date} onChangeText={(v) => setF({ ...f, date: v })} style={{ flex: 2 }} error={!/^\d{4}-\d{2}-\d{2}$/.test(f.date)} />
          <TextInput mode="outlined" label="Hora" value={f.time} onChangeText={(v) => setF({ ...f, time: v })} style={{ flex: 1 }} error={!/^\d{1,2}:\d{2}$/.test(f.time)} />
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}><Chip compact onPress={() => setF({ ...f, date: dateStr(Date.now()) })}>Hoje</Chip><Chip compact onPress={() => shift(-1)}>−1 dia</Chip><Chip compact onPress={() => shift(1)}>+1 dia</Chip><Chip compact onPress={() => shift(7)}>+1 semana</Chip></View>
        <TextInput mode="outlined" label="Duração (minutos)" keyboardType="numeric" value={f.dur} onChangeText={(v) => setF({ ...f, dur: v.replace(/\D/g, '') })} />
        <TextInput mode="outlined" label="Onde (opcional)" value={f.where} onChangeText={(v) => setF({ ...f, where: v })} />
        <TextInput mode="outlined" label="Descrição" multiline numberOfLines={2} value={f.description} onChangeText={(v) => setF({ ...f, description: v })} />
        <SegmentedButtons value={f.aud} onValueChange={(v) => setF({ ...f, aud: v as 'all' })} buttons={[{ value: 'all', label: 'Todos' }, { value: 'roles', label: 'Por cargo' }, { value: 'members', label: 'Membros' }]} />
        {f.aud === 'roles' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{table?.roles.map((r) => <Chip key={r.id} selected={f.roleIds.includes(r.id)} showSelectedCheck={false} onPress={() => toggle('roleIds', r.id)}>{r.name}</Chip>)}</View>}
        {f.aud === 'members' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{table?.members.map((m) => <Chip key={m.userId} avatar={<UserAvatar id={m.userId} size={22} />} selected={f.memberIds.includes(m.userId)} showSelectedCheck={false} onPress={() => toggle('memberIds', m.userId)}>{userName(users, m.userId)}</Chip>)}</View>}
        <Select label="Repetir" value={f.freq} onChange={(v) => setF({ ...f, freq: v })} options={[{ value: '', label: 'Não repete' }, { value: 'weekly', label: 'Toda semana' }, { value: 'biweekly', label: 'A cada 2 semanas' }, { value: 'monthly', label: 'Todo mês' }]} />
        {!!f.freq && <TextInput mode="outlined" label="Até (AAAA-MM-DD, opcional)" value={f.until} onChangeText={(v) => setF({ ...f, until: v })} />}
        <Select label="Lembrete" value={f.reminder} onChange={(v) => setF({ ...f, reminder: v })} options={REM} />
        {initial && <Button textColor="red" onPress={() => { deleteEvent(initial.id); onClose(); }}>Excluir sessão</Button>}
      </>}
    </FormDialog>
  );
}

function Detail({ o, table, canEdit, onClose, onEdit }: { o: Occ | null; table?: Table; canEdit: boolean; onClose: () => void; onEdit: () => void }) {
  const setRsvp = useApp((s) => s.setRsvp), users = useApp((s) => s.users), meId = useApp((s) => s.meId);
  const live = useApp((s) => s.events.find((e) => e.id === o?.ev.id));
  if (!o) return null;
  const ev = live ?? o.ev, ids = audienceMembers(table, ev), mine = rsvpOf(ev, o.occ, meId), cnt = rsvpCounts(ev, o.occ, table);
  const label = { yes: 'Vai', maybe: 'Talvez', no: 'Não vai' } as const;
  return (
    <FormDialog visible title={ev.title} submitLabel={canEdit ? 'Editar' : 'Fechar'} onDismiss={onClose} onSubmit={canEdit ? onEdit : onClose}>
      <Text>{fmtDay(o.occ)} · {fmtTime(o.occ)}–{fmtTime(o.occ + ev.durationMin * 60000)}</Text>
      <Text variant="bodySmall" style={{ opacity: 0.7 }}>{table?.name}{ev.where ? ` · ${ev.where}` : ''}</Text>
      {!!ev.description && <Text>{ev.description}</Text>}
      {ids.includes(meId) && <><Text variant="titleSmall">Sua resposta</Text><SegmentedButtons value={mine ?? ''} onValueChange={(v) => setRsvp(ev.id, o.occ, (v as Rsvp) === mine ? null : (v as Rsvp))} buttons={RSVP.map((r) => ({ value: r.v, label: r.l }))} /></>}
      <Text variant="titleSmall">Convidados · {cnt.yes} vão · {cnt.maybe} talvez · {cnt.no} não · {cnt.pending} sem resposta</Text>
      {ids.map((id) => { const r = rsvpOf(ev, o.occ, id); return <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><UserAvatar id={id} size={28} /><Text style={{ flex: 1 }}>{userName(users, id)}</Text><Chip compact>{r ? label[r] : 'sem resposta'}</Chip></View>; })}
    </FormDialog>
  );
}

/** Calendário de sessões (mês + agenda). Com `tableId` mostra só aquela mesa. */
export function CalendarView({ tableId, channelId }: { tableId?: string; channelId?: string }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId), allTables = useApp((s) => s.tables), events = useApp((s) => s.events);
  const tables = useMemo(() => allTables.filter((t) => isMember(t, meId) && (!tableId || t.id === tableId)), [allTables, meId, tableId]);
  const schedulable = tables.filter((t) => can(t, meId, 'sessions.schedule'));
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const [view, setView] = useState('month'); const [sel, setSel] = useState<number | null>(null);
  const [dlg, setDlg] = useState<{ initial?: CalEvent; start: number } | null>(null); const [detail, setDetail] = useState<Occ | null>(null);
  const visible = useMemo(() => events.filter((e) => tables.some((t) => t.id === e.tableId) && (!channelId || !e.channelId || e.channelId === channelId) && (audienceMembers(tables.find((t) => t.id === e.tableId), e).includes(meId) || can(tables.find((t) => t.id === e.tableId), meId, 'sessions.schedule'))), [events, tables, channelId, meId]);
  const first = new Date(month), gs = (() => { const g = new Date(first); g.setDate(1 - first.getDay()); return g.getTime(); })(), ge = gs + 42 * DAY;
  const occs = useMemo(() => visible.flatMap((ev) => occurrences(ev, gs, ge).map((occ) => ({ ev, occ }))).sort((a, b) => a.occ - b.occ), [visible, gs, ge]);
  const byDay = (d: number) => occs.filter((o) => o.occ >= d && o.occ < d + DAY);
  const agenda = useMemo(() => { const from = startOfDay(Date.now()); return visible.flatMap((ev) => occurrences(ev, from, from + 90 * DAY, 120).map((occ) => ({ ev, occ }))).sort((a, b) => a.occ - b.occ).slice(0, 60); }, [visible]);
  const today = startOfDay(Date.now()); const tableOf = (id: string) => allTables.find((t) => t.id === id);
  const list = sel ? byDay(sel) : agenda.slice(0, view === 'agenda' ? 60 : 5);
  const thisMonth = (() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime(); })();
  const schedule = () => setDlg({ start: (sel ?? Date.now()) + (sel ? 20 * 3600000 : 3600000) });
  const card = (o: Occ) => {
    const t = tableOf(o.ev.tableId), mine = rsvpOf(o.ev, o.occ, meId), cnt = rsvpCounts(o.ev, o.occ, t);
    return (
      <Surface key={`${o.ev.id}:${o.occ}`} elevation={1} style={{ borderRadius: 16 }}>
        <Pressable onPress={() => setDetail(o)} style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, alignItems: 'center' }}><Text variant="labelSmall" style={{ opacity: 0.7 }}>{new Date(o.occ).toLocaleDateString('pt-BR', { month: 'short' })}</Text><Text variant="headlineSmall">{new Date(o.occ).getDate()}</Text></View>
          <View style={{ flex: 1 }}><Text variant="titleSmall" numberOfLines={1}>{o.ev.title}{o.ev.recurrence ? ' ↻' : ''}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>{fmtTime(o.occ)}–{fmtTime(o.occ + o.ev.durationMin * 60000)}{!tableId && t ? ` · ${t.name}` : ''} · {cnt.yes} vão / {cnt.pending} sem resposta</Text></View>
          {mine && <Chip compact>{{ yes: 'Você vai', maybe: 'Talvez', no: 'Não vai' }[mine]}</Chip>}
        </Pressable>
      </Surface>
    );
  };
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton style={{ margin: 0 }} icon="chevron-left" accessibilityLabel="mês anterior" onPress={() => { const d = new Date(month); d.setMonth(d.getMonth() - 1); setMonth(d.getTime()); }} />
        <Text variant="titleMedium" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{monthTitle(month)}</Text>
        <IconButton style={{ margin: 0 }} icon="chevron-right" accessibilityLabel="próximo mês" onPress={() => { const d = new Date(month); d.setMonth(d.getMonth() + 1); setMonth(d.getTime()); }} />
        <IconButton style={{ margin: 0 }} icon="calendar-today" accessibilityLabel="voltar para hoje" disabled={month === thisMonth && !sel} onPress={() => { setMonth(thisMonth); setSel(null); }} />
        <IconButton style={{ margin: 0 }} icon="export-variant" accessibilityLabel="exportar .ics" disabled={!visible.length} onPress={() => Share.share({ title: 'sessoes-td.ics', message: toIcs(visible, allTables) })} />
      </View>
      <SegmentedButtons value={view} onValueChange={setView} buttons={[{ value: 'month', label: 'Mês' }, { value: 'agenda', label: 'Agenda' }]} />
      {view === 'month' && (
        <Surface elevation={1} style={{ borderRadius: 16, padding: 6 }}>
          <View style={{ flexDirection: 'row' }}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <Text key={i} variant="labelSmall" style={{ flex: 1, textAlign: 'center', opacity: 0.6 }}>{d}</Text>)}</View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {Array.from({ length: 42 }, (_, i) => gs + i * DAY).map((d) => {
              const inMonth = new Date(d).getMonth() === new Date(month).getMonth(), n = byDay(d).length, isSel = sel === d, isToday = d === today;
              return (
                <Pressable key={d} accessibilityLabel={new Date(d).toLocaleDateString('pt-BR')} onPress={() => setSel(isSel ? null : d)} style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center', opacity: inMonth ? 1 : 0.35 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: isSel ? c.secondaryContainer : isToday ? c.primary : 'transparent' }}><Text style={{ color: isToday && !isSel ? c.onPrimary : c.onSurface }}>{new Date(d).getDate()}</Text></View>
                  {n > 0 && <View style={{ position: 'absolute', bottom: 3, flexDirection: 'row', gap: 2 }}>{Array.from({ length: Math.min(n, 3) }).map((_, k) => <View key={k} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c.primary }} />)}</View>}
                </Pressable>
              );
            })}
          </View>
        </Surface>
      )}
      {/* "Agendar" fica no título da lista, visível sem rolar até o fim */}
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40 }}>
        <Text variant="titleSmall" style={{ flex: 1 }}>{sel ? capitalize(fmtDay(sel)) : 'Próximas sessões'}</Text>
        {schedulable.length > 0 && <Button mode="contained-tonal" compact icon="calendar-plus" onPress={schedule}>Agendar</Button>}
      </View>
      {list.length ? list.map(card) : <EmptyState title="Nada agendado" body={schedulable.length ? 'Toque em “Agendar”.' : 'Quando o mestre agendar, aparece aqui.'} />}
      <EventForm visible={!!dlg} onClose={() => setDlg(null)} tables={schedulable} tableId={tableId} channelId={channelId} initial={dlg?.initial} start={dlg?.start ?? Date.now()} />
      <Detail o={detail} table={detail ? tableOf(detail.ev.tableId) : undefined} canEdit={detail ? can(tableOf(detail.ev.tableId), meId, 'sessions.schedule') : false} onClose={() => setDetail(null)} onEdit={() => { if (detail) setDlg({ initial: detail.ev, start: detail.ev.start }); setDetail(null); }} />
    </View>
  );
}
