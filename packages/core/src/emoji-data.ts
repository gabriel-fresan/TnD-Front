/** Todos os emojis Unicode (nomes e termos de busca em português), carregados só quando o seletor abre. */
export interface EmojiEntry { e: string; label: string; tags: string[] }
export interface EmojiGroup { key: string; name: string; icon: string; items: EmojiEntry[] }

interface Raw { group?: number; label: string; unicode: string; order?: number; tags?: string[] }
const GROUPS: { key: string; name: string; icon: string }[] = [
  { key: 'smileys', name: 'Smileys e emoções', icon: '😀' }, { key: 'people', name: 'Pessoas e corpo', icon: '👋' },
  { key: 'component', name: 'Componentes', icon: '🏻' }, { key: 'animals', name: 'Animais e natureza', icon: '🐱' },
  { key: 'food', name: 'Comida e bebida', icon: '🍔' }, { key: 'travel', name: 'Viagens e lugares', icon: '✈️' },
  { key: 'activities', name: 'Atividades', icon: '⚽' }, { key: 'objects', name: 'Objetos', icon: '💡' },
  { key: 'symbols', name: 'Símbolos', icon: '❤️' }, { key: 'flags', name: 'Bandeiras', icon: '🏳️' },
];
let cache: Promise<EmojiGroup[]> | null = null;
export function loadEmojis(): Promise<EmojiGroup[]> {
  cache ??= import('emojibase-data/pt/compact.json').then((m) => {
    const raw = ((m as { default?: unknown }).default ?? m) as Raw[];
    const out: EmojiGroup[] = GROUPS.map((g) => ({ ...g, items: [] }));
    for (const r of [...raw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
      if (r.group === undefined || r.group === 2) continue;               // sem grupo / só os tons de pele soltos
      out[r.group]?.items.push({ e: r.unicode, label: r.label, tags: r.tags ?? [] });
    }
    return out.filter((g) => g.items.length);
  });
  cache.catch(() => { cache = null; });
  return cache;
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Busca por nome ou termo (sem acento, sem maiúsculas) em todos os grupos. */
export const searchEmojis = (groups: EmojiGroup[], q: string, limit = 240): EmojiEntry[] => {
  const n = norm(q.trim()); if (!n) return [];
  const out: EmojiEntry[] = [];
  for (const g of groups) for (const it of g.items) if (norm(it.label).includes(n) || it.tags.some((t) => norm(t).includes(n))) { out.push(it); if (out.length >= limit) return out; }
  return out;
};
