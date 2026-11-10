import { useEffect } from 'react';
import { create } from 'zustand';

interface FabState { fab: { label: string; onClick: () => void } | null; set: (f: FabState['fab']) => void }
export const useFabStore = create<FabState>((set) => ({ fab: null, set: (fab) => set({ fab }) }));
/** Registra o FAB estendido da página (M3). `label` nulo = sem FAB. Some quando a página sai. */
export function usePageFab(label: string | null, onClick: () => void) {
  const set = useFabStore((s) => s.set);
  useEffect(() => { set(label ? { label, onClick } : null); return () => set(null); }, [label, onClick, set]);
}
