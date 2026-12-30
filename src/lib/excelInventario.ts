/* Lector de Excel/CSV para cargar el inventario de una sucursal.
   Reconoce varios nombres de columna (Stock, Cantidad, Existencia, Presentación, Costo...) y busca la fila
   de títulos en las primeras filas (por si el archivo tiene un título arriba). Cada fila es un producto:
   cada tamaño (Oreo 250 g, Oreo 700 g) va en su propia fila con su propio código, precio y stock. */

export type FilaInv = { codigo: string; descripcion: string; tamano: string; precio: string; precio_compra: string; stock: string; stock_minimo: string; codigo_barras: string };
export type ErrInv = { f: number; c: string; e: string };
export type Lectura = { filas: FilaInv[]; err: ErrInv[]; columnas: string[]; sinStock: boolean } | { fatal: string };

export const norm = (t: any) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

type K = keyof FilaInv;
const NOMBRES: [K, string[]][] = [
  ['codigo_barras', ['codigo de barras', 'codigo barras', 'cod barras', 'cod de barras', 'barras', 'ean', 'codigo paralelo', 'codigo del envoltorio']],
  ['codigo', ['codigo', 'cod', 'codigo del producto', 'codigo producto', 'cod producto', 'sku', 'item', 'id']],
  ['descripcion', ['descripcion', 'producto', 'nombre', 'nombre del producto', 'articulo', 'detalle', 'descripcion del producto']],
  ['tamano', ['tamano', 'talla', 'presentacion', 'medida', 'peso', 'contenido', 'volumen', 'size', 'tamano del producto']],
  ['precio_compra', ['precio de compra', 'precio compra', 'p compra', 'pc', 'costo', 'costo unitario', 'precio de costo', 'costo de compra', 'precio costo', 'compra']],
  ['precio', ['precio de venta', 'precio venta', 'p venta', 'pv', 'precio', 'precio unitario', 'venta', 'precio publico']],
  ['stock_minimo', ['stock minimo', 'minimo', 'min', 'stock min', 'cantidad minima']],
  ['stock', ['stock', 'stock inicial', 'stock actual', 'existencia', 'existencias', 'cantidad', 'cant', 'unidades', 'inventario', 'saldo', 'stock fisico', 'conteo', 'conteo fisico', 'inventario existente']],
];
export const TITULOS: Record<K, string> = { codigo: 'Código', descripcion: 'Descripción', tamano: 'Tamaño', precio: 'Precio de venta', precio_compra: 'Precio de compra', stock: 'Stock', stock_minimo: 'Stock mínimo', codigo_barras: 'Código de barras' };
/** Títulos del formato que se descarga (en este orden). */
export const CAB_INV = ['Código', 'Descripción', 'Tamaño', 'Precio de venta', 'Precio de compra', 'Stock', 'Stock mínimo', 'Código de barras'];

function columnas(fila: any[]): Partial<Record<K, number>> {
  const ix: Partial<Record<K, number>> = {};
  fila.map(norm).forEach((t, i) => { if (!t) return; for (const [k, ns] of NOMBRES) if (ix[k] === undefined && ns.includes(t)) { ix[k] = i; return; } });
  return ix;
}

/** Convierte un número escrito como "1.234", "1,5", "Bs 12,50" o un número de Excel. null = no es número. */
export function numero(v: any): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v ?? '').trim().replace(/^bs\.?\s*/i, '').replace(/\s/g, '');
  if (s === '') return null;
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(s) && !/^-?\d{1,3}[.,]\d{3}$/.test(s)) s = s.replace(/[.,]/g, ''); // 1.234.567
  else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,50
  else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(s)) s = s.replace(/,/g, ''); // 1,234.50
  else s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : null;
}

export function leerFilas(rows: any[][]): Lectura {
  // la fila de títulos: la primera (de las 10 primeras) que tenga la columna Código
  let h = -1, ix: Partial<Record<K, number>> = {};
  for (let r = 0; r < Math.min(10, rows.length); r++) { const c = columnas(rows[r] || []); if (c.codigo !== undefined) { h = r; ix = c; break; } }
  if (h < 0) return { fatal: 'No encontré la columna «Código». La primera fila con títulos debe tener Código y, por ejemplo, Descripción, Precio de venta y Stock (puedes descargar el formato).' };
  const g = (w: any[], k: K) => { const i = ix[k]; return i === undefined || w[i] == null ? '' : String(w[i]).trim(); };
  const raw = (w: any[], k: K) => { const i = ix[k]; return i === undefined ? '' : w[i]; };
  const filas: FilaInv[] = [], err: ErrInv[] = [], vistos = new Set<string>();
  for (let r = h + 1; r < rows.length; r++) {
    const w = rows[r] || []; const f = r + 1;
    let c = g(w, 'codigo'); if (typeof raw(w, 'codigo') === 'number') c = String(raw(w, 'codigo'));
    if (!w.some((x) => String(x ?? '').trim() !== '')) continue;
    if (!c) { err.push({ f, c: '', e: 'Falta el código.' }); continue; }
    if (c.length > 30) { err.push({ f, c, e: 'El código es demasiado largo (máximo 30).' }); continue; }
    if (vistos.has(c)) { err.push({ f, c, e: 'Código repetido en el archivo (cada tamaño necesita su propio código).' }); continue; }
    // en cantidades enteras «1.200» o «1,200» es mil doscientos
    const entero = (x: any) => (typeof x === 'string' && /^\s*\d{1,3}([.,]\d{3})+\s*$/.test(x) ? numero(x.replace(/[.,]/g, '')) : numero(x));
    const pv = numero(raw(w, 'precio')), pc = numero(raw(w, 'precio_compra')), st = entero(raw(w, 'stock')), mi = entero(raw(w, 'stock_minimo'));
    const tiene = (k: K) => g(w, k) !== '';
    let e = '';
    if (tiene('precio') && (pv === null || pv <= 0 || pv >= 1e9)) e = 'Precio de venta no válido.';
    else if (tiene('precio_compra') && (pc === null || pc < 0 || pc >= 1e9)) e = 'Precio de compra no válido.';
    else if (tiene('stock') && (st === null || st < 0 || st > 999999)) e = 'Stock no válido (debe ser 0 o más).';
    else if (tiene('stock') && st !== null && Math.round(st) !== st) e = 'El stock debe ser un número entero (sin decimales).';
    else if (tiene('stock_minimo') && (mi === null || mi < 0 || mi > 999999 || Math.round(mi) !== mi)) e = 'Stock mínimo no válido.';
    else if (g(w, 'descripcion').length > 200) e = 'La descripción es demasiado larga (máximo 200).';
    else if (g(w, 'tamano').length > 40) e = 'El tamaño es demasiado largo (máximo 40).';
    if (e) { err.push({ f, c, e }); continue; }
    vistos.add(c);
    let cb = g(w, 'codigo_barras'); if (typeof raw(w, 'codigo_barras') === 'number') cb = String(raw(w, 'codigo_barras')); if (cb === c) cb = '';
    filas.push({ codigo: c, descripcion: g(w, 'descripcion'), tamano: g(w, 'tamano'), precio: pv === null ? '' : String(Math.round(pv * 10000) / 10000),
      precio_compra: pc === null ? '' : String(Math.round(pc * 10000) / 10000), stock: st === null ? '' : String(st), stock_minimo: mi === null ? '' : String(mi), codigo_barras: cb });
  }
  const cols = (Object.keys(ix) as K[]).map((k) => TITULOS[k]);
  return { filas, err, columnas: cols, sinStock: ix.stock === undefined };
}

export function leerCSV(t: string): string[][] {
  t = t.replace(/^\ufeff/, ''); const first = t.split(/\r?\n/)[0] || ''; const nc = first.split(';').length, nm = first.split(',').length; const del = nc > 1 && nc >= nm ? ';' : first.split('\t').length > 1 ? '\t' : ',';
  const rows: string[][] = []; let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === del) { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur !== '' || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
  return rows;
}

/** Lee un archivo .xlsx/.xls/.csv y devuelve sus filas (hoja «Productos» o «Inventario» si existe; si no, la primera). */
export async function leerArchivo(f: File): Promise<any[][]> {
  if (/\.csv$/i.test(f.name)) return leerCSV(await f.text());
  const X = await import('xlsx'); const wb = X.read(await f.arrayBuffer(), { type: 'array' });
  const sn = wb.SheetNames.find((n) => /^(productos|inventario)$/i.test(n.trim())) || wb.SheetNames[0];
  return X.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: true }) as any[][];
}
