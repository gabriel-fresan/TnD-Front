import { useEffect, useState } from 'react';
import { getBlob, setBlobStore } from '@td/core';

/** Armazenamento de arquivos do dispositivo (IndexedDB): anexos de chat ficam aqui, não no JSON das mensagens. */
const DB = 'td-files', STORE = 'blobs';
const open = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => { const db = await open(); return new Promise<T>((res, rej) => { const r = fn(db.transaction(STORE, mode).objectStore(STORE)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
setBlobStore({ put: async (id, data) => { await tx('readwrite', (s) => s.put(data, id)); }, get: (id) => tx<Blob | undefined>('readonly', (s) => s.get(id)) });

/** URL (blob:) de um arquivo guardado; `missing` = não existe neste dispositivo. */
export function useBlobUrl(id: string): { url?: string; state: 'loading' | 'ready' | 'missing' } {
  const [r, setR] = useState<{ url?: string; state: 'loading' | 'ready' | 'missing' }>({ state: 'loading' });
  useEffect(() => {
    let alive = true, made: string | undefined;
    setR({ state: 'loading' });
    getBlob(id).then((b) => { if (!alive) return; if (!b) return setR({ state: 'missing' }); made = URL.createObjectURL(b); setR({ url: made, state: 'ready' }); }).catch(() => alive && setR({ state: 'missing' }));
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [id]);
  return r;
}

export const fmtSize = (n: number) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
