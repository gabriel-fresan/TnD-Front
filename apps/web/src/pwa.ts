import { useSyncExternalStore } from 'react';

/** App instalável (PWA): service worker para uso offline e o convite de instalação do navegador. */
interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>; }
let deferred: InstallEvent | null = null, installed = typeof matchMedia !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
const subs = new Set<() => void>(); const emit = () => subs.forEach((f) => f());

export function initPwa() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; installed = true; emit(); });
  // só em http(s) e na versão publicada (no app de desktop e em desenvolvimento não registra)
  if (import.meta.env.PROD && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const reg = () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => undefined); };
    if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);   // o app pode iniciar depois do evento load
  }
}

const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export type InstallState = { canPrompt: boolean; installed: boolean; ios: boolean; install: () => Promise<boolean> };
let snap: InstallState | null = null;
const get = (): InstallState => {
  if (!snap || snap.canPrompt !== !!deferred || snap.installed !== installed) snap = { canPrompt: !!deferred, installed, ios: ios() && !installed, install: async () => { if (!deferred) return false; await deferred.prompt(); const r = await deferred.userChoice; deferred = null; emit(); return r.outcome === 'accepted'; } };
  return snap;
};
export function useInstall(): InstallState { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, get, get); }
