import { hasSyncAdapter, syncAdapter } from './sync';

/**
 * Arquivos (anexos de chat…) não cabem no JSON da mensagem: a mensagem guarda só os metadados e os bytes ficam num
 * armazenamento do dispositivo (IndexedDB na web), plugado aqui. Com um SyncAdapter que implemente `upload`/`download`,
 * os arquivos também vão e vêm do servidor; sem ele, ficam só neste dispositivo.
 */
export interface BlobStore { put(id: string, data: Blob): Promise<void>; get(id: string): Promise<Blob | undefined> }
let store: BlobStore | null = null;
export const setBlobStore = (s: BlobStore | null) => { store = s; };
export const hasBlobStore = () => store !== null;

/** Guarda o arquivo no dispositivo e, se houver servidor, envia em segundo plano. */
export async function putBlob(id: string, data: Blob, meta?: { name: string; mime: string; tableId?: string }): Promise<void> {
  if (!store) throw new Error('Sem armazenamento de arquivos neste dispositivo');
  await store.put(id, data);
  if (hasSyncAdapter()) void syncAdapter()?.upload?.(id, data, meta).catch(() => { /* a fila tenta de novo mais tarde */ });
}
/** Guarda só neste dispositivo (sem enviar). */
export const putLocalBlob = async (id: string, data: Blob) => { await store?.put(id, data); };
/** Lê o arquivo do dispositivo; se não estiver aqui, tenta baixar do servidor (e guarda). */
export async function getBlob(id: string): Promise<Blob | undefined> {
  const local = await store?.get(id);
  if (local) return local;
  const remote = await syncAdapter()?.download?.(id).catch(() => undefined);
  if (remote && store) await store.put(id, remote).catch(() => undefined);
  return remote;
}

/** Só o que está neste dispositivo (não consulta o servidor). */
export const getLocalBlob = async (id: string) => store?.get(id);
