import { create } from 'zustand';
import { roll } from './dice';
import type { DiceRoll } from './types';

interface DiceState {
  notation: string; history: DiceRoll[]; last: DiceRoll | null;
  setNotation: (n: string) => void; rollNow: () => void;
}
export const useDiceStore = create<DiceState>((set, get) => ({
  notation: 'd20', history: [], last: null,
  setNotation: (notation) => set({ notation }),
  rollNow: () => {
    const r = roll(get().notation);
    set((s) => ({ last: r, history: [r, ...s.history].slice(0, 20) }));
  },
}));
