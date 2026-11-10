import type { WikiPage } from './types';

export type Inline =
  | { t: 'text'; v: string } | { t: 'link'; title: string; label: string }
  | { t: 'b'; v: string } | { t: 'i'; v: string } | { t: 'code'; v: string } | { t: 'tag'; v: string };
export type WikiBlock =
  | { kind: 'h'; level: 1 | 2 | 3; inline: Inline[] } | { kind: 'p'; inline: Inline[] } | { kind: 'li'; inline: Inline[] }
  | { kind: 'quote'; inline: Inline[] } | { kind: 'hr' };

const TOKEN = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|`([^`]+)`|(^|\s)#([A-Za-zÀ-ÿ0-9_\/-]+)/g;

export function parseInline(line: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    const start = m.index! + (m[6] !== undefined ? m[6].length : 0);
    if (start > last) out.push({ t: 'text', v: line.slice(last, start) });
    if (m[1]) out.push({ t: 'link', title: m[1].trim(), label: (m[2] ?? m[1]).trim() });
    else if (m[3]) out.push({ t: 'b', v: m[3] });
    else if (m[4]) out.push({ t: 'i', v: m[4] });
    else if (m[5]) out.push({ t: 'code', v: m[5] });
    else out.push({ t: 'tag', v: m[7] });
    last = m.index! + m[0].length;
  }
  if (last < line.length) out.push({ t: 'text', v: line.slice(last) });
  return out;
}

/** Markdown estilo Obsidian (subconjunto): #, ##, ###, listas, > citação, ---, **negrito**, *itálico*, `código`, #tag e [[links]]. */
export function parseWiki(body: string): WikiBlock[] {
  return body.split(/\r?\n/).filter((l) => l.trim()).map((l): WikiBlock => {
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    if (h) return { kind: 'h', level: h[1].length as 1 | 2 | 3, inline: parseInline(h[2]) };
    if (/^\s*([-*_])\1{2,}\s*$/.test(l)) return { kind: 'hr' };
    if (/^\s*>\s?/.test(l)) return { kind: 'quote', inline: parseInline(l.replace(/^\s*>\s?/, '')) };
    if (/^\s*[-*]\s+/.test(l)) return { kind: 'li', inline: parseInline(l.replace(/^\s*[-*]\s+/, '')) };
    return { kind: 'p', inline: parseInline(l) };
  });
}

export const findPageByTitle = (pages: WikiPage[], title: string) =>
  pages.find((p) => p.title.trim().toLowerCase() === title.trim().toLowerCase());

/** Todas as #tags do texto (sem repetição). */
export function extractTags(body: string): string[] {
  const set = new Set<string>();
  for (const l of body.split(/\r?\n/)) if (!/^#{1,3}\s/.test(l)) for (const m of l.matchAll(TOKEN)) if (m[7]) set.add(m[7]);
  return [...set];
}
/** Páginas que linkam para `page` via [[Título]]. */
export function backlinks(pages: WikiPage[], page: WikiPage): WikiPage[] {
  const t = page.title.trim().toLowerCase();
  return pages.filter((p) => p.id !== page.id && [...p.body.matchAll(/\[\[([^\]|]+)/g)].some((m) => m[1].trim().toLowerCase() === t));
}
/** Links de saída que ainda não existem. */
export function unresolvedLinks(pages: WikiPage[], page: WikiPage): string[] {
  return [...new Set([...page.body.matchAll(/\[\[([^\]|]+)/g)].map((m) => m[1].trim()).filter((t) => !findPageByTitle(pages, t)))];
}
export const outline = (body: string) =>
  body.split(/\r?\n/).flatMap((l) => { const h = /^(#{1,3})\s+(.*)$/.exec(l); return h ? [{ level: h[1].length, text: h[2].trim() }] : []; });

export interface WikiTree { root: WikiPage[]; folders: { name: string; pages: WikiPage[] }[]; }
export function buildTree(pages: WikiPage[]): WikiTree {
  const by = (a: WikiPage, b: WikiPage) => a.title.localeCompare(b.title, 'pt-BR');
  const folders = new Map<string, WikiPage[]>();
  for (const p of pages) if (p.folder?.trim()) (folders.get(p.folder.trim()) ?? folders.set(p.folder.trim(), []).get(p.folder.trim())!).push(p);
  return {
    root: pages.filter((p) => !p.folder?.trim()).sort(by),
    folders: [...folders.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([name, ps]) => ({ name, pages: ps.sort(by) })),
  };
}
