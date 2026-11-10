import type { OutboxItem } from './types';

/** Contrato com o backend. Sem adapter, tudo fica local e a fila só cresce. */
export interface SyncAdapter {
  /** Envia a fila. Devolve os itens confirmados (os outros continuam na fila); sem retorno, todos contam como enviados. */
  push(items: OutboxItem[]): Promise<void | { done: OutboxItem[] }>;
  /** Opcional: envia/baixa os bytes de um arquivo (anexos de chat). Sem isto os arquivos ficam só no dispositivo. */
  upload?(id: string, data: Blob, meta?: { name: string; mime: string; /** mesa dona do arquivo (membros leem) */ tableId?: string }): Promise<void>;
  download?(id: string): Promise<Blob | undefined>;
}
let adapter: SyncAdapter | null = null;
export const setSyncAdapter = (a: SyncAdapter | null) => { adapter = a; };
export const hasSyncAdapter = () => adapter !== null;
export const syncAdapter = () => adapter;
/** Envia pela conexão configurada; devolve os itens confirmados, ou null sem conexão. */
export async function pushOutbox(items: OutboxItem[]): Promise<OutboxItem[] | null> {
  if (!adapter) return null;
  const r = await adapter.push(items);
  return r ? r.done : items;
}
