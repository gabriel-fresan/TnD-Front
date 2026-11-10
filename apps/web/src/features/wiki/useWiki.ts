import { useMemo } from 'react';
import { WikiPage, WikiScope, buildTree, can, useApp, visiblePages } from '@td/core';

export type WikiMode = 'edit' | 'propose' | 'read';
/** Páginas visíveis, permissões e árvore da wiki de um escopo (mesa ou sistema). `canWrite=false` (acesso ao canal) força leitura. */
export function useWiki(scope: WikiScope, canWrite = true) {
  const meId = useApp((s) => s.meId), pages = useApp((s) => s.pages), tables = useApp((s) => s.tables), systems = useApp((s) => s.systems);
  const table = scope.kind === 'table' ? tables.find((t) => t.id === scope.id) : undefined;
  const base: WikiMode = scope.kind === 'system'
    ? (systems.find((s) => s.id === scope.id)?.authorId === meId ? 'edit' : 'read')
    : can(table, meId, 'wiki.edit') ? 'edit' : can(table, meId, 'wiki.propose') ? 'propose' : 'read';
  const mode: WikiMode = canWrite ? base : 'read';
  const reviewer = scope.kind === 'table' && can(table, meId, 'wiki.review');
  const list = useMemo(() => visiblePages(pages, scope, meId, reviewer || mode === 'edit'), [pages, scope, meId, reviewer, mode]);
  const tree = useMemo(() => buildTree(list), [list]);
  const canEditPage = (p: WikiPage) => mode === 'edit' || (mode === 'propose' && p.authorId === meId);
  return { list, tree, mode, reviewer, canEditPage, canCreate: mode !== 'read', meId };
}
