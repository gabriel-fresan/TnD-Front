import { create } from 'zustand';
import type { ID, WikiScope } from './types';

export const scopeKey = (s: WikiScope) => `${s.kind}:${s.id}`;

/** Estado de interface da wiki (abas abertas, modo, painel lateral). Não persiste. */
interface WikiUi {
  tabs: Record<string, ID[]>; active: Record<string, ID | null>; mode: Record<ID, 'read' | 'edit'>; panel: boolean;
  open: (scope: string, id: ID, mode?: 'read' | 'edit') => void;
  close: (scope: string, id: ID) => void;
  setMode: (id: ID, m: 'read' | 'edit') => void;
  togglePanel: () => void;
}
export const useWikiUi = create<WikiUi>((set) => ({
  tabs: {}, active: {}, mode: {}, panel: false,
  open: (scope, id, mode) => set((s) => ({
    tabs: { ...s.tabs, [scope]: (s.tabs[scope] ?? []).includes(id) ? s.tabs[scope] : [...(s.tabs[scope] ?? []), id] },
    active: { ...s.active, [scope]: id }, mode: mode ? { ...s.mode, [id]: mode } : s.mode,
  })),
  close: (scope, id) => set((s) => {
    const tabs = (s.tabs[scope] ?? []).filter((x) => x !== id);
    return { tabs: { ...s.tabs, [scope]: tabs }, active: { ...s.active, [scope]: s.active[scope] === id ? tabs.at(-1) ?? null : s.active[scope] } };
  }),
  setMode: (id, m) => set((s) => ({ mode: { ...s.mode, [id]: m } })),
  togglePanel: () => set((s) => ({ panel: !s.panel })),
}));
