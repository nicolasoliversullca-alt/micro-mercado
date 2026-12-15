export type TipoRespaldo = 'automatico' | 'manual' | 'previo-restauracion';
export interface ArchivoManifiesto { nombre: string; sha256: string; bytes: number }
export interface Manifiesto {
  formato: 'micromercado-respaldo'; versionFormato: 1; id: string; app: string; versionApp: string; versionDatos: number;
  origen: string; creado: string; tipo: TipoRespaldo; tablas: Record<string, number>; archivos: ArchivoManifiesto[]; creadoPor?: string;
}
export interface Lectura { datos: any; configuracion: any; conteos: Record<string, number> }
/** Lo único que cambia entre la app real y la vista previa: de dónde salen y adónde vuelven los datos. */
export interface Fuente {
  app: string; versionApp: string; versionDatos: number; origen: string; usuario?: () => string;
  leerTodo(progreso: (pct: number, texto: string) => void): Promise<Lectura>;
  restaurar(datos: any): Promise<Record<string, number> | void>;
}
export interface Archivo { nombre: string; bytes: number; modificado: number }
export interface Almacen {
  readonly tipo: 'carpeta' | 'descarga'; nombre(): string; ubicacion(): string;
  guardar(nombre: string, datos: Uint8Array): Promise<void>; leer(nombre: string): Promise<Uint8Array>;
  listar(): Promise<Archivo[]>; eliminar(nombre: string): Promise<void>;
}
export interface Historial {
  id: string; respaldoId: string; fecha: string; nombre: string; bytes: number; tipo: TipoRespaldo | 'restauracion';
  estado: 'exitoso' | 'fallido'; ubicacion: string; error?: string; eliminado?: boolean;
}
export interface Validado { manifiesto: Manifiesto; datos: any; configuracion: any; bytes: number; nombre: string; avisos: string[] }
