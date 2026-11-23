import type { Message, User } from './types';

/** Formatação de texto compartilhada entre web e celular (datas em pt-BR, prévias de mensagem e de wiki). */

export const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const startOfDay = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const sameDay = (a: number, b: number) => startOfDay(a) === startOfDay(b);
const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000);

/** "Novembro de 2026" (o toLocale devolve tudo em minúsculas e o CSS capitalize deixava "De" maiúsculo). */
export const monthTitle = (ms: number) => capitalize(new Date(ms).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));

/** Separador de dia no chat: "Hoje", "Ontem" ou "Sexta-feira, 27 de novembro" (com o ano se não for o atual). */
export function dayLabel(ms: number, now = Date.now()) {
  const diff = daysBetween(ms, now);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  const sameYear = new Date(ms).getFullYear() === new Date(now).getFullYear();
  return capitalize(new Date(ms).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) }));
}

/** Hora curta para listas de conversa: "14:05" hoje, "Ontem", "sex." na semana, "27/11" (ou "27/11/25") antes disso. */
export function shortWhen(ms: number, now = Date.now()) {
  const diff = daysBetween(ms, now);
  if (diff === 0) return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (diff === 1) return 'Ontem';
  if (diff > 1 && diff < 7) return new Date(ms).toLocaleDateString('pt-BR', { weekday: 'short' });
  const sameYear = new Date(ms).getFullYear() === new Date(now).getFullYear();
  return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', ...(sameYear ? {} : { year: '2-digit' }) });
}

/** Texto curto de uma mensagem (para listas): anexos sem texto viram "📎 imagem", "📎 2 anexos"… */
export function messageText(m: Pick<Message, 'text' | 'attachments'>) {
  const t = m.text.trim(); if (t) return t.replace(/\s+/g, ' ');
  const a = m.attachments ?? []; if (!a.length) return '';
  if (a.length > 1) return `📎 ${a.length} anexos`;
  const k = a[0].mime.startsWith('image/') ? 'Imagem' : a[0].mime.startsWith('video/') ? 'Vídeo' : a[0].mime.startsWith('audio/') ? 'Áudio' : a[0].name;
  return `📎 ${k}`;
}
/** "Você: oi" / "Alice: 📎 Imagem" / "Sem mensagens". */
export function messagePreview(m: Pick<Message, 'text' | 'attachments' | 'authorId'> | undefined, users: Pick<User, 'id' | 'name' | 'displayName'>[], meId: string) {
  if (!m) return 'Sem mensagens';
  const who = m.authorId === meId ? 'Você' : (() => { const u = users.find((x) => x.id === m.authorId); return u?.displayName || u?.name || 'Alguém'; })();
  return `${who}: ${messageText(m)}`;
}

/** Resumo de uma página de wiki para cards: sem títulos, marcadores de lista, links, ênfase nem #etiquetas (que já aparecem como chips). */
export function wikiSnippet(body: string, max = 150) {
  const parts: string[] = [];
  for (const raw of body.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l || /^#{1,6}\s/.test(l) || /^(-{3,}|\*{3,}|_{3,})$/.test(l) || /^```/.test(l)) continue;
    const item = /^([-*+]|\d+[.)])\s+/.test(l);
    const text = l.replace(/^([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/, '').replace(/^>\s?/, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a: string, b?: string) => b ?? a)
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(^|\s)#[\p{L}][\p{L}\p{N}_-]*/gu, '$1')
      .replace(/(\*\*|__|\*|~~|`)/g, '')
      .replace(/\s{2,}/g, ' ').trim();
    if (text) parts.push(item ? `• ${text}` : text);
  }
  const s = parts.join(' ');
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}
