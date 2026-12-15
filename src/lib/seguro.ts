import { kvGet, kvSet } from './idb';

/* Protección de los datos guardados en este equipo (cola de operaciones, catálogo y perfil).
   Se cifran con AES-GCM. La llave se crea en este equipo y no se puede exportar ni leer.
   Protege contra quien copie o lea los archivos del navegador; no reemplaza el bloqueo del equipo. */
const NOMBRE = '_llave_local';
let llave: Promise<CryptoKey | null> | null = null;
function getKey(): Promise<CryptoKey | null> {
  if (llave) return llave;
  llave = (async () => {
    try {
      if (!globalThis.crypto?.subtle) return null;
      let k = await kvGet<CryptoKey>(NOMBRE);
      if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); if (!(await kvSet(NOMBRE, k))) return null; }
      return k;
    } catch { return null; }
  })();
  return llave;
}
export async function sellar(v: any): Promise<any> {
  const k = await getKey(); if (!k) return v;
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(v)));
    return { __sello: 1, iv, data };
  } catch { return v; }
}
export async function abrir<T = any>(x: any): Promise<T | null> {
  if (!x) return null; if (!x.__sello) return x as T;
  const k = await getKey(); if (!k) return null;
  try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, k, x.data))) as T; } catch { return null; }
}
export const kvSetS = async (k: string, v: any) => kvSet(k, await sellar(v));
export const kvGetS = async <T = any>(k: string): Promise<T | null> => abrir<T>(await kvGet(k));
