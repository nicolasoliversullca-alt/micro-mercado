// Pequeña base de datos del navegador (IndexedDB) para trabajar sin internet.
function open(): Promise<IDBDatabase | null> {
  return new Promise((res) => {
    try {
      const r = indexedDB.open('micromercado', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch { res(null); }
  });
}
export async function kvGet<T = any>(k: string): Promise<T | null> {
  const db = await open(); if (!db) return null;
  return new Promise((res) => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res((q.result as T) ?? null); q.onerror = () => res(null); } catch { res(null); } });
}
export async function kvSet(k: string, v: any): Promise<boolean> {
  const db = await open(); if (!db) return false;
  return new Promise((res) => { try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); } catch { res(false); } });
}
export async function kvDel(k: string): Promise<void> {
  const db = await open(); if (!db) return;
  try { db.transaction('kv', 'readwrite').objectStore('kv').delete(k); } catch { /* nada */ }
}
export async function kvKeys(): Promise<string[]> {
  const db = await open(); if (!db) return [];
  return new Promise((res) => { try { const q = db.transaction('kv').objectStore('kv').getAllKeys(); q.onsuccess = () => res((q.result as string[]) || []); q.onerror = () => res([]); } catch { res([]); } });
}
