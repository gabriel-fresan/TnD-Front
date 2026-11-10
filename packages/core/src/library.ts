import type { Character, ID, LibItem, LibKind, Permission, System, Table, User } from './types';
import { can } from './permissions';

export const EMOJI_MAX_BYTES = 140_000;
export const SOUND_MAX_BYTES = 700_000;
export const dataBytes = (uri: string) => Math.floor((uri.length - (uri.indexOf(',') + 1)) * 0.75);

/** Atalho :código: — minúsculas, sem acento, só a–z, 0–9 e _. */
export const normCode = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
export const uniqueCode = (items: LibItem[], code: string) => { const base = normCode(code) || 'item'; let c = base, n = 1; while (items.some((i) => i.code === c)) c = `${base.slice(0, 20)}_${++n}`; return c; };

/** Versão publicada (modo limpo): os sons de exemplo do catálogo (tons gerados) não aparecem no soundpad. */
let hideSamples = false;
export const hideSampleSounds = (on: boolean) => { hideSamples = on; };
const isSample = (i: LibItem) => hideSamples && i.kind === 'sound' && i.id.startsWith('l-') && i.uri.startsWith('data:audio/wav');

export type LibSource = 'system' | 'table' | 'personal';
export interface UsableItem { item: LibItem; source: LibSource; ownerId?: ID }
interface Ctx { systems: System[]; tables: Table[]; users: User[]; characters: Character[] }

/** Itens que `userId` pode usar. Sem mesa (conversa direta) só valem os pessoais avulsos. Itens pessoais ligados a um personagem só valem em mesas onde esse personagem está. */
export function usableLibrary(s: Ctx, tableId: ID | null, userId: ID, kind: LibKind): UsableItem[] {
  const mine = (s.users.find((u) => u.id === userId)?.library ?? []).filter((i) => i.kind === kind);
  const table = tableId ? s.tables.find((t) => t.id === tableId) : undefined;
  if (!table) return mine.filter((i) => !i.characterId).map((item) => ({ item, source: 'personal', ownerId: userId }));
  const use: Permission = kind === 'emoji' ? 'emoji.use' : 'sounds.use', pers: Permission = kind === 'emoji' ? 'emoji.personal' : 'sounds.personal';
  const out: UsableItem[] = [];
  if (can(table, userId, use)) {
    for (const item of table.library.filter((i) => i.kind === kind && !isSample(i))) out.push({ item, source: 'table' });
    for (const item of (s.systems.find((x) => x.id === table.systemId)?.library ?? []).filter((i) => i.kind === kind && !isSample(i))) out.push({ item, source: 'system' });
  }
  if (can(table, userId, pers)) {
    for (const item of mine) {
      const ch = item.characterId ? s.characters.find((c) => c.id === item.characterId) : null;
      if (!item.characterId || (ch && ch.tableId === table.id && ch.ownerId === userId)) out.push({ item, source: 'personal', ownerId: userId });
    }
  }
  return out;
}
/** Resolve :code: para o autor (precedência: mesa, sistema, pessoal). */
export const resolveEmoji = (s: Ctx, tableId: ID | null, authorId: ID, code: string) =>
  usableLibrary(s, tableId, authorId, 'emoji').find((u) => u.item.code === code);

export type EmojiToken = { t: 'text'; v: string } | { t: 'emoji'; code: string };
export function splitEmoji(text: string): EmojiToken[] {
  const out: EmojiToken[] = []; let last = 0;
  for (const m of text.matchAll(/:([a-z0-9_]{1,24}):/g)) {
    if (m.index! > last) out.push({ t: 'text', v: text.slice(last, m.index) });
    out.push({ t: 'emoji', code: m[1] }); last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

export const STANDARD_EMOJIS: { name: string; items: string[] }[] = [
  { name: 'Rostos', items: ['😀', '😂', '🥹', '😍', '😎', '🤔', '😅', '😭', '😡', '🥳', '😴', '🤯', '😈', '👀'] },
  { name: 'Gestos', items: ['👍', '👎', '👏', '🙏', '💪', '🤝', '👋', '🤞', '🫡', '✌️', '🤘', '🙌'] },
  { name: 'RPG', items: ['🎲', '⚔️', '🛡️', '🏹', '🪄', '🧙', '🐉', '💀', '🗡️', '🧪', '📜', '🏰', '🔥', '❄️', '⚡', '💎', '🪙', '🗝️'] },
];

/** Gera um WAV curto (bipe) como data URI — usado nos sons de exemplo. */
export function toneWav(freq: number, ms: number, vol = 0.4): string {
  const rate = 8000, n = Math.floor((rate * ms) / 1000), data = new Uint8Array(44 + n);
  const w32 = (o: number, v: number) => { data[o] = v & 255; data[o + 1] = (v >> 8) & 255; data[o + 2] = (v >> 16) & 255; data[o + 3] = (v >> 24) & 255; };
  const w16 = (o: number, v: number) => { data[o] = v & 255; data[o + 1] = (v >> 8) & 255; };
  [0x52, 0x49, 0x46, 0x46].forEach((b, i) => (data[i] = b)); w32(4, 36 + n); [0x57, 0x41, 0x56, 0x45, 0x66, 0x6d, 0x74, 0x20].forEach((b, i) => (data[8 + i] = b));
  w32(16, 16); w16(20, 1); w16(22, 1); w32(24, rate); w32(28, rate); w16(32, 1); w16(34, 8); [0x64, 0x61, 0x74, 0x61].forEach((b, i) => (data[36 + i] = b)); w32(40, n);
  for (let i = 0; i < n; i++) { const env = Math.min(1, i / 200, (n - i) / 400); data[44 + i] = 128 + Math.round(Math.sin((2 * Math.PI * freq * i) / rate) * 127 * vol * env); }
  let bin = ''; for (const b of data) bin += String.fromCharCode(b);
  const b64 = typeof btoa === 'function' ? btoa(bin) : '';
  return `data:audio/wav;base64,${b64}`;
}
