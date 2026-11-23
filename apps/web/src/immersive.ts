import { create } from 'zustand';

/** Modo imersivo: só o mapa (sem barra lateral nem superior). Não é persistido: some ao sair do mapa. */
interface ImmersiveState { on: boolean; set: (on: boolean) => void }
export const useImmersive = create<ImmersiveState>((set) => ({ on: false, set: (on) => set({ on }) }));
