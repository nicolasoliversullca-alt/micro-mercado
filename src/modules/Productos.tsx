import { useRef, useState } from 'react';
import { useAuth, useCatalog, useDlg, Prod } from '../lib/store';
import { mutate, rpc, subirImagen } from '../lib/api';
import { m, nombreP, num, uuid } from '../lib/format';
import { LBG, lblHtml, lblPages, printHtml } from '../lib/print';
import { masVendidos, todosProductos } from '../lib/reports';
import { Card, Html, Msg, Pgrid, Tabs, Tbl, Thumb } from '../components/ui';
import { CameraScanner } from '../components/Scanner';
import { borrarProducto } from '../lib/borrar';

export function Productos() {
  const { hasSub } = useAuth(); const a = hasSub('Productos', 'Catálogo'); const b = hasSub('Productos', 'Códigos de barras');
  const [tab, setTab] = useState(a ? 'c' : 'b');
  const t = tab === 'c' && !a ? 'b' : tab === 'b' && !b ? 'c' : tab;
  return (
    <>
      <Tabs value={t} onChange={setTab} items={[...(a ? [{ k: 'c', t: 'Catálogo' }] : []), ...(b ? [{ k: 'b', t: 'Códigos de barras' }] : [])]} />
      {t === 'c' ? <Catalogo /> : <Etiquetas />}
    </>
  );
}

const F0 = { id: '', codigo: '', codigo_barras: '', descripcion: '', tamano: '', precio: '', stock_minimo: '5', imagen_url: '', version: null as number | null | undefined };

function Catalogo() {
  const { productos, todos, reload } = useCatalog(); const dlg = useDlg(); const { sucursal } = useAuth();
  const [f, setF] = useState({ ...F0 }); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [cam, setCam] = useState(false); const [q, setQ] = useState(''); const [subiendo, setSub] = useState(false);
  const cref = useRef<HTMLInputElement>(null); const ed = !!f.id;
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  const lista = productos.filter((p) => { const t = q.toLowerCase(); return !t || p.descripcion.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t) || (p.codigo_barras || '').includes(t); });

  const aviso = (m_: string, error = true) => { setMsg(m_); setBad(error); };
  const guardar = async () => {
    const codigo = f.codigo.trim(); let cb = f.codigo_barras.trim(); if (cb === codigo) cb = '';
    if (!codigo) return aviso('Escribe el código.'); if (!f.descripcion.trim()) return aviso('Escribe la descripción.'); if (!num(f.precio)) return aviso('Escribe el precio de venta.');
    if (productos.some((p) => p.id !== f.id && p.codigo === codigo)) { aviso('Ese código ya existe.'); return dlg.alert('Este código ya existe', 'El código ' + codigo + ' ya está asignado a otro producto. Usa un código distinto.').then(() => cref.current?.focus()); }
    if (!ed && otro) { aviso('Ese código ya es de «' + nombreP(otro) + '» en otra sucursal. Usa «Agregar a esta sucursal» o un código distinto.'); return; }
    if (cb && todos.some((p) => p.id !== f.id && (p.codigo === cb || p.codigo_barras === cb))) { aviso('Ese código de barras ya está asignado a otro producto.'); return dlg.alert('Código de barras repetido', 'El código de barras ' + cb + ' ya está asignado a otro producto.'); }
    try {
      const r = await mutate('guardar_producto', { p_id: f.id || uuid(), p_codigo: codigo, p_codigo_barras: cb, p_descripcion: f.descripcion, p_tamano: f.tamano, p_precio: num(f.precio), p_stock_minimo: Math.round(num(f.stock_minimo)), p_imagen_url: f.imagen_url, ...(f.id && f.version ? { p_version: f.version } : {}), p_sucursal_id: sucursal?.id }, 'Producto ' + codigo);
      aviso(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : (ed ? 'Cambios guardados: ' : 'Producto creado: ') + f.descripcion, false);
      setF({ ...F0 }); if (!r.queued) await reload(); setTimeout(() => cref.current?.focus(), 30);
    } catch (e: any) { aviso(e.message); dlg.alert('No se pudo guardar', e.message); }
  };
  // producto que ya existe en la empresa pero no en esta sucursal (mismo código)
  const otro = !ed && f.codigo.trim() ? todos.find((p) => p.codigo === f.codigo.trim() && !productos.some((x) => x.id === p.id)) : undefined;
  const agregarAqui = async (p: Prod) => {
    try { await rpc('agregar_producto_sucursal', { p_producto_id: p.id, p_sucursal_id: sucursal?.id }); aviso('Agregado a ' + (sucursal?.nombre || 'esta sucursal') + ': ' + nombreP(p) + ' (stock 0). Carga su stock con una compra o con el Excel de Inventario.', false); setF({ ...F0 }); await reload(); }
    catch (e: any) { aviso(e.message); dlg.alert('No se pudo agregar', e.message); }
  };
  const borrarAqui = async () => {
    const p = productos.find((x) => x.id === f.id); if (!p) return;
    try { const t = await borrarProducto(p, sucursal, dlg); if (t) { aviso(t, false); setF({ ...F0 }); await reload(); } }
    catch (e: any) { aviso(e.message); dlg.alert('No se pudo borrar', e.message); }
  };
  // otro tamaño del mismo producto: es un producto aparte con su código, precio y stock
  const otroTamano = () => { setF({ ...F0, descripcion: f.descripcion, stock_minimo: f.stock_minimo, imagen_url: f.imagen_url }); aviso('Escribe el código, el tamaño y el precio del nuevo tamaño de «' + f.descripcion + '».', false); setTimeout(() => cref.current?.focus(), 30); };
  const elegir = (p: Prod) => { setF({ id: p.id, codigo: p.codigo, codigo_barras: p.codigo_barras || '', descripcion: p.descripcion, tamano: p.tamano, precio: String(p.precio_venta), stock_minimo: String(p.stock_minimo), imagen_url: p.imagen_url, version: p.version }); setMsg(''); window.scrollTo(0, 0); };
  const foto = async (file?: File) => { if (!file) return; setSub(true); try { set('imagen_url', await subirImagen(file, 'productos')); } catch (e: any) { dlg.alert('No se pudo subir la imagen', e.message); } finally { setSub(false); } };
  const imprimir = async (k: 'todos' | 'vendidos') => { try { const h = k === 'todos' ? todosProductos(productos) : await masVendidos(); if (h) printHtml(h); else dlg.alert('Sin datos', 'Todavía no hay ventas registradas.'); } catch (e: any) { dlg.alert('No se pudo generar el reporte', e.message); } };

  return (
    <>
      <Pgrid>
        <div>
          <Card title={ed ? 'Modificar producto ' + f.codigo : 'Nuevo producto'}>
            <div className="frm">
              <label>Código<input ref={cref} value={f.codigo} readOnly={ed} className={ed ? 'ro' : ''} onChange={(x) => set('codigo', x.target.value)} /></label>
              <label>Código de barras del envoltorio (opcional)
                <div style={{ display: 'flex', gap: 8 }}><input style={{ flex: 1 }} inputMode="numeric" value={f.codigo_barras} placeholder="Escanéalo con el lector o la cámara" onChange={(x) => set('codigo_barras', x.target.value)} />
                  <button type="button" className="btn alt" style={{ whiteSpace: 'nowrap' }} onClick={() => setCam(true)}>📷 Escanear</button></div></label>
              {otro && <div className="sum" style={{ fontSize: 14, fontWeight: 500 }}>Ese código ya existe en otra sucursal: <b>{nombreP(otro)}</b> ({m(otro.precio_venta)}). <button type="button" className="btn" style={{ padding: '4px 12px', marginLeft: 6 }} onClick={() => agregarAqui(otro)}>Agregar a esta sucursal</button></div>}
              <label>Descripción del producto<input value={f.descripcion} onChange={(x) => set('descripcion', x.target.value)} /></label>
              <label>Tamaño (ejemplo: M2, 500 g, 1 L)<input value={f.tamano} onChange={(x) => set('tamano', x.target.value)} /></label>
              <label>Precio de venta (Bs)<input inputMode="decimal" value={f.precio} onChange={(x) => set('precio', x.target.value)} /></label>
              <label>Stock mínimo<input inputMode="decimal" value={f.stock_minimo} onChange={(x) => set('stock_minimo', x.target.value)} /></label>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
              <div className="photo" style={{ width: 110, height: 90, margin: 0, padding: 0, background: 'var(--bg)', color: 'var(--mut)' }}>{f.imagen_url ? <img src={f.imagen_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 12 }} /> : <i style={{ fontSize: 32 }}>📷</i>}</div>
              <label style={{ fontSize: 13, color: 'var(--mut)', flex: 1 }}>Imagen del producto{subiendo && ' (subiendo…)'}<input type="file" accept="image/*" onChange={(x) => foto(x.target.files?.[0])} /></label>
            </div>
            <div className="act"><button className="btn" onClick={guardar}>Guardar producto</button><button className="btn alt b2" disabled={!ed} onClick={guardar}>Modificar producto</button><button className="btn alt b3" disabled={!ed && !f.codigo} onClick={() => { setF({ ...F0 }); setMsg(''); }}>Cancelar</button></div>
            {ed && <div className="prow" style={{ marginTop: 8 }}><button className="btn alt" onClick={otroTamano}>➕ Agregar otro tamaño</button><button className="btn alt" onClick={borrarAqui}>🗑️ Borrar producto</button></div>}
            <Msg text={msg} error={bad} />
          </Card>
        </div>
        <div>
          <div className="prow"><button className="btn alt" onClick={() => imprimir('todos')}>🖨️ Imprimir todos los productos</button><button className="btn alt" onClick={() => imprimir('vendidos')}>🖨️ Imprimir más vendidos</button></div>
          <input placeholder="Buscar por código, código de barras o descripción" value={q} onChange={(x) => setQ(x.target.value)} />
          <Tbl list={lista} empty="Todavía no hay productos. Crea el primero con el formulario." cols={[
            { h: 'Foto', r: (p) => <Thumb url={p.imagen_url} /> }, { h: 'Código', r: (p) => p.codigo }, { h: 'Cód. barras', r: (p) => p.codigo_barras || '—' },
            { h: 'Descripción', r: (p) => <div style={{ minWidth: 240 }}>{p.descripcion}</div> }, { h: 'Tamaño', r: (p) => <div style={{ minWidth: 130 }}>{p.tamano}</div> },
            { h: 'Precio', r: (p) => m(p.precio_venta), n: true }, { h: 'Stock', r: (p) => p.stock, n: true }, { h: 'Mín.', r: (p) => p.stock_minimo, n: true },
            { h: '', r: (p) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(p)}>Elegir</button> },
          ]} />
        </div>
      </Pgrid>
      {cam && <CameraScanner onClose={() => setCam(false)} onCode={(c) => { set('codigo_barras', c); }} />}
    </>
  );
}

function Etiquetas() {
  const { productos, fp } = useCatalog(); const dlg = useDlg();
  const [c, setC] = useState(''); const [n, setN] = useState('1'); const [sz, setSz] = useState('m');
  const x = fp(c); const g = LBG[sz]; const per = g.c * g.r; const nn = Math.max(0, Math.round(num(n))); const pg = Math.max(1, Math.ceil(nn / per));
  const imprimir = () => {
    if (!x) return dlg.alert('Elige un producto', 'Escribe un código de producto válido para imprimir su etiqueta.');
    if (nn < 1 || nn > 500) return dlg.alert('Cantidad no válida', 'Escribe una cantidad de etiquetas entre 1 y 500.');
    printHtml(lblPages(x, sz, nn));
  };
  return (
    <Pgrid>
      <div>
        <Card title="Etiqueta de código de barras">
          <div className="frm"><label>Código del producto<input value={c} list="dlc" autoComplete="off" onChange={(e) => setC(e.target.value)} /></label></div>
          <datalist id="dlc">{productos.map((p) => <option key={p.id} value={p.codigo}>{p.descripcion}</option>)}</datalist>
          <div className="sum" style={{ fontSize: 14, fontWeight: 500 }}>{!c.trim() ? 'Escribe el código del producto.' : x ? <><b>{x.descripcion}</b> · {x.tamano || 'sin tamaño'} · {m(x.precio_venta)}</> : <span className="bad">No existe ese código.</span>}</div>
          <div className="frm">
            <label>Cantidad de etiquetas<input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} /></label>
            <label>Tamaño de la etiqueta<select value={sz} onChange={(e) => setSz(e.target.value)}><option value="s">Pequeño (30 × 20 mm)</option><option value="m">Mediano (40 × 25 mm)</option><option value="l">Grande (50 × 30 mm)</option></select></label>
          </div>
          <div className="role" style={{ margin: '0 0 10px' }}>Hoja carta: caben <b>{per}</b> etiquetas por hoja ({g.c} columnas × {g.r} filas). Se imprimirán <b>{pg}</b> hoja{pg > 1 ? 's' : ''}.</div>
          <div className="act"><button className="btn" onClick={imprimir}>🖨️ Imprimir etiquetas</button></div>
        </Card>
        <Card title="Vista previa" style={{ marginTop: 14 }}>
          <div id="bprev" style={{ marginTop: 10 }}>{x ? <Html html={lblHtml(x, sz)} /> : <div className="role" style={{ padding: 20, textAlign: 'center' }}>La etiqueta aparecerá aquí.</div>}</div>
        </Card>
      </div>
      <div>
        <Tbl list={productos} empty="Todavía no hay productos." cols={[
          { h: 'Foto', r: (p) => <Thumb url={p.imagen_url} /> }, { h: 'Código', r: (p) => p.codigo }, { h: 'Descripción', r: (p) => <div style={{ minWidth: 220 }}>{p.descripcion}</div> },
          { h: 'Tamaño', r: (p) => <div style={{ minWidth: 120 }}>{p.tamano}</div> }, { h: 'Precio', r: (p) => m(p.precio_venta), n: true },
          { h: '', r: (p) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => setC(p.codigo)}>Elegir</button> },
        ]} />
      </div>
    </Pgrid>
  );
}
