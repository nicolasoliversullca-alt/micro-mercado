export const m = (v: any) => 'Bs ' + (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const esc = (t: any) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
const p2 = (n: number) => String(n).padStart(2, '0');
export const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
export const fmtD = (s: string) => { const a = String(s).slice(0, 10).split('-'); return a[2] + '/' + a[1] + '/' + a[0]; };
export const nowTime = () => new Date().toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
export const horaDe = (iso: string) => new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
export const fechaDe = (iso: string) => { const d = new Date(iso); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
export const num = (v: any) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(x) || x < 0 ? 0 : x; };
export const uuid = () => (crypto as any).randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16); });
export const mesTxt = () => { const s = new Date().toLocaleDateString('es-BO', { month: 'long', year: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1); };
export const nombreDeCorreo = (c: string) => { const s = (c || '').split('@')[0]; return s.charAt(0).toUpperCase() + s.slice(1); };

export type Col<T> = [string, (r: T) => any, string?];
export function rows<T>(list: T[], cols: Col<T>[]): string {
  let h = '<div class="wrap"><table><tr>' + cols.map((c) => '<th class="' + (c[2] || '') + '">' + c[0] + '</th>').join('') + '</tr>';
  list.forEach((x) => { h += '<tr>' + cols.map((c) => '<td class="' + (c[2] || '') + '">' + c[1](x) + '</td>').join('') + '</tr>'; });
  return h + '</table></div>';
}
export const sumBy = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);
export const isNetErr = (e: any) => !navigator.onLine || /failed to fetch|networkerror|network request failed|load failed|fetch/i.test(String(e?.message || e));

/** Nombre del producto con su tamaño: «Oreo 250 g». Cada tamaño es un producto aparte (su código, precio y stock). */
export const nombreP = (p: { descripcion: string; tamano?: string | null }) => (p.descripcion + (p.tamano ? ' ' + p.tamano : '')).trim();
