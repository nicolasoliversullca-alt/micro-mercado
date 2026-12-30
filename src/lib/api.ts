import { supabase } from './supabase';
import { enqueue } from './outbox';
import { isNetErr, uuid } from './format';

const limpiar = (msg: string) => String(msg || 'Ocurrió un error.');

/** Sucursal en la que se está trabajando (la fija el programa al entrar o al cambiar de sucursal). */
export const trabajo = { id: '' };
/** Filtro de consulta/reportes: id de una sucursal, o '' para ver todas (solo quien tiene permiso). */
export const scope = { id: '' };
/** Agrega a una consulta el filtro de la sucursal elegida. */
export const sc = <T,>(q: T): T => (scope.id ? (q as any).eq('sucursal_id', scope.id) : q);
/** Funciones de la base de datos que trabajan "en una sucursal". */
const CON_SUCURSAL = new Set(['registrar_venta', 'guardar_compra', 'registrar_merma', 'guardar_control_fisico', 'importar_productos', 'importar_inventario', 'guardar_producto', 'agregar_producto_sucursal', 'quitar_producto_sucursal', 'borrar_producto', 'guardar_cliente', 'guardar_garantia', 'traspasar_mercaderia', 'registrar_gasto']);
const conSuc = (name: string, args: any) => (CON_SUCURSAL.has(name) && trabajo.id && !args?.p_sucursal_id ? { ...args, p_sucursal_id: trabajo.id } : args);

/** Llama a una función de la base de datos. Lanza un Error con mensaje claro. */
export async function rpc<T = any>(name: string, args: any = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name, conSuc(name, args));
  if (error) { const e: any = new Error(limpiar(error.message)); e.net = isNetErr(error); throw e; }
  return data as T;
}

/** Igual que rpc, pero si no hay internet guarda la operación y la envía después. */
export async function mutate<T = any>(name: string, args0: any, label: string): Promise<{ queued: boolean; data?: T }> {
  const args = conSuc(name, args0);
  if (!navigator.onLine) { await enqueue({ name, args, label }); return { queued: true }; }
  try { return { queued: false, data: await rpc<T>(name, args) }; }
  catch (e: any) { if (e.net) { await enqueue({ name, args, label }); return { queued: true }; } throw e; }
}

/** Lee todas las filas de una consulta (de 1000 en 1000). */
export async function fetchAll<T = any>(build: (from: number, to: number) => PromiseLike<{ data: any; error: any }>): Promise<T[]> {
  const out: T[] = []; const step = 1000;
  for (let i = 0; i < 200; i++) {
    const { data, error } = await build(i * step, i * step + step - 1);
    if (error) throw new Error(limpiar(error.message));
    out.push(...((data as T[]) || []));
    if (!data || data.length < step) break;
  }
  return out;
}

export async function resizeImage(file: Blob, max: number, type = 'image/jpeg', q = 0.85): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const img: HTMLImageElement = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo leer la imagen. Usa un archivo JPG o PNG.')); i.src = url; });
  const sc = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo preparar la imagen.'))), type, q));
}

/** Sube una imagen a la carpeta "imagenes" de Supabase y devuelve su dirección pública. */
export async function subirImagen(file: File, carpeta: 'productos' | 'logos' | 'fondos', max = 900): Promise<string> {
  const png = carpeta === 'logos';
  const blob = await resizeImage(file, max, png ? 'image/png' : 'image/jpeg');
  const path = `${carpeta}/${uuid()}.${png ? 'png' : 'jpg'}`;
  const { error } = await supabase.storage.from('imagenes').upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) throw new Error('No se pudo subir la imagen: ' + error.message);
  return supabase.storage.from('imagenes').getPublicUrl(path).data.publicUrl;
}
