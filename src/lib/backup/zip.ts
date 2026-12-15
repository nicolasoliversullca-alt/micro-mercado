// Servicio de compresión ZIP (sin librerías externas). Escribe y lee archivos .zip estándar y comprueba su integridad (CRC32).
const TE = new TextEncoder();
const TD = new TextDecoder('utf-8');
const TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export async function sha256(b: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));
  return Array.from(h).map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const aBytes = (s: string) => TE.encode(s);
export const aTexto = (b: Uint8Array) => TD.decode(b);
async function pasar(b: Uint8Array, tr: any): Promise<Uint8Array> { return new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(tr)).arrayBuffer()); }
const hayCS = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
export class ErrorZip extends Error { constructor(m: string) { super(m); this.name = 'ErrorZip'; } }
const fechaDos = (d: Date) => ({ t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), f: ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() });

export async function crearZip(archivos: { nombre: string; datos: Uint8Array }[], fecha = new Date()): Promise<Uint8Array> {
  const partes: Uint8Array[] = [], central: Uint8Array[] = []; let pos = 0; const { t, f } = fechaDos(fecha);
  for (const a of archivos) {
    const nom = TE.encode(a.nombre), crc = crc32(a.datos);
    let met = 0, dat = a.datos;
    if (hayCS() && a.datos.length > 64) { const c = await pasar(a.datos, new CompressionStream('deflate-raw')); if (c.length < a.datos.length) { met = 8; dat = c; } }
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, met, true); lh.setUint16(10, t, true); lh.setUint16(12, f, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, dat.length, true); lh.setUint32(22, a.datos.length, true); lh.setUint16(26, nom.length, true); lh.setUint16(28, 0, true);
    partes.push(new Uint8Array(lh.buffer), nom, dat);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, met, true); ch.setUint16(12, t, true); ch.setUint16(14, f, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, dat.length, true); ch.setUint32(24, a.datos.length, true); ch.setUint16(28, nom.length, true); ch.setUint32(42, pos, true);
    central.push(new Uint8Array(ch.buffer), nom);
    pos += 30 + nom.length + dat.length;
  }
  const tamC = central.reduce((s, x) => s + x.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, archivos.length, true); e.setUint16(10, archivos.length, true); e.setUint32(12, tamC, true); e.setUint32(16, pos, true);
  const todo = [...partes, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(todo.reduce((s, x) => s + x.length, 0)); let o = 0;
  for (const x of todo) { out.set(x, o); o += x.length; }
  return out;
}

const MAX_TOTAL = 800 * 1024 * 1024;
export async function leerZip(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
  if (buf.length < 22) throw new ErrorZip('El archivo está dañado o no es un ZIP.');
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let e = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new ErrorZip('El archivo está dañado: no se encontró el final del ZIP.');
  const n = v.getUint16(e + 10, true), off = v.getUint32(e + 16, true);
  if (n > 2000 || off >= buf.length) throw new ErrorZip('El archivo ZIP está dañado.');
  const out = new Map<string, Uint8Array>(); let p = off, total = 0;
  for (let i = 0; i < n; i++) {
    if (p + 46 > buf.length || v.getUint32(p, true) !== 0x02014b50) throw new ErrorZip('El archivo ZIP está dañado (directorio incompleto).');
    const met = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true);
    const nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const nombre = TD.decode(buf.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (nombre.startsWith('/') || nombre.includes('..') || nombre.includes('\\')) throw new ErrorZip('El ZIP contiene una ruta no permitida.');
    total += us; if (total > MAX_TOTAL) throw new ErrorZip('El archivo descomprimido es demasiado grande.');
    if (lo + 30 > buf.length || v.getUint32(lo, true) !== 0x04034b50) throw new ErrorZip('El archivo ZIP está dañado (entrada «' + nombre + '»).');
    const ini = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
    if (ini + cs > buf.length) throw new ErrorZip('El archivo ZIP está incompleto (se cortó la descarga o la copia).');
    const crudo = buf.subarray(ini, ini + cs); let dat: Uint8Array;
    if (met === 0) dat = crudo;
    else if (met === 8) { if (!hayCS()) throw new ErrorZip('Este navegador no puede abrir ZIP comprimidos.'); try { dat = await pasar(crudo, new DecompressionStream('deflate-raw')); } catch { throw new ErrorZip('El archivo ZIP está dañado (no se pudo descomprimir «' + nombre + '»).'); } }
    else throw new ErrorZip('El ZIP usa un método de compresión no compatible.');
    if (dat.length !== us || crc32(dat) !== crc) throw new ErrorZip('El archivo «' + nombre + '» está dañado (la verificación de integridad falló).');
    out.set(nombre, dat);
  }
  return out;
}
