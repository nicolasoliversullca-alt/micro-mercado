export const MODS = ['Punto de venta', 'Productos', 'Inventario', 'Clientes', 'Compras', 'Proveedores', 'Caja', 'Reportes', 'Configuración'];
export const SUBS: Record<string, string[]> = {
  'Punto de venta': ['Ventas', 'Garantía'],
  Productos: ['Catálogo', 'Códigos de barras'],
  Inventario: ['Existencias y mermas', 'Control de inventario físico', 'Traspasos', 'Ajustar stock', 'Reiniciar inventario'],
  Caja: ['Registrar gastos', 'Anular gastos'],
  Configuración: ['Datos de la empresa', 'Usuarios', 'Exportación de Productos', 'Respaldo y sin internet', 'Manuales', 'Anulación de recibos', 'Sucursales', 'Ver todas las sucursales'],
};
export const allKeys = (): string[] => { const k: string[] = []; MODS.forEach((m) => { k.push(m); (SUBS[m] || []).forEach((s) => k.push(m + '>' + s)); }); return k; };
export const normMods = (a: string[]): string[] => {
  const o: string[] = [];
  MODS.forEach((m) => {
    const s = SUBS[m];
    if (s) { const ks = s.filter((x) => a.includes(m + '>' + x)); if (ks.length) { o.push(m); ks.forEach((x) => o.push(m + '>' + x)); } }
    else if (a.includes(m)) o.push(m);
  });
  return o;
};
export const ROLES: { r: string; d: string; mods: string[] }[] = [
  { r: 'Administrador', d: 'Acceso total al sistema, a todas las sucursales y a su configuración.', mods: allKeys() },
  { r: 'Supervisor', d: 'Supervisa ventas, inventario, compras y clientes de su sucursal; autoriza anulaciones y revisa los reportes.', mods: normMods(['Punto de venta', 'Punto de venta>Ventas', 'Punto de venta>Garantía', 'Productos', 'Productos>Catálogo', 'Productos>Códigos de barras', 'Inventario', 'Inventario>Existencias y mermas', 'Inventario>Control de inventario físico', 'Inventario>Traspasos', 'Inventario>Ajustar stock', 'Clientes', 'Compras', 'Proveedores', 'Caja', 'Caja>Registrar gastos', 'Caja>Anular gastos', 'Reportes', 'Configuración', 'Configuración>Anulación de recibos', 'Configuración>Manuales']) },
  { r: 'Contador', d: 'Revisa arqueos, gastos, compras, deudas de clientes y reportes; prepara el cierre mensual. No vende ni mueve stock.', mods: normMods(['Productos', 'Productos>Catálogo', 'Clientes', 'Compras', 'Proveedores', 'Caja', 'Caja>Registrar gastos', 'Caja>Anular gastos', 'Reportes']) },
  { r: 'Promotor', d: 'Cuida los productos: catálogo, etiquetas, compras a proveedores, existencias, mermas, conteos y traspasos.', mods: normMods(['Productos', 'Productos>Catálogo', 'Productos>Códigos de barras', 'Inventario', 'Inventario>Existencias y mermas', 'Inventario>Control de inventario físico', 'Inventario>Traspasos', 'Compras', 'Proveedores']) },
  { r: 'Vendedor de Caja', d: 'Atiende al cliente: vende, cobra, registra garantías y consulta clientes.', mods: normMods(['Punto de venta', 'Punto de venta>Ventas', 'Punto de venta>Garantía', 'Clientes']) },
];
export const sameMods = (a: string[], b: string[]) => [...a].sort().join('|') === [...b].sort().join('|');
export const HD: Record<string, string> = {
  'Punto de venta': 'Vender, cobrar y garantías', Productos: 'Catálogo y etiquetas', Inventario: 'Stock y movimientos',
  Clientes: 'Directorio y créditos', Compras: 'Mercadería recibida', Proveedores: 'Datos e historial', Caja: 'Gastos del negocio', Reportes: 'Arqueo de caja y ventas', Configuración: 'Datos del negocio',
  'Cambiar usuario': 'Entrar con otra cuenta',
};
export const HC: Record<string, string> = {
  'Punto de venta': '#bfe8cf', Productos: '#ffd9b8', Inventario: '#c9def8', Clientes: '#f7cde0', Compras: '#fff0b0', Proveedores: '#e3eab0', Caja: '#f5dcc0', Reportes: '#d9ccf5',
  Configuración: '#cfeeee', 'Cambiar usuario': '#f8d0cc',
};
export const hasMod = (claves: string[], m: string) => claves.some((k) => k === m || k.startsWith(m + '>'));
export const hasSub = (claves: string[], m: string, s: string) => claves.includes(m + '>' + s);
