import { useState } from 'react';
import { useAuth, useCatalog, useDlg, useOnline } from '../lib/store';
import { rpc } from '../lib/api';
import { hoy, m, nombreP } from '../lib/format';
import { CAB_INV, FilaInv, leerArchivo, leerFilas } from '../lib/excelInventario';
import { Card, Msg, Tbl } from './ui';


type Modo = '' | 'reemplazar' | 'sumar';
type Vista = { filas: FilaInv[]; err: { f: number; c: string; e: string }[]; columnas: string[]; sinStock: boolean; archivo: string };

function descargar(nombre: string, datos: any, tipo: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([datos], { type: tipo })); a.download = nombre; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/** Cargar (o actualizar) el inventario de la sucursal elegida desde un Excel. */
export function CargaExcel() {
  const { productos, todos, reload } = useCatalog(); const { sucursal } = useAuth(); const dlg = useDlg(); const on = useOnline();
  const [v, setV] = useState<Vista | null>(null); const [modo, setModo] = useState<Modo>(''); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false);
  const aviso = (t: string, e = true) => { setMsg(t); setBad(e); };
  const suc = sucursal?.nombre || 'esta sucursal';

  const bajar = async (datos: boolean) => {
    const rows: any[][] = [CAB_INV];
    if (datos) productos.forEach((p) => rows.push([p.codigo, p.descripcion, p.tamano, p.precio_venta, (p.ultimo_costo && p.ultimo_costo > 0 ? p.ultimo_costo : p.costo_promedio) || '', p.stock, p.stock_minimo, p.codigo_barras || '']));
    else rows.push(['1001', 'Galleta Oreo', '250 g', 6, 4.2, 24, 5, ''], ['1002', 'Galleta Oreo', '700 g', 14, 10, 10, 3, '']);
    const base = datos ? 'inventario_' + (sucursal?.codigo || 'sucursal') + '_' + hoy() : 'formato_inventario';
    try {
      const X = await import('xlsx'); const wb = X.utils.book_new(); const ws = X.utils.aoa_to_sheet(rows);
      (ws as any)['!cols'] = [{ wch: 14 }, { wch: 34 }, { wch: 12 }, { wch: 15 }, { wch: 16 }, { wch: 10 }, { wch: 13 }, { wch: 18 }]; X.utils.book_append_sheet(wb, ws, 'Inventario');
      if (!datos) X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Instrucciones'], ['1. Una fila por producto. Cada tamaño (ej.: Oreo 250 g y Oreo 700 g) va en su propia fila, con su propio código, precio y stock.'],
        ['2. Código es obligatorio. Para un producto nuevo también Descripción y Precio de venta.'], ['3. Stock = cuántas unidades hay en la sucursal donde subes el archivo. Las otras sucursales no cambian.'],
        ['4. Precio de compra = lo que te costó cada unidad (sirve para calcular la ganancia).'], ['5. Si el producto ya está en la sucursal, al subir el archivo eliges si el stock se reemplaza o se suma.'],
        ['6. Las celdas vacías no cambian nada. Borra las filas de ejemplo antes de subir.']]), 'Instrucciones');
      descargar(base + '.xlsx', X.write(wb, { bookType: 'xlsx', type: 'array' }), 'application/octet-stream'); aviso('Archivo guardado: ' + base + '.xlsx', false);
    } catch { descargar(base + '.csv', '\ufeff' + rows.map((x) => x.map((c) => (/[;"\n\r]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : c)).join(';')).join('\r\n'), 'text/csv;charset=utf-8'); aviso('Archivo guardado: ' + base + '.csv', false); }
  };

  const subir = async (f?: File) => {
    if (!f) return; setV(null); setModo('');
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) return aviso('Usa un archivo de Excel (.xlsx o .xls) o .csv.');
    if (f.size > 5e6) return aviso('El archivo es muy grande (máximo 5 MB).');
    try {
      const rows = await leerArchivo(f);
      if (rows.length > 5001) return aviso('El archivo tiene demasiadas filas (máximo 5000 por carga).');
      const r = leerFilas(rows);
      if ('fatal' in r) return aviso(r.fatal);
      // productos nuevos en la empresa necesitan descripción y precio
      const err = [...r.err]; const filas = r.filas.filter((x) => {
        if (todos.some((p) => p.codigo === x.codigo)) return true;
        const e = !x.descripcion ? 'Producto nuevo: falta la descripción.' : !x.precio ? 'Producto nuevo: falta el precio de venta.' : '';
        if (e) err.push({ f: 0, c: x.codigo, e }); return !e;
      });
      setV({ filas, err, columnas: r.columnas, sinStock: r.sinStock, archivo: f.name });
      aviso(filas.length || err.length ? '' : 'El archivo no tiene filas con datos.', !filas.length && !err.length);
    } catch { aviso('No se pudo leer el archivo. Ábrelo en Excel, guárdalo como .xlsx y vuelve a subirlo.'); }
  };

  const enSuc = (c: string) => productos.find((p) => p.codigo === c);
  const deEmpresa = (c: string) => todos.find((p) => p.codigo === c);
  const filas = v ? v.filas : [];
  const yaEstan = filas.filter((x) => enSuc(x.codigo) && x.stock !== '');
  const nuevosEmp = filas.filter((x) => !deEmpresa(x.codigo)).length, nuevosSuc = filas.filter((x) => deEmpresa(x.codigo) && !enSuc(x.codigo)).length;
  const falta = yaEstan.length > 0 && !modo;
  const resultado = (x: FilaInv) => {
    const p = enSuc(x.codigo); const q = x.stock === '' ? null : +x.stock;
    if (!p) return q === null ? 0 : q;
    if (q === null) return p.stock;
    return modo === 'reemplazar' ? q : modo === 'sumar' ? p.stock + q : null;
  };

  const importar = async () => {
    if (!v || !filas.length || busy) return;
    if (!on) return aviso('Necesitas internet para cargar el inventario.');
    if (falta) return aviso('Elige si el stock se reemplaza o se suma.');
    const ok = await dlg.confirm('Cargar inventario', 'Se cargarán ' + filas.length + ' productos en ' + suc + (yaEstan.length ? ' y el stock de ' + yaEstan.length + ' que ya están se va a ' + (modo === 'reemplazar' ? 'REEMPLAZAR por el del Excel' : 'SUMAR al que hay') : '') + '. Las otras sucursales no cambian. ¿Continuar?', 'Cargar');
    if (!ok) return;
    setBusy(true);
    try {
      const r = await rpc('importar_inventario', { p_filas: filas, p_modo: modo || 'sumar', p_sucursal_id: sucursal?.id });
      const t = [r.nuevos_empresa && r.nuevos_empresa + ' productos nuevos', r.nuevos_sucursal && r.nuevos_sucursal + ' agregados a ' + suc, r.reemplazados && r.reemplazados + ' con stock reemplazado', r.sumados && r.sumados + ' con stock sumado', r.sin_cambio && r.sin_cambio + ' sin cambio de stock'].filter(Boolean).join(', ');
      aviso('Listo: ' + (t || 'sin cambios') + '.', false); setV(null); setModo(''); await reload();
    } catch (e: any) { aviso(e.message); dlg.alert('No se pudo cargar', e.message); }
    finally { setBusy(false); }
  };

  return (
    <Card title={'Cargar inventario desde Excel – ' + suc}>
      <p className="role" style={{ margin: '6px 0 10px' }}>Sube un Excel con los productos y su <b>stock</b>. El stock se carga solo en <b>{suc}</b>; las otras sucursales no cambian. Cada tamaño va en su propia fila (su código, precio y stock).</p>
      <div className="prow" style={{ marginBottom: 8 }}><button className="btn alt" onClick={() => bajar(false)}>Descargar formato</button><button className="btn alt" onClick={() => bajar(true)}>Exportar inventario de esta sucursal</button></div>
      <label style={{ fontSize: 13, color: 'var(--mut)' }}>Subir archivo Excel<input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => { subir(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {v && <>
        <div className="sum" style={{ fontSize: 14, fontWeight: 500 }}>{v.archivo}: {filas.length} productos para cargar · {nuevosEmp} nuevos en la empresa · {nuevosSuc} nuevos en {suc} · {yaEstan.length} ya están aquí{v.err.length ? ' · ' + v.err.length + ' con errores' : ''}</div>
        <div className="role">Columnas reconocidas: {v.columnas.join(', ')}.</div>
        {v.sinStock && <div className="bad" style={{ fontSize: 13 }}>El archivo no tiene una columna de stock (Stock, Cantidad o Existencia): solo se actualizarán los datos de los productos.</div>}
        {v.err.length > 0 && <div style={{ fontSize: 13, color: 'var(--bad)', maxHeight: 120, overflow: 'auto' }}>{v.err.slice(0, 50).map((e, i) => <div key={i}>{e.f ? 'Fila ' + e.f : 'Código'}{e.c ? ' (' + e.c + ')' : ''}: {e.e}</div>)}{v.err.length > 50 && <div>… y {v.err.length - 50} más.</div>}</div>}
        {yaEstan.length > 0 && <div className="card" style={{ margin: '10px 0', padding: 12, border: '2px solid ' + (modo ? 'var(--line)' : 'var(--bad)') }}>
          <b>{yaEstan.length} productos ya están en {suc}. ¿Qué hago con su stock?</b>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0 4px', fontWeight: 400 }}><input type="radio" name="modo" checked={modo === 'reemplazar'} onChange={() => setModo('reemplazar')} style={{ width: 'auto', margin: 0 }} /> <span><b>Reemplazar:</b> queda el número del Excel (ej.: hay 5, el Excel dice 20 → queda 20).</span></label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 400 }}><input type="radio" name="modo" checked={modo === 'sumar'} onChange={() => setModo('sumar')} style={{ width: 'auto', margin: 0 }} /> <span><b>Sumar:</b> el número del Excel se suma al que hay (ej.: hay 5, el Excel dice 20 → queda 25).</span></label>
        </div>}
        {filas.length > 0 && <div style={{ maxHeight: 320, overflow: 'auto', marginTop: 8 }}><Tbl list={filas.slice(0, 200)} cols={[
          { h: 'Código', r: (x) => x.codigo }, { h: 'Producto', r: (x) => { const p = deEmpresa(x.codigo); return nombreP({ descripcion: x.descripcion || (p ? p.descripcion : ''), tamano: x.tamano || (p ? p.tamano : '') }); } },
          { h: 'Precio venta', r: (x) => (x.precio ? m(+x.precio) : ''), n: true }, { h: 'Precio compra', r: (x) => (x.precio_compra ? m(+x.precio_compra) : ''), n: true },
          { h: 'Stock ahora', r: (x) => { const p = enSuc(x.codigo); return p ? p.stock : <span className="role">nuevo aquí</span>; }, n: true },
          { h: 'Stock Excel', r: (x) => x.stock, n: true },
          { h: 'Queda', r: (x) => { const q = resultado(x); return q === null ? <span className="bad">elige arriba</span> : <b>{q}</b>; }, n: true }]} />
          {filas.length > 200 && <div className="role">Se muestran 200 de {filas.length}; se cargan todos.</div>}</div>}
        <div className="prow" style={{ marginTop: 10 }}><button className="btn" disabled={!filas.length || !on || busy || falta} onClick={importar}>{busy ? 'Cargando…' : 'Cargar ' + filas.length + ' productos'}</button><button className="btn alt" onClick={() => { setV(null); setModo(''); setMsg(''); }}>Descartar</button></div>
        {!on && <div className="role">Necesitas internet para cargar el inventario.</div>}
      </>}
      <Msg text={msg} error={bad} />
    </Card>
  );
}
