// Servicio de respaldos: coordina generación, compresión, almacenamiento, validación, retención, historial y restauración.
import { AlmacenCarpeta, AlmacenDescarga, permisoCarpeta, soportaCarpeta, traducirError } from './almacen';
import { armarPaquete, nombreArchivo, PATRON } from './generador';
import { kvIdb, type Kv } from './kv';
import type { Almacen, Fuente, Historial, TipoRespaldo, Validado } from './tipos';
import { validarPaquete } from './validacion';

export const MAX_RESPALDOS = 30;
export type Progreso = (pct: number, texto: string) => void;
export interface Config { auto: boolean; horas: number }
export interface Resultado { ok: boolean; mensaje: string; error?: string; entrada?: Historial; avisos?: string[] }
export interface Estado {
  auto: boolean; horas: number; carpeta: string | null; modo: 'carpeta' | 'descarga'; soportaCarpeta: boolean; permiso: 'concedido' | 'pendiente' | 'sin-carpeta';
  ultimo: Historial | null; ultimoExitoso: Historial | null; guardados: number | null; ocupado: boolean;
}
const nuevoId = () => ((crypto as any).randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

export class ServicioRespaldo {
  private almacen: Almacen = new AlmacenDescarga();
  private handle: any = null; private permiso = false; private ocupado = false; private enUso = new Set<string>();
  cfg: Config = { auto: true, horas: 24 };
  constructor(private f: Fuente, private kv: Kv = kvIdb) {}

  private iniciado = false;
  async iniciar() {
    if (this.iniciado) return; this.iniciado = true;
    const c = await this.kv.get<Config>('bk_cfg'); if (c) this.cfg = { auto: c.auto !== false, horas: c.horas > 0 ? c.horas : 24 };
    const h = await this.kv.get<any>('bk_dir');
    if (h && soportaCarpeta()) { this.handle = h; this.permiso = await permisoCarpeta(h, false); this.almacen = new AlmacenCarpeta(h); }
  }
  /** Para pruebas o integraciones: usar un almacén ya preparado. */
  usarAlmacen(a: Almacen) { this.almacen = a; this.permiso = true; this.handle = a.tipo === 'carpeta' ? {} : null; }
  async guardarConfig(c: Partial<Config>) { this.cfg = { ...this.cfg, ...c }; await this.kv.set('bk_cfg', this.cfg); }

  async historial(): Promise<Historial[]> { return (await this.kv.get<Historial[]>('bk_hist')) || []; }
  async registroTecnico(): Promise<any[]> { return (await this.kv.get<any[]>('bk_log')) || []; }
  private async anotar(h: Historial) { const l = await this.historial(); l.unshift(h); await this.kv.set('bk_hist', l.slice(0, 500)); }
  private async marcarEliminado(nombre: string) { const l = await this.historial(); l.forEach((x) => { if (x.nombre === nombre) x.eliminado = true; }); await this.kv.set('bk_hist', l); }
  private async log(nivel: 'error' | 'aviso' | 'info', msg: string, detalle?: any) { const l = await this.registroTecnico(); l.unshift({ t: new Date().toISOString(), nivel, msg, detalle: detalle ? String(detalle?.stack || detalle) : undefined }); await this.kv.set('bk_log', l.slice(0, 300)); }

  async elegirCarpeta(): Promise<string> {
    if (!soportaCarpeta()) throw new Error('Este navegador no permite elegir una carpeta. Los respaldos se descargarán como archivo ZIP.');
    const h = await (globalThis as any).showDirectoryPicker({ mode: 'readwrite', id: 'respaldos-' + this.f.app.toLowerCase() });
    this.handle = h; this.permiso = await permisoCarpeta(h, true); await this.kv.set('bk_dir', h); this.almacen = new AlmacenCarpeta(h); return h.name;
  }
  async activarPermiso(): Promise<boolean> { this.permiso = await permisoCarpeta(this.handle, true); return this.permiso; }
  async quitarCarpeta() { this.handle = null; this.permiso = false; this.almacen = new AlmacenDescarga(); await this.kv.set('bk_dir', null); }

  async estado(): Promise<Estado> {
    const h = await this.historial(), resp = h.filter((x) => x.tipo !== 'restauracion');
    let guardados: number | null = null;
    if (this.almacen.tipo === 'carpeta' && this.permiso) { try { guardados = (await this.almacen.listar()).filter((a) => PATRON(this.f.app).test(a.nombre)).length; } catch { guardados = null; } }
    return { auto: this.cfg.auto, horas: this.cfg.horas, carpeta: this.almacen.tipo === 'carpeta' ? this.almacen.nombre() : null, modo: this.almacen.tipo, soportaCarpeta: soportaCarpeta(),
      permiso: this.almacen.tipo === 'descarga' ? 'sin-carpeta' : this.permiso ? 'concedido' : 'pendiente', ultimo: h[0] || null, ultimoExitoso: resp.find((x) => x.estado === 'exitoso') || null, guardados, ocupado: this.ocupado };
  }

  async respaldar(tipo: TipoRespaldo, progreso: Progreso = () => {}): Promise<Resultado> {
    if (this.ocupado) return { ok: false, mensaje: 'Ya hay un respaldo en curso.', error: 'Ya hay un respaldo en curso.' };
    if (this.almacen.tipo === 'carpeta' && !this.permiso) {
      const e = 'La carpeta de respaldos necesita tu permiso. Pulsa «Dar permiso a la carpeta» o selecciónala de nuevo.';
      await this.log('error', e); return { ok: false, mensaje: 'No se pudo completar el respaldo. La aplicación permanecerá abierta para proteger tu información.', error: e };
    }
    this.ocupado = true; const ahora = new Date(); let nombre = nombreArchivo(this.f.app, ahora), escrito = false, id = '';
    try {
      progreso(2, 'Preparando…');
      const { bytes, manifiesto } = await armarPaquete(this.f, tipo, progreso, ahora); id = manifiesto.id;
      progreso(72, 'Verificando el archivo…'); await validarPaquete(bytes, this.f, nombre);
      if (this.almacen.tipo === 'carpeta') { const ex = new Set((await this.almacen.listar()).map((a) => a.nombre)); let k = 2; while (ex.has(nombre)) nombre = nombreArchivo(this.f.app, ahora, '_' + String(k++).padStart(2, '0')); }
      progreso(80, 'Guardando en ' + this.almacen.ubicacion() + '…');
      await this.almacen.guardar(nombre, bytes); escrito = true;
      if (this.almacen.tipo === 'carpeta') {
        progreso(88, 'Comprobando lo guardado…');
        const leido = await this.almacen.leer(nombre); if (leido.length !== bytes.length) throw new Error('El archivo guardado no tiene el tamaño esperado.');
        await validarPaquete(leido, this.f, nombre);
      }
      const entrada: Historial = { id: nuevoId(), respaldoId: id, fecha: ahora.toISOString(), nombre, bytes: bytes.length, tipo, estado: 'exitoso', ubicacion: this.almacen.ubicacion() };
      await this.anotar(entrada);
      progreso(94, 'Limpiando respaldos antiguos…');
      const avisos: string[] = []; const lim = await this.limpiar(nombre); if (lim.aviso) { avisos.push(lim.aviso); await this.log('aviso', lim.aviso); }
      progreso(100, 'Listo');
      return { ok: true, mensaje: 'Respaldo realizado correctamente', entrada, avisos };
    } catch (e: any) {
      if (escrito && this.almacen.tipo === 'carpeta') { try { await this.almacen.eliminar(nombre); } catch { /* era solo el archivo nuevo, incompleto */ } }
      const causa = traducirError(e); await this.log('error', 'Respaldo fallido: ' + causa, e);
      const entrada: Historial = { id: nuevoId(), respaldoId: id, fecha: ahora.toISOString(), nombre, bytes: 0, tipo, estado: 'fallido', ubicacion: this.almacen.ubicacion(), error: causa };
      await this.anotar(entrada);
      return { ok: false, mensaje: 'No se pudo completar el respaldo. La aplicación permanecerá abierta para proteger tu información.', error: causa, entrada };
    } finally { this.ocupado = false; }
  }

  /** Conserva los últimos MAX_RESPALDOS. Solo se llama después de verificar el respaldo nuevo. Nunca toca el nuevo ni los que se están usando. */
  async limpiar(nuevo: string): Promise<{ borrados: string[]; aviso?: string }> {
    if (this.almacen.tipo !== 'carpeta') return { borrados: [] };
    let lista; try { lista = (await this.almacen.listar()).filter((a) => PATRON(this.f.app).test(a.nombre)); } catch (e) { return { borrados: [], aviso: 'No se pudo aplicar la limpieza de respaldos antiguos: ' + traducirError(e) }; }
    lista.sort((a, b) => (a.nombre < b.nombre ? -1 : 1));
    const sobran = lista.length - MAX_RESPALDOS; const borrados: string[] = []; const fallos: string[] = [];
    for (const a of lista) {
      if (borrados.length >= sobran) break;
      if (a.nombre === nuevo || this.enUso.has(a.nombre)) continue;
      try { await this.almacen.eliminar(a.nombre); borrados.push(a.nombre); await this.marcarEliminado(a.nombre); } catch (e) { fallos.push(a.nombre + ' (' + traducirError(e) + ')'); }
    }
    return { borrados, aviso: fallos.length ? 'No se pudo eliminar algunos respaldos antiguos: ' + fallos.join('; ') : undefined };
  }

  /** Si corresponde, hace el respaldo automático. Solo actúa con carpeta lista y permiso vigente (el navegador no deja escribir sin permiso). */
  async revisarAutomatico(progreso?: Progreso): Promise<Resultado | null> {
    if (!this.cfg.auto || this.ocupado) return null;
    if (this.almacen.tipo === 'carpeta' && !this.permiso) return null;
    const e = await this.estado(), u = e.ultimoExitoso ? new Date(e.ultimoExitoso.fecha).getTime() : 0;
    if (Date.now() - u < this.cfg.horas * 3600e3) return null;
    if (this.almacen.tipo !== 'carpeta') return null; // sin carpeta no se descargan archivos sin que la persona lo pida
    return this.respaldar('automatico', progreso);
  }

  async abrirArchivo(archivo: { name: string; arrayBuffer(): Promise<ArrayBuffer> }): Promise<Validado> {
    let buf: Uint8Array; try { buf = new Uint8Array(await archivo.arrayBuffer()); } catch (e) { await this.log('error', 'No se pudo leer el archivo elegido', e); throw new Error('No se pudo leer el archivo: ' + traducirError(e)); }
    try { return await validarPaquete(buf, this.f, archivo.name); } catch (e: any) { await this.log('error', 'Respaldo no válido (' + archivo.name + '): ' + e.message); throw e; }
  }

  async restaurar(v: Validado, progreso: Progreso = () => {}): Promise<Resultado> {
    if (this.ocupado) return { ok: false, mensaje: 'Hay otra operación en curso. Intenta de nuevo en un momento.', error: 'ocupado' };
    progreso(3, 'Creando un respaldo de seguridad del estado actual…');
    const previo = await this.respaldar('previo-restauracion', (p, t) => progreso(3 + p * 0.5, t));
    if (!previo.ok) return { ok: false, mensaje: 'No se restauró nada. No se pudo crear el respaldo de seguridad del estado actual, así que tus datos siguen como estaban.', error: previo.error };
    this.ocupado = true; if (this.almacen.tipo === 'carpeta') this.enUso.add(previo.entrada!.nombre);
    try {
      progreso(58, 'Preparando la restauración…');
      progreso(65, 'Restaurando los datos (no cierres la ventana)…');
      const cont = (await this.f.restaurar(v.datos)) || {};
      progreso(92, 'Comprobando que los datos principales estén disponibles…');
      for (const t of Object.keys(v.manifiesto.tablas)) { if (cont[t] !== undefined && cont[t] !== v.manifiesto.tablas[t]) throw new Error('La comprobación de «' + t + '» no coincide (' + cont[t] + ' en lugar de ' + v.manifiesto.tablas[t] + ').'); }
      const entrada: Historial = { id: nuevoId(), respaldoId: v.manifiesto.id, fecha: new Date().toISOString(), nombre: v.nombre || '(archivo elegido)', bytes: v.bytes, tipo: 'restauracion', estado: 'exitoso', ubicacion: 'Restaurado desde un archivo' };
      await this.anotar(entrada); progreso(100, 'Listo');
      return { ok: true, mensaje: 'Copia restaurada correctamente', entrada };
    } catch (e: any) {
      const causa = traducirError(e); await this.log('error', 'Restauración fallida: ' + causa, e);
      await this.anotar({ id: nuevoId(), respaldoId: v.manifiesto.id, fecha: new Date().toISOString(), nombre: v.nombre || '(archivo elegido)', bytes: v.bytes, tipo: 'restauracion', estado: 'fallido', ubicacion: 'Restaurado desde un archivo', error: causa });
      return { ok: false, mensaje: 'No se pudo restaurar. Tus datos anteriores se conservaron sin cambios.', error: causa };
    } finally { this.ocupado = false; if (previo.entrada) this.enUso.delete(previo.entrada.nombre); }
  }
}
