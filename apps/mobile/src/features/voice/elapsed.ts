import { useEffect, useState } from 'react';

/** Tempo desde `since` como "mm:ss" (ou "h:mm:ss"), atualizado a cada segundo. */
export function useElapsed(since: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!since) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [since]);
  if (!since) return '00:00';
  const t = Math.max(0, Math.floor((now - since) / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), r = t % 60, p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}
