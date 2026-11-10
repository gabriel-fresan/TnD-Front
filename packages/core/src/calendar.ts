import type { CalEvent, ID, Rsvp, Table } from './types';

const DAY = 86400000;
export function addMonths(ts: number, n: number): number {
  const d = new Date(ts), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d.getTime();
}
const nth = (ev: CalEvent, n: number) => {
  const r = ev.recurrence; if (!r) return ev.start;
  return r.freq === 'weekly' ? ev.start + n * 7 * DAY : r.freq === 'biweekly' ? ev.start + n * 14 * DAY : addMonths(ev.start, n);
};
/** Inícios (ms) das ocorrências que tocam o intervalo [from, to). */
export function occurrences(ev: CalEvent, from: number, to: number, max = 400): number[] {
  const dur = ev.durationMin * 60000, out: number[] = [];
  if (!ev.recurrence) return ev.start < to && ev.start + dur > from ? [ev.start] : [];
  for (let n = 0; n < max; n++) {
    const s = nth(ev, n);
    if (ev.recurrence.until && s > ev.recurrence.until) break;
    if (s >= to) break;
    if (s + dur > from) out.push(s);
  }
  return out;
}
export const nextOccurrence = (ev: CalEvent, now: number) => occurrences(ev, now, now + 400 * DAY, 400)[0];

/** Quem é convidado: todos, por cargo ou por membro. */
export function audienceMembers(t: Table | undefined, ev: CalEvent): ID[] {
  if (!t) return [];
  const all = t.members.map((m) => m.userId);
  if (ev.audience.kind === 'all') return all;
  if (ev.audience.kind === 'members') return all.filter((id) => ev.audience.memberIds?.includes(id));
  return t.members.filter((m) => (m.userId === t.gmId && ev.audience.roleIds?.includes('r-gm')) || m.roleIds.some((r) => ev.audience.roleIds?.includes(r))).map((m) => m.userId);
}
export const rsvpOf = (ev: CalEvent, occ: number, userId: ID): Rsvp | undefined => ev.rsvp[String(occ)]?.[userId];
export function rsvpCounts(ev: CalEvent, occ: number, t: Table | undefined) {
  const ids = audienceMembers(t, ev), c = { yes: 0, no: 0, maybe: 0, pending: 0 };
  for (const id of ids) { const r = rsvpOf(ev, occ, id); if (r) c[r]++; else c.pending++; }
  return c;
}

/** Lembretes a exibir agora: ocorrências cujo aviso (reminderMin) já começou e a sessão ainda não terminou. */
export function dueReminders(events: CalEvent[], tables: Table[], userId: ID, now: number) {
  const out: { ev: CalEvent; occ: number; minutes: number }[] = [];
  for (const ev of events) {
    if (ev.reminderMin == null) continue;
    const t = tables.find((x) => x.id === ev.tableId);
    if (!audienceMembers(t, ev).includes(userId)) continue;
    for (const occ of occurrences(ev, now, now + (ev.reminderMin + 1) * 60000, 3)) {
      if (occ - now <= ev.reminderMin * 60000 && occ + ev.durationMin * 60000 > now) out.push({ ev, occ, minutes: Math.round((occ - now) / 60000) });
    }
  }
  return out.sort((a, b) => a.occ - b.occ);
}

/* ---------- .ics ---------- */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
export function toIcs(events: CalEvent[], tables: Table[]): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//T&D Tables and Dices//PT-BR', 'CALSCALE:GREGORIAN'];
  for (const ev of events) {
    const t = tables.find((x) => x.id === ev.tableId);
    lines.push('BEGIN:VEVENT', `UID:${ev.id}@td-app`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(ev.start)}`, `DTEND:${utc(ev.start + ev.durationMin * 60000)}`,
      `SUMMARY:${esc(`${ev.title}${t ? ` — ${t.name}` : ''}`)}`);
    if (ev.description) lines.push(`DESCRIPTION:${esc(ev.description)}`);
    if (ev.where) lines.push(`LOCATION:${esc(ev.where)}`);
    if (ev.recurrence) lines.push(`RRULE:FREQ=${ev.recurrence.freq === 'monthly' ? 'MONTHLY' : 'WEEKLY'}${ev.recurrence.freq === 'biweekly' ? ';INTERVAL=2' : ''}${ev.recurrence.until ? `;UNTIL=${utc(ev.recurrence.until)}` : ''}`);
    if (ev.reminderMin != null) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(ev.title)}`, `TRIGGER:-PT${ev.reminderMin}M`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
