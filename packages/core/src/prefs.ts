import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storageProxy } from './storage';

export interface PrefsData {
  theme: 'system' | 'light' | 'dark'; density: 'comfortable' | 'compact';
  reminders: boolean; invites: boolean; mentions: boolean; sidebarCollapsed: boolean;
  /** Colunas do mural de notas (0 = automático). */
  notesColumns: number;
  /** Termos de Uso e Política de Privacidade aceitos neste aparelho (versão e quando). */
  legal: { version: string; at: number } | null;
}
/** Versão dos documentos legais (site/landing/termos|privacidade|cookies). Suba ao mudar o texto para pedir novo aceite. */
export const LEGAL_VERSION = '2026-12-02';
export const LEGAL_URLS = { terms: 'https://tablesanddices.com.br/termos', privacy: 'https://tablesanddices.com.br/privacidade', cookies: 'https://tablesanddices.com.br/cookies' } as const;
/** Preferências deste dispositivo (não sincronizam). */
export const usePrefs = create<PrefsData & { set: (p: Partial<PrefsData>) => void }>()(persist((set) => ({
  theme: 'system', density: 'comfortable', reminders: true, invites: true, mentions: true, sidebarCollapsed: false, notesColumns: 0, legal: null,
  set: (p) => set(p),
}), { name: 'td-prefs', version: 1, storage: createJSONStorage(() => storageProxy), skipHydration: true }));

/** Já aceitou a versão atual dos documentos? */
export const legalAccepted = (p: Pick<PrefsData, 'legal'>) => p.legal?.version === LEGAL_VERSION;
export const acceptLegal = () => usePrefs.getState().set({ legal: { version: LEGAL_VERSION, at: Date.now() } });
