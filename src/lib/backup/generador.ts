// Servicio de generación: lee los datos y arma el paquete ZIP con sus metadatos.
import { aBytes, crearZip, sha256 } from './zip';
import type { Fuente, Manifiesto, TipoRespaldo } from './tipos';

const dos = (n: number) => String(n).padStart(2, '0');
const slug = (app: string) => app.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
export function nombreArchivo(app: string, d = new Date(), extra = '') {
  return slug(app) + '_Backup_' + d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()) + '_' + dos(d.getHours()) + dos(d.getMinutes()) + dos(d.getSeconds()) + extra + '.zip';
}
export const PATRON = (app: string) => new RegExp('^' + slug(app) + '_Backup_\\d{4}-\\d{2}-\\d{2}_\\d{6}(?:_\\d+)?\\.zip$');

export async function armarPaquete(f: Fuente, tipo: TipoRespaldo, progreso: (p: number, t: string) => void, ahora = new Date()) {
  const l = await f.leerTodo((p, t) => progreso(5 + p * 0.55, t));
  progreso(62, 'Preparando el archivo…');
  const dat = aBytes(JSON.stringify(l.datos)), conf = aBytes(JSON.stringify(l.configuracion ?? {}));
  const m: Manifiesto = {
    formato: 'micromercado-respaldo', versionFormato: 1, id: (crypto as any).randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2),
    app: f.app, versionApp: f.versionApp, versionDatos: f.versionDatos, origen: f.origen, creado: ahora.toISOString(), tipo, tablas: l.conteos, creadoPor: f.usuario?.(),
    archivos: [{ nombre: 'datos.json', sha256: await sha256(dat), bytes: dat.length }, { nombre: 'configuracion.json', sha256: await sha256(conf), bytes: conf.length }],
  };
  progreso(68, 'Comprimiendo…');
  const bytes = await crearZip([{ nombre: 'manifiesto.json', datos: aBytes(JSON.stringify(m, null, 2)) }, { nombre: 'datos.json', datos: dat }, { nombre: 'configuracion.json', datos: conf }], ahora);
  return { bytes, manifiesto: m };
}
