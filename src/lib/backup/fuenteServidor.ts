// Fuente de datos de la app real: lee todas las tablas de Supabase y restaura con una sola función de la base de datos (todo o nada).
import { fetchAll } from '../api';
import { supabase } from '../supabase';
import type { Fuente } from './tipos';

export const VERSION_APP = '1.2.0';
export const VERSION_DATOS = 2;
const NEGOCIO = ['sucursales', 'empresa', 'productos', 'clientes', 'stock_sucursal', 'recibos', 'recibo_items', 'recibo_pagos', 'cliente_movimientos', 'anulaciones', 'proveedores', 'gastos_caja', 'compras', 'compra_items', 'mermas', 'controles_fisicos', 'control_fisico_items', 'garantias', 'movimientos_inventario', 'traspasos', 'traspaso_items'];
const CONFIG = ['perfiles', 'perfil_accesos', 'roles_plantilla'];

export function crearFuenteServidor(opts: { usuario: () => string; puedeCompleto: () => boolean }): Fuente {
  return {
    app: 'Micromercado', versionApp: VERSION_APP, versionDatos: VERSION_DATOS, origen: 'servidor', usuario: opts.usuario,
    async leerTodo(progreso) {
      if (!opts.puedeCompleto()) throw new Error('Solo un usuario con el permiso «Ver todas las sucursales» puede hacer un respaldo completo.');
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('No hay internet. El respaldo se lee desde el servidor.');
      const tablas: Record<string, any[]> = {}, conteos: Record<string, number> = {}, conf: Record<string, any> = {};
      const todas = [...NEGOCIO, ...CONFIG];
      for (let i = 0; i < todas.length; i++) {
        const t = todas[i]; progreso(i / todas.length * 100, 'Leyendo ' + t.replace(/_/g, ' ') + '…');
        const filas = await fetchAll((a, b) => supabase.from(t).select('*').range(a, b));
        if (NEGOCIO.includes(t)) { tablas[t] = filas; conteos[t] = filas.length; } else conf[t] = filas;
      }
      return { datos: { formato: 'micromercado-datos', version: VERSION_DATOS, tablas }, configuracion: { empresa: tablas.empresa?.[0] ?? null, sucursales: tablas.sucursales, ...conf, nota: 'Los usuarios y sus claves se conservan en Supabase; esta copia no los restaura.' }, conteos };
    },
    async restaurar(datos) {
      const { data, error } = await supabase.rpc('restaurar_respaldo', { p_datos: datos });
      if (error) throw new Error(error.message);
      return data as Record<string, number>;
    },
  };
}
