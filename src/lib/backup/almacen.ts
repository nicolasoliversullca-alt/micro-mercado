// Servicio de almacenamiento: guarda y lee los ZIP en una carpeta elegida por la persona (o los descarga si el navegador no permite carpetas).
import type { Almacen, Archivo } from './tipos';

export const soportaCarpeta = () => typeof (globalThis as any).showDirectoryPicker === 'function';

export function traducirError(e: any): string {
  const n = e?.name || '', m = String(e?.message || e || '');
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'No hay permiso para escribir en la carpeta. Vuelve a seleccionarla y acepta el permiso.';
  if (n === 'NotFoundError') return 'La carpeta seleccionada no está disponible (¿se desconectó el pendrive o se movió la carpeta?).';
  if (n === 'QuotaExceededError' || /quota|space|ENOSPC/i.test(m)) return 'No hay espacio suficiente en el disco.';
  if (n === 'NoModificationAllowedError' || n === 'InvalidStateError' || /lock|bloquead|busy/i.test(m)) return 'El archivo o la carpeta está bloqueado por otro programa.';
  if (n === 'AbortError') return 'El proceso se interrumpió.';
  if (n === 'ErrorZip') return m;
  return m || 'Error desconocido.';
}

export class AlmacenCarpeta implements Almacen {
  readonly tipo = 'carpeta' as const;
  constructor(private h: any) {}
  nombre() { return this.h?.name || 'Carpeta'; }
  ubicacion() { return 'Carpeta «' + this.nombre() + '»'; }
  async guardar(nombre: string, datos: Uint8Array) {
    const fh = await this.h.getFileHandle(nombre, { create: true });
    const w = await fh.createWritable();
    try { await w.write(datos); await w.close(); } catch (e) { try { await w.abort(); } catch { /* nada */ } throw e; }
  }
  async leer(nombre: string) { const f = await (await this.h.getFileHandle(nombre)).getFile(); return new Uint8Array(await f.arrayBuffer()); }
  async listar(): Promise<Archivo[]> {
    const out: Archivo[] = [];
    for await (const [nom, ent] of this.h.entries()) { if (ent.kind !== 'file') continue; const f = await ent.getFile(); out.push({ nombre: nom, bytes: f.size, modificado: f.lastModified }); }
    return out;
  }
  async eliminar(nombre: string) { await this.h.removeEntry(nombre); }
}

export class AlmacenDescarga implements Almacen {
  readonly tipo = 'descarga' as const;
  nombre() { return 'Descargas'; }
  ubicacion() { return 'Carpeta de descargas del navegador'; }
  async guardar(nombre: string, datos: Uint8Array) {
    const url = URL.createObjectURL(new Blob([datos as BlobPart], { type: 'application/zip' }));
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async leer(): Promise<Uint8Array> { throw new Error('Este modo solo descarga el archivo; no puede volver a leerlo.'); }
  async listar(): Promise<Archivo[]> { return []; }
  async eliminar() { /* el navegador no permite borrar descargas */ }
}

export async function permisoCarpeta(h: any, pedir: boolean): Promise<boolean> {
  try {
    if (!h) return false; const o = { mode: 'readwrite' };
    if ((await h.queryPermission?.(o)) === 'granted') return true;
    if (pedir && (await h.requestPermission?.(o)) === 'granted') return true;
  } catch { /* sin permiso */ }
  return false;
}
