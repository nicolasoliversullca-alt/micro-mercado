import { esc, fmtD, hoy, m } from './format';
import { bcSvg } from './barcode';

export type EmpresaLite = { nombre: string; slogan: string; logo_url: string };
export const printCtx: { empresa: EmpresaLite; usuario: string; sucursal: string } = { empresa: { nombre: 'Micromercado', slogan: '', logo_url: '' }, usuario: '', sucursal: '' };
export const setPrintCtx = (e: Partial<EmpresaLite>, usuario?: string, sucursal?: string) => { Object.assign(printCtx.empresa, e); if (usuario !== undefined) printCtx.usuario = usuario; if (sucursal !== undefined) printCtx.sucursal = sucursal; };

export function brandHtml(o: EmpresaLite): string {
  return '<div style="display:flex;align-items:center;gap:12px">' + (o.logo_url ? '<img src="' + esc(o.logo_url) + '" alt="Logo" style="height:52px;max-width:130px;object-fit:contain;flex:none">' : '') +
    '<div style="min-width:0"><div style="font-weight:800;font-size:18px;line-height:1.2">' + esc(o.nombre) + '</div>' + (o.slogan ? '<div class="role" style="margin:0">' + esc(o.slogan) + '</div>' : '') + '</div></div>';
}
export const stamp = () =>
  '<p class="role"><b>' + esc(printCtx.empresa.nombre) + '</b>' + (printCtx.empresa.slogan ? ' · ' + esc(printCtx.empresa.slogan) : '') +
  '<br>Fecha y hora de impresión: ' + new Date().toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) + ' · Usuario: ' + esc(printCtx.usuario) + (printCtx.sucursal ? ' · ' + esc(printCtx.sucursal) : '') + '</p>';
export const titulo = (t: string, extra = '') => '<h2 style="font-size:18px;margin:0 0 4px">' + t + extra + '</h2>';

function rango(t: string, df?: string, d1?: string, d2?: string): string {
  const h = hoy(); const hf = fmtD(h); const ini = fmtD(h.slice(0, 8) + '01');
  if (d1 && d2) return 'Del ' + fmtD(d1) + ' al ' + fmtD(d2);
  if (df && /Arqueo|Mermas registradas|Control de inventario físico realizado|Lista de compras/i.test(t)) return 'Fecha: ' + fmtD(df);
  if (/a la fecha|utilidad bruta/i.test(t)) return 'Del ' + ini + ' al ' + hf;
  if (/Horarios/i.test(t)) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2); return 'Del ' + fmtD(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01') + ' al ' + hf; }
  if (/Arqueo|Mermas registradas|Constancia|Lista de compras/i.test(t)) return 'Fecha: ' + hf;
  if (/más vendidos|más comprados|Historial/i.test(t)) return 'Histórico hasta el ' + hf;
  return 'Al ' + hf;
}
/** Convierte el título + sello de cada reporte en el encabezado oficial (logo, título, rango, usuario). */
export function fixHead(h: string): string {
  return h.replace(/<h2[^>]*>([\s\S]*?)<\/h2>\s*<p class="role"><b>[\s\S]*?<\/b>[\s\S]*?<br>Fecha y hora de impresión: ([\s\S]*?) · Usuario: ([\s\S]*?)<\/p>/, (_a, t, dt, u) => {
    const mf = t.match(/data-f="([\d-]+)"/); const m1 = t.match(/data-d1="([\d-]+)"/); const m2 = t.match(/data-d2="([\d-]+)"/);
    return '<div class="rh"><div class="rh-l">' + brandHtml(printCtx.empresa) + '</div><div class="rh-c"><div class="rh-t">' + t + '</div><div class="rh-r">' + rango(t.replace(/<[^>]+>/g, ''), mf && mf[1], m1 && m1[1], m2 && m2[1]) +
      '</div></div><div class="rh-u"><b>' + u + '</b><br>' + dt + '</div></div>';
  });
}
export function printHtml(h: string) {
  const a = document.getElementById('printarea'); if (!a) return;
  a.innerHTML = fixHead(h); document.body.classList.add('pa'); window.print();
}
if (typeof window !== 'undefined') {
  window.addEventListener('afterprint', () => { document.body.classList.remove('pa'); const a = document.getElementById('printarea'); if (a) a.innerHTML = ''; });
}

export type TicketData = { r: string; t: number; ch: number; e: number; q: number; c: number; cli?: string; u: string; f: string; h: string; pre?: boolean; it: { n: string; q: number; p: number }[] };
export function ticketHtml(v: TicketData): string {
  const it = v.it.map((i) => '<tr><td>' + i.q + ' × ' + esc(i.n) + '</td><td class="n">' + m(i.q * i.p) + '</td></tr>').join('');
  return '<div class="ticket"><div class="tk-c"><b>' + esc(printCtx.empresa.nombre) + '</b><br>' + (printCtx.empresa.slogan ? esc(printCtx.empresa.slogan) + '<br>' : '') + (printCtx.sucursal ? 'Sucursal ' + esc(printCtx.sucursal) + '<br>' : '') +
    (v.pre ? 'PRE-RECIBO N° ' + v.r + '<br>(pendiente de cobro)' : 'RECIBO N° ' + v.r) + '<br>' + fmtD(v.f) + ' ' + v.h + ' · ' + esc(v.u) + '</div><hr><table>' + it + '</table><hr><div class="tk-r"><b>TOTAL ' + m(v.t) + '</b></div>' +
    (v.e > 0 ? '<div class="tk-r">Efectivo recibido ' + m(v.e) + '</div>' : '') + (v.q > 0 ? '<div class="tk-r">QR ' + m(v.q) + '</div>' : '') +
    (v.c > 0 ? '<div class="tk-r">Crédito ' + m(v.c) + (v.cli ? ' (' + esc(v.cli) + ')' : '') + '</div>' : '') + (v.ch > 0.005 ? '<div class="tk-r">Cambio ' + m(v.ch) + '</div>' : '') +
    '<hr><div class="tk-c">' + (v.pre ? 'Este documento no es válido como comprobante de pago.' : '¡Gracias por su compra!') + '</div></div>';
}

export const LBG: Record<string, { w: number; h: number; c: number; r: number }> = { s: { w: 30, h: 20, c: 6, r: 11 }, m: { w: 40, h: 25, c: 4, r: 9 }, l: { w: 50, h: 30, c: 3, r: 7 } };
export function lblHtml(x: { descripcion: string; tamano: string; precio_venta: number; codigo: string }, sz: string): string {
  return '<div class="lbl lbl-' + sz + '"><div class="lbl-co">' + esc(printCtx.empresa.nombre) + '</div><div class="lbl-d">' + esc(x.descripcion) + '</div><div class="lbl-row"><span class="lbl-t">' + (x.tamano ? esc(x.tamano) : '') +
    '</span><span class="lbl-p">' + m(x.precio_venta) + '</span></div><div class="lbl-b">' + bcSvg(x.codigo) + '</div></div>';
}
export function lblPages(x: any, sz: string, n: number): string {
  const g = LBG[sz]; const per = g.c * g.r; const one = lblHtml(x, sz); let pages = '';
  for (let i = 0; i < n; i += per) {
    const cnt = Math.min(per, n - i); let a = ''; for (let j = 0; j < cnt; j++) a += one;
    pages += '<div class="lblpage" style="grid-template-columns:repeat(' + g.c + ',' + g.w + 'mm);grid-auto-rows:' + g.h + 'mm">' + a + '</div>';
  }
  return pages;
}
