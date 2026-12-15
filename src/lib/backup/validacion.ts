// Servicio de validación: comprueba que un ZIP no esté dañado y que sea compatible con esta app.
import { aTexto, leerZip, sha256 } from './zip';
import type { Fuente, Manifiesto, Validado } from './tipos';

export async function validarPaquete(buf: Uint8Array, fuente: Fuente, nombre = ''): Promise<Validado> {
  const arch = await leerZip(buf);
  const mb = arch.get('manifiesto.json'); if (!mb) throw new Error('No es un respaldo de ' + fuente.app + ': falta el archivo de metadatos (manifiesto.json).');
  let m: Manifiesto; try { m = JSON.parse(aTexto(mb)); } catch { throw new Error('Los metadatos del respaldo están dañados.'); }
  if (m?.formato !== 'micromercado-respaldo' || m.versionFormato !== 1) throw new Error('El archivo no es un respaldo de ' + fuente.app + ' o es de un formato que no conozco.');
  if (!m.id || !m.creado || !Array.isArray(m.archivos)) throw new Error('Los metadatos del respaldo están incompletos.');
  for (const a of m.archivos) {
    const d = arch.get(a.nombre); if (!d) throw new Error('Falta el archivo «' + a.nombre + '» dentro del respaldo.');
    if (d.length !== a.bytes || (await sha256(d)) !== a.sha256) throw new Error('El archivo «' + a.nombre + '» no coincide con su firma: el respaldo está dañado o fue modificado.');
  }
  const avisos: string[] = [];
  if (m.app !== fuente.app) throw new Error('Este respaldo pertenece a «' + m.app + '», no a ' + fuente.app + '.');
  if (m.origen !== fuente.origen) throw new Error('Este respaldo es de otro tipo de instalación (' + m.origen + ') y no se puede restaurar aquí.');
  if (m.versionDatos > fuente.versionDatos) throw new Error('El respaldo se creó con una versión más nueva del sistema (datos v' + m.versionDatos + '). Actualiza la aplicación antes de restaurarlo.');
  if (m.versionDatos < fuente.versionDatos) throw new Error('El respaldo es de una versión antigua (datos v' + m.versionDatos + ') que ya no es compatible.');
  if (m.versionApp !== fuente.versionApp) avisos.push('Se creó con la versión ' + m.versionApp + ' de la app (la actual es ' + fuente.versionApp + '). Los datos son compatibles.');
  const db = arch.get('datos.json'); if (!db) throw new Error('El respaldo no contiene los datos (datos.json).');
  let datos: any; try { datos = JSON.parse(aTexto(db)); } catch { throw new Error('Los datos del respaldo están dañados.'); }
  const cb = arch.get('configuracion.json'); let configuracion: any = null; try { configuracion = cb ? JSON.parse(aTexto(cb)) : null; } catch { avisos.push('La configuración guardada no se pudo leer.'); }
  return { manifiesto: m, datos, configuracion, bytes: buf.length, nombre, avisos };
}
