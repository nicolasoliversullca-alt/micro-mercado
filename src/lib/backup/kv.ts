// Memoria del navegador (IndexedDB): historial, configuración y la carpeta elegida. Misma base que usa la app.
function abrir(): Promise<IDBDatabase | null> {
  return new Promise((res) => { try { const r = indexedDB.open('micromercado', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); } catch { res(null); } });
}
export interface Kv { get<T = any>(k: string): Promise<T | null>; set(k: string, v: any): Promise<boolean> }
export const kvIdb: Kv = {
  async get(k) { const db = await abrir(); if (!db) return null; return new Promise((res) => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res((q.result as any) ?? null); q.onerror = () => res(null); } catch { res(null); } }); },
  async set(k, v) { const db = await abrir(); if (!db) return false; return new Promise((res) => { try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); } catch { res(false); } }); },
};
