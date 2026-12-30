import { supabase } from './supabase';
import { fetchAll, sc, scope, trabajo } from './api';
import { esc, fechaDe, fmtD, hoy, horaDe, m, mesTxt, nombreDeCorreo, nombreP, rows, sumBy } from './format';
import { printCtx, stamp, titulo } from './print';
import type { Prod } from './store';

export type VL = { fecha: string; hora: string; numero: number; recibo_id: string; codigo: string; descripcion: string; cantidad: number; precio_unitario: number; costo_unitario: number; usuario_id: string; usuario_correo: string; usuario_nombre: string; forma_pago: string };
const dia = (d: string, s = 0) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + s); return x.toISOString(); };
const firmas = (a = 'Responsable', n = '') => '<div class="firmas"><div><hr>' + a + (n ? '<br><b>' + esc(n) + '</b>' : '') + '</div><div><hr>Supervisor<br>Nombre y firma</div></div>';

export async function usuariosMap(): Promise<Map<string, { nombre: string; correo: string; rol: string }>> {
  const { data } = await supabase.from('perfiles').select('id,nombre,correo,rol');
  return new Map((data || []).map((p: any) => [p.id, { nombre: p.nombre, correo: p.correo, rol: p.rol }]));
}
export async function ventas(desde: string, hasta: string): Promise<VL[]> {
  const L = await fetchAll<any>((a, b) => sc(supabase.from('v_ventas_lineas').select('fecha,hora,numero,recibo_id,codigo,descripcion,cantidad,precio_unitario,costo_unitario,usuario_id,usuario_correo,usuario_nombre,forma_pago')).gte('fecha', desde).lte('fecha', hasta).order('fecha_hora').range(a, b));
  return L.map((l) => ({ ...l, cantidad: +l.cantidad, precio_unitario: +l.precio_unitario, costo_unitario: +l.costo_unitario }));
}
const mesIni = () => hoy().slice(0, 8) + '01';

/* ------------------ Punto de venta ------------------ */
export async function arqueo(d: string, uid?: string, usuarioActual = false): Promise<string | null> {
  let L = await ventas(d, d); if (uid) L = L.filter((l) => l.usuario_id === uid);
  if (!L.length) return usuarioActual ? titulo('Arqueo de caja', `<span data-f="${d}"></span>`) + stamp() + '<p>No hay ventas registradas.</p>' : null;
  const { data: pg } = await sc(supabase.from('v_pagos_recibo').select('recibo_id,efectivo,qr,credito')).eq('fecha', d);
  const rs = new Set(L.map((l) => l.recibo_id)); const P = (pg || []).filter((x: any) => rs.has(x.recibo_id));
  const T = { Efectivo: sumBy(P, (x: any) => +x.efectivo), QR: sumBy(P, (x: any) => +x.qr), 'Crédito': sumBy(P, (x: any) => +x.credito) };
  const u = sumBy(L, (l) => l.cantidad), g = sumBy(L, (l) => l.cantidad * l.precio_unitario); const ex = uid ? 0 : 1;
  const qn = uid ? (L[0].usuario_nombre || nombreDeCorreo(L[0].usuario_correo)) : 'Todos los usuarios';
  const cols: any[] = [['Hora', (x: VL) => x.hora], ['Recibo', (x: VL) => String(x.numero).padStart(6, '0')], ['Producto', (x: VL) => esc(x.descripcion)], ['Cant.', (x: VL) => x.cantidad, 'n'], ['Precio unit.', (x: VL) => m(x.precio_unitario), 'n'], ['Subtotal', (x: VL) => m(x.cantidad * x.precio_unitario), 'n'], ['Forma de pago', (x: VL) => x.forma_pago]];
  if (ex) cols.push(['Usuario', (x: VL) => esc(x.usuario_nombre)]);
  const pad = ex ? '<td></td>' : '';
  // gastos de caja pagados en efectivo ese día (los QR y transferencias no salen de la caja)
  let GE: Gasto[] = []; try { GE = (await gastos(d, d)).filter((g) => !g.anulado && g.forma_pago === 'efectivo' && (!uid || g.usuario_id === uid)); } catch { /* sin gastos */ }
  const gEf = sumBy(GE, (g) => g.monto);
  const bloqueG = GE.length ? '<p style="margin:12px 0 4px"><b>Gastos de caja pagados en efectivo</b></p>' + rows(GE, [['Hora', (g: Gasto) => g.hora], ['Categoría', (g: Gasto) => esc(g.categoria)], ['Detalle', (g: Gasto) => esc(g.descripcion)], ['Monto', (g: Gasto) => m(g.monto), 'n']]) +
    '<p><b>Efectivo vendido: ' + m(T.Efectivo) + ' − Gastos en efectivo: ' + m(gEf) + ' = Efectivo neto en caja: ' + m(T.Efectivo - gEf) + '</b></p>' : '';
  let f = '<tfoot><tr><td colspan="3">Total unidades vendidas</td><td class="n">' + u + '</td><td></td><td class="n">' + m(g) + '</td><td>Total general</td>' + pad + '</tr>';
  (['Efectivo', 'QR', 'Crédito'] as const).forEach((k) => { f += '<tr><td colspan="5">Total ' + k.toLowerCase() + '</td><td class="n">' + m((T as any)[k]) + '</td><td></td>' + pad + '</tr>'; });
  return titulo('Arqueo de caja', `<span data-f="${d}"></span>`) + stamp() + '<p class="role">Usuario: ' + esc(qn) + ' · ' + rs.size + ' recibos · ' + L.length + ' líneas vendidas</p>' + rows(L, cols).replace('</table>', f + '</tfoot></table>') + bloqueG + firmas(uid ? 'Vendedor' : 'Vendedores', uid ? qn : '');
}
export async function utilidadMes(): Promise<string | null> {
  const L = await ventas(mesIni(), hoy()); if (!L.length) return null;
  const A: Record<string, any> = {}; L.forEach((l) => { const a = A[l.codigo] || (A[l.codigo] = { c: l.codigo, n: l.descripcion, q: 0, v: 0, k: 0 }); a.q += l.cantidad; a.v += l.cantidad * l.precio_unitario; a.k += l.cantidad * l.costo_unitario; });
  const R = Object.values(A).map((a: any) => ({ ...a, u: a.v - a.k })).sort((a: any, b: any) => b.u - a.u).map((a: any, i: number) => ({ ...a, i: i + 1 }));
  return titulo('Productos por utilidad bruta – ' + mesTxt()) + stamp() + '<p class="role">Del mes a la fecha, de mayor a menor utilidad. Utilidad = ventas menos costo promedio.</p>' +
    rows(R, [['#', (a: any) => a.i, 'n'], ['Código', (a: any) => esc(a.c)], ['Producto', (a: any) => esc(a.n)], ['Unid.', (a: any) => a.q, 'n'], ['Ventas', (a: any) => m(a.v), 'n'], ['Costo', (a: any) => m(a.k), 'n'], ['Utilidad bruta', (a: any) => m(a.u), 'n'], ['Margen', (a: any) => (a.v ? (a.u / a.v) * 100 : 0).toFixed(1) + '%', 'n']]) +
    '<p><b>Ventas: ' + m(sumBy(R, (a: any) => a.v)) + ' · Costo: ' + m(sumBy(R, (a: any) => a.k)) + ' · Utilidad bruta total: ' + m(sumBy(R, (a: any) => a.u)) + '</b></p>';
}
export async function horarios(): Promise<string | null> {
  const d = new Date(); const ms: string[] = [], names: string[] = [];
  for (let k = 2; k >= 0; k--) { const x = new Date(d.getFullYear(), d.getMonth() - k, 1); ms.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0')); const s = x.toLocaleDateString('es-BO', { month: 'long' }); names.push(s.charAt(0).toUpperCase() + s.slice(1)); }
  const L = await ventas(ms[0] + '-01', hoy()); if (!L.length) return null;
  const H = ms.map((ym) => { const arr = Array(13).fill(0); const ds = new Set<string>(); L.forEach((l) => { if (l.fecha.slice(0, 7) !== ym) return; const hr = Math.min(20, Math.max(8, parseInt(l.hora.slice(0, 2), 10))); arr[hr - 8] += l.cantidad * l.precio_unitario; ds.add(l.fecha); }); const nd = Math.max(ds.size, 1); return arr.map((v: number) => v / nd); });
  const cols = ['#7aa6d9', '#8fd0a8', '#f0a35e']; const mx = Math.max(...H.flat()); const top = Math.max(Math.ceil(mx / 20) * 20, 20);
  const W = 720, HT = 300, ML = 52, MB = 44, MT = 16, MR = 10, pw = W - ML - MR, ph = HT - MT - MB, gw = pw / 13, bw = (gw - 8) / 3;
  let s = '<svg viewBox="0 0 ' + W + ' ' + HT + '" style="width:100%;color:var(--ink)" role="img" aria-label="Ventas promedio por hora en cada mes"><text x="4" y="10" font-size="11" fill="currentColor">Bs por día</text>';
  for (let g = 0; g <= 4; g++) { const yv = MT + ph * (1 - g / 4); s += '<line x1="' + ML + '" x2="' + (W - MR) + '" y1="' + yv + '" y2="' + yv + '" stroke="currentColor" stroke-opacity=".15"/><text x="' + (ML - 6) + '" y="' + (yv + 4) + '" text-anchor="end" font-size="11" fill="currentColor">' + Math.round((top * g) / 4) + '</text>'; }
  for (let hr = 0; hr < 13; hr++) { s += '<text x="' + (ML + hr * gw + gw / 2) + '" y="' + (HT - MB + 16) + '" text-anchor="middle" font-size="11" fill="currentColor">' + String(8 + hr).padStart(2, '0') + 'h</text>'; H.forEach((a, si) => { const bh = (a[hr] / top) * ph; s += '<rect x="' + (ML + hr * gw + 4 + si * bw) + '" y="' + (MT + ph - bh) + '" width="' + (bw - 1) + '" height="' + bh + '" fill="' + cols[si] + '"/>'; }); }
  s += '<text x="' + (ML + pw / 2) + '" y="' + (HT - 6) + '" text-anchor="middle" font-size="11" fill="currentColor">Hora del día</text></svg>';
  const lg = '<div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13px;margin:8px 0">' + names.map((n, i) => '<span><span style="display:inline-block;width:12px;height:12px;background:' + cols[i] + ';margin-right:6px"></span>' + n + '</span>').join('') + '</div>';
  const pk = H.map((a, i) => { let b = 0; a.forEach((v: number, j: number) => { if (v > a[b]) b = j; }); return '<p style="margin:2px 0;font-size:14px"><b>' + names[i] + ':</b> hora pico ' + String(8 + b).padStart(2, '0') + ':00–' + String(9 + b).padStart(2, '0') + ':00 (Bs ' + a[b].toFixed(2) + ' por día en promedio)</p>'; }).join('');
  return titulo('Horarios de mayores ventas por mes') + stamp() + '<p class="role">Venta promedio por día en cada hora, comparando los últimos 3 meses.</p>' + s + lg + pk;
}
export async function ventasMes(): Promise<string | null> {
  const L = await ventas(mesIni(), hoy()); if (!L.length) return null;
  const D: Record<string, any> = {}; L.forEach((l) => { const d = D[l.fecha] || (D[l.fecha] = { f: l.fecha, r: new Set(), q: 0, v: 0 }); d.r.add(l.recibo_id); d.q += l.cantidad; d.v += l.cantidad * l.precio_unitario; });
  const R = Object.keys(D).sort().map((f) => D[f]);
  return titulo('Ventas totales de ' + mesTxt() + ' a la fecha') + stamp() + rows(R, [['Fecha', (d: any) => fmtD(d.f)], ['Recibos', (d: any) => d.r.size, 'n'], ['Unidades', (d: any) => d.q, 'n'], ['Ventas', (d: any) => m(d.v), 'n']]) +
    '<p><b>' + sumBy(R, (d: any) => d.r.size) + ' recibos · ' + sumBy(R, (d: any) => d.q) + ' unidades · Total del mes a la fecha: ' + m(sumBy(R, (d: any) => d.v)) + '</b></p>';
}
export async function masVendidosMes(): Promise<string | null> {
  const L = await ventas(mesIni(), hoy()); if (!L.length) return null;
  const A: Record<string, any> = {}; L.forEach((l) => { const a = A[l.codigo] || (A[l.codigo] = { c: l.codigo, n: l.descripcion, q: 0, v: 0 }); a.q += l.cantidad; a.v += l.cantidad * l.precio_unitario; });
  const R = Object.values(A).sort((a: any, b: any) => b.q - a.q).map((a: any, i) => ({ ...a, i: i + 1 }));
  return titulo('Productos más vendidos de ' + mesTxt() + ' a la fecha') + stamp() + rows(R, [['#', (a: any) => a.i, 'n'], ['Código', (a: any) => esc(a.c)], ['Producto', (a: any) => esc(a.n)], ['Unidades', (a: any) => a.q, 'n'], ['Ventas', (a: any) => m(a.v), 'n']]);
}
export async function historico(d1: string, d2: string, cod: string): Promise<string | null> {
  let L = await ventas(d1, d2); if (cod) L = L.filter((l) => l.codigo === cod); if (!L.length) return null;
  const t = titulo('Histórico de ventas por producto', `<span data-d1="${d1}" data-d2="${d2}"></span>`);
  if (cod) {
    const D: Record<string, any> = {}; L.forEach((l) => { const d = D[l.fecha] || (D[l.fecha] = { f: l.fecha, r: new Set(), q: 0, v: 0 }); d.r.add(l.recibo_id); d.q += l.cantidad; d.v += l.cantidad * l.precio_unitario; });
    const R = Object.keys(D).sort().map((f) => D[f]);
    return t + stamp() + '<p class="role">Producto: <b>' + esc(cod) + ' · ' + esc(L[0].descripcion) + '</b></p>' + rows(R, [['Fecha', (d: any) => fmtD(d.f)], ['Recibos', (d: any) => d.r.size, 'n'], ['Unidades', (d: any) => d.q, 'n'], ['Ventas', (d: any) => m(d.v), 'n']]) + '<p><b>' + sumBy(R, (d: any) => d.q) + ' unidades · Total vendido: ' + m(sumBy(R, (d: any) => d.v)) + '</b></p>';
  }
  const A: Record<string, any> = {}; L.forEach((l) => { const a = A[l.codigo] || (A[l.codigo] = { c: l.codigo, n: l.descripcion, q: 0, v: 0, r: new Set() }); a.q += l.cantidad; a.v += l.cantidad * l.precio_unitario; a.r.add(l.recibo_id); });
  const R = Object.values(A).sort((a: any, b: any) => b.v - a.v).map((a: any, i) => ({ ...a, i: i + 1 }));
  return t + stamp() + '<p class="role">Todos los productos vendidos en el rango elegido.</p>' + rows(R, [['#', (a: any) => a.i, 'n'], ['Código', (a: any) => esc(a.c)], ['Producto', (a: any) => esc(a.n)], ['Recibos', (a: any) => a.r.size, 'n'], ['Unidades', (a: any) => a.q, 'n'], ['Ventas', (a: any) => m(a.v), 'n']]) +
    '<p><b>' + R.length + ' productos · ' + sumBy(R, (a: any) => a.q) + ' unidades · Total vendido: ' + m(sumBy(R, (a: any) => a.v)) + '</b></p>';
}

/* ------------------ Productos e inventario ------------------ */
export function todosProductos(P: Prod[]): string {
  const lo = P.filter((x) => x.stock <= x.stock_minimo).length;
  return titulo('Todos los productos') + stamp() + rows(P, [['Código', (x) => esc(x.codigo)], ['Descripción', (x) => esc(x.descripcion)], ['Tamaño', (x) => esc(x.tamano)], ['Precio', (x) => m(x.precio_venta), 'n'], ['Mín.', (x) => x.stock_minimo, 'n'], ['Estado', (x) => (x.stock <= x.stock_minimo ? 'Stock bajo' : 'Normal')]]) + '<p><b>' + P.length + '</b> productos · <b>' + lo + '</b> con stock bajo</p>';
}
export async function masVendidos(): Promise<string | null> {
  const L = await ventas('2000-01-01', hoy()); if (!L.length) return null;
  const A: Record<string, any> = {}; L.forEach((l) => { const a = A[l.codigo] || (A[l.codigo] = { c: l.codigo, n: l.descripcion, q: 0, v: 0 }); a.q += l.cantidad; a.v += l.cantidad * l.precio_unitario; });
  const R = Object.values(A).sort((a: any, b: any) => b.q - a.q).map((a: any, i) => ({ ...a, i: i + 1 }));
  return titulo('Productos más vendidos') + stamp() + rows(R, [['#', (a: any) => a.i, 'n'], ['Código', (a: any) => esc(a.c)], ['Producto', (a: any) => esc(a.n)], ['Unidades', (a: any) => a.q, 'n'], ['Ventas', (a: any) => m(a.v), 'n']]);
}
export function inventarioExistente(P: Prod[]): string {
  return titulo('Lista de inventario existente') + stamp() + rows(P, [['Código', (x) => esc(x.codigo)], ['Producto', (x) => esc(nombreP(x))], ['Stock', (x) => x.stock, 'n'], ['Precio de compra', (x) => { const k = x.ultimo_costo && x.ultimo_costo > 0 ? x.ultimo_costo : x.costo_promedio; return k > 0 ? m(k) : 'Falta'; }, 'n'], ['Precio de venta', (x) => m(x.precio_venta), 'n'], ['Costo promedio', (x) => m(x.costo_promedio), 'n'], ['Valor', (x) => m(x.costo_promedio * x.stock), 'n']]) +
    '<p><b>' + sumBy(P, (x) => x.stock) + '</b> unidades · Valor total: <b>' + m(sumBy(P, (x) => x.costo_promedio * x.stock)) + '</b></p>';
}
export function bajoMinimo(P: Prod[]): string {
  const L = P.filter((x) => x.stock <= x.stock_minimo);
  return titulo('Productos bajo el stock mínimo') + stamp() + (L.length ? rows(L, [['Código', (x) => esc(x.codigo)], ['Producto', (x) => esc(nombreP(x))], ['Stock', (x) => x.stock, 'n'], ['Mínimo', (x) => x.stock_minimo, 'n'], ['Faltante', (x) => Math.max(x.stock_minimo - x.stock, 0), 'n']]) + '<p><b>' + L.length + '</b> productos por reponer</p>' : '<p>Ningún producto está bajo su stock mínimo.</p>');
}
export function controlBlanco(P: Prod[]): string {
  const bl = () => '<span class="blank">&nbsp;</span>';
  return titulo('Control de inventario físico') + stamp() + rows(P, [['Código', (x) => esc(x.codigo)], ['Producto', (x) => esc(nombreP(x))], ['Stock en sistema', (x) => x.stock, 'n'], ['Conteo físico', bl], ['Diferencia', bl], ['Observación', () => '<span class="blank" style="min-width:140px">&nbsp;</span>']]) + firmas('Responsable del conteo');
}
export async function mermas(d: string | null): Promise<string | null> {
  const dd = d || hoy(); const um = await usuariosMap();
  const { data } = await sc(supabase.from('mermas').select('fecha_hora,cantidad,motivo,observacion,usuario_id,productos(codigo,descripcion)')).gte('fecha_hora', dia(dd)).lt('fecha_hora', dia(dd, 1)).order('fecha_hora');
  const L = data || []; if (d && !L.length) return null;
  return titulo('Mermas registradas', `<span data-f="${dd}"></span>`) + stamp() + (L.length ? rows(L, [['Hora', (o: any) => horaDe(o.fecha_hora)], ['Código', (o: any) => esc(o.productos?.codigo)], ['Producto', (o: any) => esc(o.productos?.descripcion)], ['Cant.', (o: any) => o.cantidad, 'n'], ['Motivo', (o: any) => o.motivo], ['Observación', (o: any) => esc(o.observacion)], ['Usuario', (o: any) => esc(um.get(o.usuario_id)?.nombre)]]) +
    '<p><b>' + sumBy(L, (o: any) => o.cantidad) + '</b> unidades en <b>' + L.length + '</b> ajustes</p>' + firmas() : '<p>No hay mermas registradas.</p>');
}
export function controlRep(c: any): string {
  const it = c.control_fisico_items || []; let n = 0, df = 0; it.forEach((i: any) => { if (i.conteo_fisico !== null) { n++; df += i.conteo_fisico - i.stock_sistema; } });
  const dfh = (d: number | null) => (d === null ? '' : '<b class="' + (d < 0 ? 'low' : '') + '">' + (d > 0 ? '+' : '') + d + '</b>');
  return titulo('Control de inventario físico realizado', `<span data-f="${fechaDe(c.fecha_hora)}"></span>`) + stamp() + '<p class="role">Fecha del control: ' + fmtD(fechaDe(c.fecha_hora)) + ' ' + horaDe(c.fecha_hora) + ' · Responsable: ' + esc(c.responsable) + (c.supervisor ? ' · Supervisor: ' + esc(c.supervisor) : '') + '</p>' +
    rows(it, [['Código', (i: any) => esc(i.codigo)], ['Producto', (i: any) => esc(i.descripcion)], ['Stock sistema', (i: any) => i.stock_sistema, 'n'], ['Conteo físico', (i: any) => (i.conteo_fisico === null ? 'Sin contar' : i.conteo_fisico), 'n'], ['Diferencia', (i: any) => dfh(i.conteo_fisico === null ? null : i.conteo_fisico - i.stock_sistema), 'n'], ['Observación', (i: any) => esc(i.observacion)]]) +
    '<p><b>' + n + '</b> de ' + it.length + ' productos contados · Diferencia neta: ' + dfh(df) + '</p><div class="firmas"><div><hr>Responsable del conteo<br><b>' + esc(c.responsable) + '</b></div><div><hr>Supervisor<br>' + (c.supervisor ? '<b>' + esc(c.supervisor) + '</b>' : 'Nombre y firma') + '</div></div>';
}
export async function controlFecha(d: string): Promise<string | null> {
  const { data } = await sc(supabase.from('controles_fisicos').select('*,control_fisico_items(*)')).gte('fecha_hora', dia(d)).lt('fecha_hora', dia(d, 1)).order('fecha_hora');
  if (!data?.length) return null;
  return data.map((c: any) => controlRep(c)).join('<div style="break-after:page;page-break-after:always"></div>');
}

/* ------------------ Clientes ------------------ */
async function saldos() { return fetchAll<any>((a, b) => sc(supabase.from('v_clientes_saldo').select('*')).range(a, b)); }
async function clientesMap() { const { data } = await sc(supabase.from('clientes').select('id,codigo,nombre,celular,celular_referencia,monto_maximo')); return new Map((data || []).map((c: any) => [c.id, c])); }
export async function deudoresAntig(): Promise<string> {
  const cm = await clientesMap(); const L = (await saldos()).filter((s: any) => +s.deuda > 0.005).map((s: any) => ({ ...s, c: cm.get(s.cliente_id), ds: s.deuda_desde ? fechaDe(s.deuda_desde) : '' })).sort((a: any, b: any) => (a.ds < b.ds ? -1 : 1)).map((o: any, i: number) => ({ ...o, i: i + 1 }));
  return titulo('Deudores: del más antiguo al más reciente') + stamp() + (L.length ? rows(L, [['#', (o: any) => o.i, 'n'], ['Código', (o: any) => esc(o.c?.codigo)], ['Cliente', (o: any) => esc(o.c?.nombre)], ['Cel.', (o: any) => esc(o.c?.celular)], ['Deuda desde', (o: any) => (o.ds ? fmtD(o.ds) : '')], ['Días', (o: any) => (o.ds ? Math.round((new Date(hoy()).getTime() - new Date(o.ds).getTime()) / 864e5) : ''), 'n'], ['Deuda', (o: any) => m(o.deuda), 'n']]) + '<p><b>Total por cobrar: ' + m(sumBy(L, (o: any) => +o.deuda)) + '</b></p>' : '<p>No hay deudores.</p>');
}
export async function mayoresDeudas(): Promise<string> {
  const cm = await clientesMap(); const L = (await saldos()).filter((s: any) => +s.deuda > 0.005).map((s: any) => ({ ...s, c: cm.get(s.cliente_id) })).sort((a: any, b: any) => b.deuda - a.deuda).map((o: any, i: number) => ({ ...o, i: i + 1 }));
  return titulo('Clientes con mayor deuda') + stamp() + (L.length ? rows(L, [['#', (o: any) => o.i, 'n'], ['Código', (o: any) => esc(o.c?.codigo)], ['Cliente', (o: any) => esc(o.c?.nombre)], ['Cel.', (o: any) => esc(o.c?.celular)], ['Cel. ref.', (o: any) => esc(o.c?.celular_referencia)], ['Monto a cobrar', (o: any) => m(o.deuda), 'n']]) + '<p><b>Total por cobrar: ' + m(sumBy(L, (o: any) => +o.deuda)) + '</b></p>' : '<p>No hay deudores.</p>');
}
export async function historialClientes(uno?: string): Promise<string> {
  const cm = await clientesMap(); const sl = await saldos();
  let movs = await fetchAll<any>((a, b) => sc(supabase.from('cliente_movimientos').select('cliente_id,fecha_hora,tipo,monto,recibos(numero,estado)')).order('fecha_hora').range(a, b));
  movs = movs.filter((x) => !(x.tipo === 'credito' && x.recibos && x.recibos.estado === 'anulado'));
  const cls = [...cm.values()].filter((c: any) => !uno || c.id === uno);
  const blk = (c: any) => { let s = 0; const L = movs.filter((x) => x.cliente_id === c.id).map((x) => { s += x.tipo === 'abono' ? -x.monto : +x.monto; return { x, s }; });
    return '<div style="break-inside:avoid;margin-bottom:18px"><b>' + esc(c.codigo) + ' · ' + esc(c.nombre) + '</b><div class="role">Cel. ' + esc(c.celular) + ' · Ref. ' + esc(c.celular_referencia) + '</div>' +
      (L.length ? rows(L, [['Fecha', (o: any) => fmtD(fechaDe(o.x.fecha_hora))], ['Tipo', (o: any) => (o.x.tipo === 'abono' ? 'Abono' : 'Crédito')], ['Recibo', (o: any) => (o.x.recibos ? String(o.x.recibos.numero).padStart(6, '0') : '')], ['Crédito', (o: any) => (o.x.tipo === 'credito' ? m(o.x.monto) : ''), 'n'], ['Abono', (o: any) => (o.x.tipo === 'abono' ? m(o.x.monto) : ''), 'n'], ['Saldo', (o: any) => m(o.s), 'n']]) : '<p class="role">Sin movimientos.</p>') +
      '<p><b>Saldo a cobrar: ' + m(+(sl.find((z: any) => z.cliente_id === c.id)?.deuda || 0)) + '</b></p></div>'; };
  return titulo(uno ? 'Historial del cliente' : 'Historial de clientes') + stamp() + cls.map(blk).join('') + (uno ? '' : '<p><b>Total por cobrar: ' + m(sumBy(sl, (z: any) => +z.deuda)) + '</b></p>');
}

/* ------------------ Compras ------------------ */
export async function listaCompras(d: string): Promise<string | null> {
  const um = await usuariosMap();
  const { data } = await sc(supabase.from('compras').select('fecha_hora,comprador_id,compra_items(cantidad,monto_total,productos(codigo,descripcion))')).gte('fecha_hora', dia(d)).lt('fecha_hora', dia(d, 1)).order('fecha_hora');
  if (!data?.length) return null;
  const RL: any[] = []; const us = new Set<string>(); let u = 0, tt = 0;
  data.forEach((c: any) => { us.add(um.get(c.comprador_id)?.nombre || ''); (c.compra_items || []).forEach((i: any) => { u += i.cantidad; tt += +i.monto_total; RL.push({ h: horaDe(c.fecha_hora), i, n: RL.length + 1 }); }); });
  const arr = [...us];
  return titulo('Lista de compras', `<span data-f="${d}"></span>`) + stamp() + '<p class="role">Comprador: ' + arr.map(esc).join(', ') + '</p>' +
    rows(RL, [['#', (o: any) => o.n, 'n'], ['Hora', (o: any) => o.h], ['Código', (o: any) => esc(o.i.productos?.codigo)], ['Producto', (o: any) => esc(o.i.productos?.descripcion)], ['Cantidad', (o: any) => o.i.cantidad, 'n'], ['Monto de compra', (o: any) => m(o.i.monto_total), 'n'], ['Costo unit.', (o: any) => m(o.i.monto_total / o.i.cantidad), 'n']])
      .replace('</table>', '<tfoot><tr><td colspan="4">Total de la compra</td><td class="n">' + u + '</td><td class="n bigtot">' + m(tt) + '</td><td></td></tr></tfoot></table>') + firmas('Comprador', arr[0]);
}
/** Última compra de un producto en la sucursal de trabajo: fecha y precio por unidad. */
export type UltCompra = { fecha: string; unitario: number; cantidad: number; proveedor: string };
export async function ultimaCompra(productoId: string): Promise<UltCompra | null> {
  const { data, error } = await supabase.from('compra_items').select('cantidad,monto_total,proveedor,compras!inner(fecha_hora,sucursal_id)').eq('producto_id', productoId).eq('compras.sucursal_id', trabajo.id).order('fecha_hora', { referencedTable: 'compras', ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  const r: any = data?.[0]; if (!r) return null; const c = Array.isArray(r.compras) ? r.compras[0] : r.compras;
  return { fecha: c.fecha_hora, unitario: +r.monto_total / r.cantidad, cantidad: r.cantidad, proveedor: r.proveedor || '' };
}
/** Proveedores ya usados (para sugerirlos al escribir). */
export async function proveedoresUsados(): Promise<string[]> {
  const { data } = await supabase.from('proveedores').select('nombre').eq('activo', true).order('nombre').limit(300);
  return (data || []).map((r: any) => String(r.nombre));
}
/* ------------------ Proveedores ------------------ */
export type Prov = { id: string; nombre: string; contacto: string; celular: string; correo: string; nit: string; direccion: string; notas: string; activo: boolean; version?: number | null };
export async function listarProveedores(): Promise<Prov[]> {
  return fetchAll<Prov>((a, b) => supabase.from('proveedores').select('*').order('nombre').range(a, b));
}
export type ProvLinea = { proveedor_id: string; compra_id: string; fecha: string; codigo: string; producto: string; cantidad: number; monto: number };
/** Compras con proveedor de la sucursal de trabajo (todas, o solo las de un proveedor). */
export async function comprasDeProveedores(id?: string): Promise<ProvLinea[]> {
  const L = await fetchAll<any>((a, b) => { let q: any = supabase.from('compra_items').select('proveedor_id,compra_id,cantidad,monto_total,productos(codigo,descripcion),compras!inner(fecha_hora,sucursal_id)').eq('compras.sucursal_id', trabajo.id).not('proveedor_id', 'is', null); if (id) q = q.eq('proveedor_id', id); return q.range(a, b); });
  return L.map((r: any) => { const c = Array.isArray(r.compras) ? r.compras[0] : r.compras; const p = Array.isArray(r.productos) ? r.productos[0] : r.productos;
    return { proveedor_id: r.proveedor_id, compra_id: r.compra_id, fecha: c?.fecha_hora || '', codigo: p?.codigo || '', producto: p?.descripcion || '', cantidad: +r.cantidad, monto: +r.monto_total }; })
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
}
export function historialProveedorHtml(p: Prov, L: ProvLinea[], sucursal: string): string {
  const nC = new Set(L.map((x) => x.compra_id)).size; const tot = sumBy(L, (x) => x.monto);
  return titulo('Historial de compras – ' + esc(p.nombre)) + stamp() +
    '<p class="role">Sucursal: <b>' + esc(sucursal) + '</b>' + (p.contacto ? ' · Contacto: ' + esc(p.contacto) : '') + (p.celular ? ' · Cel.: ' + esc(p.celular) : '') + (p.nit ? ' · NIT: ' + esc(p.nit) : '') + '</p>' +
    (L.length ? rows(L, [['Fecha', (x: ProvLinea) => fmtD(fechaDe(x.fecha))], ['Código', (x: ProvLinea) => esc(x.codigo)], ['Producto', (x: ProvLinea) => esc(x.producto)], ['Cant.', (x: ProvLinea) => x.cantidad, 'n'], ['Monto', (x: ProvLinea) => m(x.monto), 'n'], ['Costo unit.', (x: ProvLinea) => m(x.monto / x.cantidad), 'n']]) +
      '<p><b>' + nC + ' compras · ' + L.length + ' líneas · Total comprado: ' + m(tot) + '</b></p>' : '<p>Todavía no hay compras a este proveedor en esta sucursal.</p>');
}
export function directorioProveedoresHtml(P: Prov[], res: Map<string, { n: number; t: number; u: string }>, sucursal: string): string {
  return titulo('Directorio de proveedores') + stamp() + '<p class="role">Compras de la sucursal: <b>' + esc(sucursal) + '</b></p>' +
    (P.length ? rows(P, [['Proveedor', (p: Prov) => esc(p.nombre) + (p.activo ? '' : ' (inactivo)')], ['Contacto', (p: Prov) => esc(p.contacto)], ['Celular', (p: Prov) => esc(p.celular)], ['Correo', (p: Prov) => esc(p.correo)], ['NIT', (p: Prov) => esc(p.nit)],
      ['Compras', (p: Prov) => res.get(p.id)?.n || 0, 'n'], ['Total comprado', (p: Prov) => m(res.get(p.id)?.t || 0), 'n'], ['Última compra', (p: Prov) => (res.get(p.id)?.u ? fmtD(fechaDe(res.get(p.id)!.u)) : '—')]]) : '<p>No hay proveedores registrados.</p>');
}
export async function masComprados(): Promise<string | null> {
  const L = await fetchAll<any>((a, b) => (scope.id ? supabase.from('compra_items').select('cantidad,monto_total,productos(codigo,descripcion),compras!inner(sucursal_id)').eq('compras.sucursal_id', scope.id) : supabase.from('compra_items').select('cantidad,monto_total,productos(codigo,descripcion)')).range(a, b)); if (!L.length) return null;
  const A: Record<string, any> = {}; L.forEach((i) => { const c = i.productos?.codigo; const a = A[c] || (A[c] = { c, n: i.productos?.descripcion, q: 0, t: 0 }); a.q += i.cantidad; a.t += +i.monto_total; });
  const R = Object.values(A).sort((a: any, b: any) => b.q - a.q).map((a: any, i) => ({ ...a, i: i + 1 }));
  return titulo('Productos más comprados') + stamp() + rows(R, [['#', (a: any) => a.i, 'n'], ['Código', (a: any) => esc(a.c)], ['Producto', (a: any) => esc(a.n)], ['Unidades compradas', (a: any) => a.q, 'n'], ['Monto comprado', (a: any) => m(a.t), 'n'], ['Costo prom. de compra', (a: any) => m(a.t / a.q), 'n']]);
}

/* ------------------ Anulaciones ------------------ */
export async function anulaciones(): Promise<string> {
  const um = await usuariosMap();
  const { data } = await sc(supabase.from('anulaciones').select('fecha_hora,usuario_id,justificacion,monto,forma_pago,hora_venta,recibos(numero)')).gte('fecha_hora', dia(mesIni())).order('fecha_hora');
  const L = data || [];
  return titulo('Anulaciones de recibos – ' + mesTxt() + ' a la fecha') + stamp() + (L.length ? rows(L, [['Recibo', (a: any) => String(a.recibos?.numero).padStart(6, '0')], ['Fecha', (a: any) => fmtD(fechaDe(a.fecha_hora))], ['Hora venta', (a: any) => horaDe(a.hora_venta)], ['Hora anulación', (a: any) => horaDe(a.fecha_hora)], ['Usuario', (a: any) => esc(um.get(a.usuario_id)?.nombre)], ['Monto', (a: any) => m(a.monto), 'n'], ['Pago', (a: any) => esc(a.forma_pago)], ['Justificación', (a: any) => esc(a.justificacion)]]) +
    '<p><b>' + L.length + ' recibos anulados · Total anulado: ' + m(sumBy(L, (a: any) => +a.monto)) + '</b></p>' : '<p>No hay recibos anulados en el mes.</p>');
}
export async function constancia(numero: number): Promise<string | null> {
  const um = await usuariosMap();
  const { data: r } = await supabase.from('recibos').select('id,numero,estado').eq('numero', numero).maybeSingle(); if (!r) return null;
  const { data: a } = await sc(supabase.from('anulaciones').select('*')).eq('recibo_id', r.id).maybeSingle(); if (!a) return null;
  const { data: it } = await supabase.from('recibo_items').select('descripcion,cantidad,precio_unitario').eq('recibo_id', r.id);
  return titulo('Constancia de anulación de recibo N° ' + String(numero).padStart(6, '0')) + stamp() + '<p class="role">Anulado el ' + fmtD(fechaDe(a.fecha_hora)) + ' a las ' + horaDe(a.fecha_hora) + ' por ' + esc(um.get(a.usuario_id)?.nombre) + ' · Venta original a las ' + horaDe(a.hora_venta) + ' · Forma de pago: ' + esc(a.forma_pago) + '</p>' +
    rows(it || [], [['Producto', (i: any) => esc(i.descripcion)], ['Cant.', (i: any) => i.cantidad, 'n'], ['Precio', (i: any) => m(i.precio_unitario), 'n'], ['Subtotal', (i: any) => m(i.cantidad * i.precio_unitario), 'n']]) +
    '<p><b>Total anulado: ' + m(a.monto) + '</b></p><p><b>Justificación:</b> ' + esc(a.justificacion) + '</p>' + firmas('Operador', um.get(a.usuario_id)?.nombre);
}

/* ------------------ Sucursales ------------------ */
/** Productos con el stock de la sucursal elegida (o la suma de todas, si se eligió «Todas»). */
export async function productosAmbito(): Promise<Prod[]> {
  const prods = await fetchAll<any>((a, b) => supabase.from('productos').select('*').eq('activo', true).order('codigo').range(a, b));
  const stk = await fetchAll<any>((a, b) => sc(supabase.from('stock_sucursal').select('producto_id,stock,costo_promedio')).range(a, b));
  const A = new Map<string, { s: number; v: number }>();
  stk.forEach((x: any) => { const a = A.get(x.producto_id) || { s: 0, v: 0 }; a.s += +x.stock; a.v += +x.stock * +x.costo_promedio; A.set(x.producto_id, a); });
  return prods.filter((p: any) => A.has(p.id)).map((p: any) => { const a = A.get(p.id); return { ...p, precio_venta: +p.precio_venta, stock: a ? a.s : 0, costo_promedio: a && a.s > 0 ? a.v / a.s : 0 }; }) as Prod[];
}
async function sucursalesLista(): Promise<{ id: string; codigo: string; nombre: string }[]> {
  const { data } = await supabase.from('sucursales').select('id,codigo,nombre').eq('activa', true).order('codigo'); return data || [];
}
export async function existenciasPorSucursal(): Promise<string> {
  const S = await sucursalesLista(); const prods0 = await fetchAll<any>((a, b) => supabase.from('productos').select('id,codigo,descripcion,tamano').eq('activo', true).order('codigo').range(a, b));
  const stk = await fetchAll<any>((a, b) => supabase.from('stock_sucursal').select('producto_id,sucursal_id,stock,costo_promedio').range(a, b));
  const M = new Map<string, any>(); stk.forEach((x: any) => M.set(x.producto_id + '|' + x.sucursal_id, x));
  const conStock = new Set(stk.map((x: any) => x.producto_id)); const prods = prods0.filter((p: any) => conStock.has(p.id));
  const tot = (p: any) => sumBy(S, (s) => +(M.get(p.id + '|' + s.id)?.stock ?? 0));
  const val = (p: any) => sumBy(S, (s) => { const x = M.get(p.id + '|' + s.id); return x ? +x.stock * +x.costo_promedio : 0; });
  const cols: any[] = [['Código', (p: any) => esc(p.codigo)], ['Producto', (p: any) => esc((p.descripcion + ' ' + (p.tamano || '')).trim())]];
  S.forEach((s) => cols.push([esc(s.nombre), (p: any) => +(M.get(p.id + '|' + s.id)?.stock ?? 0), 'n']));
  cols.push(['Total', (p: any) => tot(p), 'n'], ['Valor (costo)', (p: any) => m(val(p)), 'n']);
  const T = S.map((s) => sumBy(prods, (p: any) => { const x = M.get(p.id + '|' + s.id); return x ? +x.stock : 0; }));
  const V = sumBy(prods, (p: any) => val(p));
  const resumen = '<p><b>Totales:</b> ' + S.map((s, i) => esc(s.nombre) + ' ' + T[i] + ' u.').join(' · ') + ' · <b>Valor total del inventario: ' + m(V) + '</b></p>';
  return titulo('Existencias por sucursal') + stamp() + (prods.length ? rows(prods, cols) + resumen : '<p>No hay productos.</p>');
}
export async function traspasosRep(d: string): Promise<string | null> {
  const S = await sucursalesLista(); const nom = (id: string) => esc(S.find((s) => s.id === id)?.nombre || '—'); const um = await usuariosMap();
  let q: any = supabase.from('traspasos').select('numero,fecha_hora,origen_id,destino_id,usuario_id,nota,traspaso_items(cantidad,costo_unitario,productos(codigo,descripcion))').gte('fecha_hora', dia(d)).lt('fecha_hora', dia(d, 1)).order('fecha_hora');
  if (scope.id) q = q.or('origen_id.eq.' + scope.id + ',destino_id.eq.' + scope.id);
  const { data } = await q; if (!data?.length) return null;
  const RL: any[] = []; data.forEach((t: any) => (t.traspaso_items || []).forEach((i: any) => RL.push({ t, i })));
  return titulo('Traspasos de mercadería', `<span data-f="${d}"></span>`) + stamp() +
    rows(RL, [['N°', (o: any) => String(o.t.numero).padStart(6, '0')], ['Hora', (o: any) => horaDe(o.t.fecha_hora)], ['De', (o: any) => nom(o.t.origen_id)], ['A', (o: any) => nom(o.t.destino_id)],
      ['Código', (o: any) => esc(o.i.productos?.codigo)], ['Producto', (o: any) => esc(o.i.productos?.descripcion)], ['Cant.', (o: any) => o.i.cantidad, 'n'], ['Costo últ. compra', (o: any) => m(+o.i.costo_unitario), 'n'], ['Valor', (o: any) => m(o.i.cantidad * +o.i.costo_unitario), 'n'], ['Registró', (o: any) => esc(um.get(o.t.usuario_id)?.nombre)]]) +
    '<p><b>' + data.length + ' traspasos · ' + sumBy(RL, (o: any) => o.i.cantidad) + ' unidades · Valor al costo: ' + m(sumBy(RL, (o: any) => o.i.cantidad * +o.i.costo_unitario)) + '</b></p>' + firmas();
}
/** Comparativo de ventas del mes entre sucursales (siempre muestra todas las que el usuario puede ver). */
export async function ventasPorSucursalMes(): Promise<string> {
  const L = await fetchAll<any>((a, b) => supabase.from('v_ventas_lineas').select('sucursal_id,sucursal_nombre,recibo_id,cantidad,precio_unitario,costo_unitario').gte('fecha', mesIni()).range(a, b));
  const A: Record<string, any> = {}; L.forEach((l) => { const a = A[l.sucursal_id] || (A[l.sucursal_id] = { n: l.sucursal_nombre, r: new Set(), q: 0, v: 0, k: 0 }); a.r.add(l.recibo_id); a.q += +l.cantidad; a.v += l.cantidad * l.precio_unitario; a.k += l.cantidad * l.costo_unitario; });
  const R = Object.values(A).sort((a: any, b: any) => b.v - a.v);
  return titulo('Ventas por sucursal – ' + mesTxt() + ' a la fecha') + stamp() + (R.length ? rows(R, [['Sucursal', (a: any) => esc(a.n)], ['Recibos', (a: any) => a.r.size, 'n'], ['Unidades', (a: any) => a.q, 'n'], ['Ventas', (a: any) => m(a.v), 'n'], ['Costo', (a: any) => m(a.k), 'n'], ['Utilidad bruta', (a: any) => m(a.v - a.k), 'n']]) +
    '<p><b>Total vendido: ' + m(sumBy(R, (a: any) => a.v)) + ' · Utilidad bruta: ' + m(sumBy(R, (a: any) => a.v - a.k)) + '</b></p>' : '<p>No hay ventas en el mes.</p>');
}
export { printCtx };

/* ------------------ Caja (gastos que no son compra de productos) ------------------ */
export const CATS_GASTO = ['Servicios básicos', 'Alquiler', 'Sueldos y adelantos', 'Transporte y combustible', 'Mantenimiento y reparaciones', 'Limpieza e insumos', 'Impuestos y patentes', 'Publicidad', 'Otros'];
export const FORMA_G: Record<string, string> = { efectivo: 'Efectivo', qr: 'QR', transferencia: 'Transferencia' };
export type Gasto = { id: number; fecha: string; hora: string; categoria: string; descripcion: string; monto: number; forma_pago: string; comprobante: string; proveedor_nombre: string; usuario_id: string; usuario_nombre: string; sucursal_nombre: string; anulado: boolean; anulado_motivo: string };
export async function gastos(d1: string, d2: string): Promise<Gasto[]> {
  const L = await fetchAll<any>((a, b) => sc(supabase.from('v_gastos_caja').select('*')).gte('fecha', d1).lte('fecha', d2).order('fecha_hora').range(a, b));
  return L.map((g) => ({ ...g, monto: +g.monto, proveedor_nombre: g.proveedor_nombre || '', comprobante: g.comprobante || '', usuario_nombre: g.usuario_nombre || '' }));
}
/** Efectivo cobrado en ventas ese día (sin crédito ni QR). */
export async function efectivoVendido(d: string): Promise<number> {
  const { data, error } = await sc(supabase.from('v_pagos_recibo').select('efectivo')).eq('fecha', d);
  if (error) throw new Error(error.message);
  return sumBy(data || [], (x: any) => +x.efectivo);
}
export function totalesGastos(G: Gasto[]) {
  const V = G.filter((g) => !g.anulado);
  return { total: sumBy(V, (g) => g.monto), efectivo: sumBy(V.filter((g) => g.forma_pago === 'efectivo'), (g) => g.monto), qr: sumBy(V.filter((g) => g.forma_pago === 'qr'), (g) => g.monto), transferencia: sumBy(V.filter((g) => g.forma_pago === 'transferencia'), (g) => g.monto), n: V.length };
}
export function gastosHtml(G: Gasto[], d1: string, d2: string): string | null {
  if (!G.length) return null;
  const t = titulo('Gastos de caja', `<span data-d1="${d1}" data-d2="${d2}"></span>`); const T = totalesGastos(G); const dias = d1 !== d2;
  const cols: any[] = []; if (dias) cols.push(['Fecha', (g: Gasto) => fmtD(g.fecha)]);
  cols.push(['Hora', (g: Gasto) => g.hora], ['Categoría', (g: Gasto) => esc(g.categoria)], ['Detalle', (g: Gasto) => esc(g.descripcion) + (g.proveedor_nombre ? ' · ' + esc(g.proveedor_nombre) : '') + (g.comprobante ? ' · Comp. ' + esc(g.comprobante) : '') + (g.anulado ? ' <b>(ANULADO: ' + esc(g.anulado_motivo) + ')</b>' : '')],
    ['Forma de pago', (g: Gasto) => FORMA_G[g.forma_pago] || g.forma_pago], ['Monto', (g: Gasto) => (g.anulado ? '<s>' + m(g.monto) + '</s>' : m(g.monto)), 'n'], ['Registró', (g: Gasto) => esc(g.usuario_nombre)]);
  const C: Record<string, number> = {}; G.filter((g) => !g.anulado).forEach((g) => { C[g.categoria] = (C[g.categoria] || 0) + g.monto; });
  const rc = Object.keys(C).sort((a, b) => C[b] - C[a]).map((k) => ({ k, v: C[k] }));
  return t + stamp() + rows(G, cols) +
    '<p><b>' + T.n + ' gastos · Total: ' + m(T.total) + '</b><br>Efectivo: ' + m(T.efectivo) + ' · QR: ' + m(T.qr) + ' · Transferencia: ' + m(T.transferencia) + '</p>' +
    (rc.length ? '<p style="margin:10px 0 4px"><b>Por categoría</b></p>' + rows(rc, [['Categoría', (x: any) => esc(x.k)], ['Total', (x: any) => m(x.v), 'n']]) : '') + firmas('Responsable de caja', '');
}
