/** Storage plugável: localStorage na web, AsyncStorage no mobile. */
export interface KVStorage {
  getItem(k: string): Promise<string | null> | string | null;
  setItem(k: string, v: string): Promise<void> | void;
  removeItem(k: string): Promise<void> | void;
}
const memory = new Map<string, string>();
const memStorage: KVStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};
let adapter: KVStorage =
  typeof localStorage !== 'undefined' ? (localStorage as unknown as KVStorage) : memStorage;
export const setStorage = (s: KVStorage) => { adapter = s; };
/** Proxy estável usado pelo zustand/persist; resolve o adapter só em tempo de uso. */
export const storageProxy: KVStorage = {
  getItem: (k) => adapter.getItem(k),
  setItem: (k, v) => adapter.setItem(k, v),
  removeItem: (k) => adapter.removeItem(k),
};
