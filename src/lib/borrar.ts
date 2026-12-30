import { rpc } from './api';
import { nombreP } from './format';
import type { Prod } from './store';

/** Pregunta «¿Seguro que quieres borrar el producto?» y, si dice que sí, lo borra de la sucursal donde se trabaja.
 *  Devuelve el mensaje para mostrar, o '' si dijo que no. */
export async function borrarProducto(p: Prod, suc: { id: string; nombre: string } | undefined, dlg: { confirm: (t: string, m: string, ok?: string, no?: string) => Promise<boolean> }): Promise<string> {
  const n = nombreP(p);
  const extra = (p.stock !== 0 ? '\nTiene stock ' + p.stock + ' en esta sucursal: ese stock también se quita (queda anotado como ajuste).' : '') +
    '\nSi otras sucursales lo tienen, allí sigue igual. Las ventas y reportes anteriores no se borran.';
  if (!(await dlg.confirm('¿Seguro que quieres borrar el producto?', '«' + n + '» (código ' + p.codigo + ') se quitará de ' + (suc?.nombre || 'esta sucursal') + '.' + extra, 'Sí', 'No'))) return '';
  const r = await rpc<string>('borrar_producto', { p_producto_id: p.id, p_sucursal_id: suc?.id });
  return r === 'sucursal' ? 'Borrado de ' + (suc?.nombre || 'esta sucursal') + ': ' + n + ' (otras sucursales lo siguen teniendo).' : 'Producto borrado: ' + n + '.';
}
