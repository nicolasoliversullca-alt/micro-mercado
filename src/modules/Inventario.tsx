import { useEffect, useRef, useState } from 'react';
import { useAuth, useCatalog, useDlg, Prod } from '../lib/store';
import { borrarProducto } from '../lib/borrar';
import { mutate, sc } from '../lib/api';
import { Traspasos } from './Traspasos';
import { supabase } from '../lib/supabase';
import { fechaDe, fmtD, hoy, horaDe, m, num, uuid, nombreP } from '../lib/format';
import { printHtml } from '../lib/print';
import { bajoMinimo, controlBlanco, controlRep, inventarioExistente, mermas } from '../lib/reports';
import { Card, Msg, Pgrid, Tabs, Tbl } from '../components/ui';
import { CargaExcel } from '../components/CargaExcel';

export function Inventario() {
  const { hasSub } = useAuth(); const a = hasSub('Inventario', 'Existencias y mermas'); const b = hasSub('Inventario', 'Control de inventario físico'); const c = hasSub('Inventario', 'Traspasos');
  const ok = [a && 'e', b && 'c', c && 't'].filter(Boolean) as string[];
  const [tab, setTab] = useState(ok[0]); const t = ok.includes(tab) ? tab : ok[0];
  return (<><Tabs value={t} onChange={setTab} items={[...(a ? [{ k: 'e', t: 'Existencias y mermas' }] : []), ...(b ? [{ k: 'c', t: 'Control de inventario físico' }] : []), ...(c ? [{ k: 't', t: 'Traspasos' }] : [])]} />{t === 'e' ? <Existencias /> : t === 'c' ? <Control /> : <Traspasos />}</>);
}

/** Lo que costó la última vez; si no hay, el costo promedio. */
const compra = (p: { ultimo_costo?: number; costo_promedio: number }) => (p.ultimo_costo && p.ultimo_costo > 0 ? p.ultimo_costo : p.costo_promedio);
/** Costo para valorizar el stock: el promedio; si no hay, el de la última compra. */
const costo = (p: { ultimo_costo?: number; costo_promedio: number }) => (p.costo_promedio > 0 ? p.costo_promedio : p.ultimo_costo || 0);
const MOTIVOS = ['Merma', 'Pérdida', 'Producto vencido', 'Producto dañado'];
function Existencias() {
  const { productos, fp, reload } = useCatalog(); const dlg = useDlg(); const { sucursal, hasSub } = useAuth(); const puedeBorrar = hasSub('Productos', 'Catálogo');
  const [c, setC] = useState(''); const [q, setQ] = useState(''); const [mo, setMo] = useState('Merma'); const [ob, setOb] = useState(''); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false);
  const [L, setL] = useState<any[]>([]); const cref = useRef<HTMLInputElement>(null); const x = fp(c);
  const cargar = async () => { const d = new Date(); d.setHours(0, 0, 0, 0); const { data } = await sc(supabase.from('mermas').select('fecha_hora,cantidad,motivo,observacion,productos(codigo,descripcion)')).gte('fecha_hora', d.toISOString()).order('fecha_hora', { ascending: false }); setL(data || []); };
  useEffect(() => { cargar(); }, []);
  const registrar = async () => {
    const cant = Math.round(num(q)); setBad(true);
    if (!x) return setMsg('Escribe un código de producto válido.'); if (cant < 1) return setMsg('Escribe una cantidad mayor a cero.'); if (cant > x.stock) return setMsg('La cantidad supera el stock disponible (' + x.stock + ').');
    try {
      const r = await mutate('registrar_merma', { p_id_app: uuid(), p_producto_id: x.id, p_cantidad: cant, p_motivo: mo, p_obs: ob }, 'Merma ' + x.codigo);
      setMsg(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : 'Registrado: ' + cant + ' × ' + x.descripcion + ' (' + mo.toLowerCase() + ').'); setBad(false);
      setC(''); setQ(''); setOb(''); if (!r.queued) { await reload(); cargar(); } setTimeout(() => cref.current?.focus(), 30);
    } catch (e: any) { setMsg(e.message); dlg.alert('No se pudo registrar', e.message); }
  };
  const borrar = async (p: Prod) => { try { const t = await borrarProducto(p, sucursal, dlg); if (t) { setMsg(t); setBad(false); await reload(); } } catch (e: any) { dlg.alert('No se pudo borrar', e.message); } };
  const imp = async (k: string) => { try { const h = k === 'e' ? inventarioExistente(productos) : k === 'b' ? bajoMinimo(productos) : await mermas(null); if (h) printHtml(h); } catch (e: any) { dlg.alert('No se pudo generar', e.message); } };
  return (
    <Pgrid>
      <div>
        <Card title="Ajuste por pérdidas o mermas">
          <div className="frm">
            <label>Código del producto<input ref={cref} list="dlm" autoComplete="off" inputMode="numeric" value={c} onChange={(e) => setC(e.target.value)} /></label>
            <datalist id="dlm">{productos.map((p) => <option key={p.id} value={p.codigo}>{p.descripcion}</option>)}</datalist>
            <div className="sum" style={{ fontSize: 15, fontWeight: 500 }}>{!c.trim() ? 'Escribe el código del producto.' : x ? <><b>{nombreP(x)}</b> · Stock {x.stock}</> : <span className="bad">No existe ese código.</span>}</div>
            <label>Cantidad perdida<input inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <label>Motivo<select value={mo} onChange={(e) => setMo(e.target.value)}>{MOTIVOS.map((o) => <option key={o}>{o}</option>)}</select></label>
            <label>Observación (opcional)<input value={ob} onChange={(e) => setOb(e.target.value)} /></label>
          </div>
          <button className="btn" onClick={registrar}>Registrar merma</button><Msg text={msg} error={bad} />
        </Card>
        <div className="prow" style={{ marginTop: 14 }}><button className="btn alt" onClick={() => imp('e')}>🖨️ Inventario existente</button><button className="btn alt" onClick={() => imp('b')}>🖨️ Bajo stock mínimo</button><button className="btn alt" onClick={() => imp('m')}>🖨️ Mermas registradas</button></div>
        <div style={{ marginTop: 14 }}><CargaExcel /></div>
      </div>
      <div>
        <Tbl list={productos} empty="Todavía no hay productos." cols={[
          { h: 'Código', r: (p) => p.codigo }, { h: 'Producto', r: (p) => p.descripcion },
          { h: 'Stock', r: (p) => (p.stock <= p.stock_minimo ? <span className="low">{p.stock} (bajo)</span> : p.stock), n: true }, { h: 'Mín.', r: (p) => p.stock_minimo, n: true },
          { h: 'Precio de compra', r: (p) => (compra(p) > 0 ? m(compra(p)) : <span className="low">Falta</span>), n: true },
          { h: 'Precio de venta', r: (p) => m(p.precio_venta), n: true },
          { h: 'Ganancia por unidad', r: (p) => (compra(p) > 0 ? <span className={p.precio_venta < compra(p) ? 'low' : ''}>{m(p.precio_venta - compra(p))} ({Math.round((p.precio_venta - compra(p)) / p.precio_venta * 100)}%)</span> : ''), n: true },
          { h: 'Valor (al costo)', r: (p) => m(costo(p) * Math.max(0, p.stock)), n: true },
          ...(puedeBorrar ? [{ h: '', r: (p: Prod) => <button className="btn alt" title="Borrar producto" aria-label={'Borrar ' + p.codigo} style={{ padding: '4px 10px' }} onClick={() => borrar(p)}>🗑️ Borrar</button> }] : [])]} />
        <p className="role" style={{ margin: '6px 0 0' }}>Precio de compra = lo que te costó la última vez (compra, carga de Excel o traspaso). «Falta» = todavía no tiene: regístralo en Compras o súbelo con «Cargar inventario desde Excel» (aquí a la izquierda), si no la ganancia sale mal.</p>
        {L.length > 0 && <><p style={{ margin: '16px 0 6px' }}><b>Ajustes registrados hoy</b></p><Tbl list={L} cols={[
          { h: 'Hora', r: (o) => horaDe(o.fecha_hora) }, { h: 'Código', r: (o) => o.productos?.codigo }, { h: 'Producto', r: (o) => o.productos?.descripcion }, { h: 'Cant.', r: (o) => o.cantidad, n: true }, { h: 'Motivo', r: (o) => o.motivo }, { h: 'Observación', r: (o) => o.observacion }]} /></>}
      </div>
    </Pgrid>
  );
}

function Control() {
  const { productos, reload } = useCatalog(); const { me } = useAuth(); const dlg = useDlg();
  const [cnt, setCnt] = useState<Record<string, string>>({}); const [obs, setObs] = useState<Record<string, string>>({}); const [resp, setResp] = useState(me?.nombre || ''); const [sup, setSup] = useState('');
  const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [saved, setSaved] = useState<any[]>([]);
  const cargar = async () => { const { data } = await sc(supabase.from('controles_fisicos').select('*,control_fisico_items(*)')).order('fecha_hora', { ascending: false }).limit(60); setSaved(data || []); };
  useEffect(() => { cargar(); }, []);
  const dif = (id: string, st: number) => (cnt[id] === undefined || cnt[id].trim() === '' ? null : Math.round(num(cnt[id])) - st);
  const items = () => productos.map((p) => ({ producto_id: p.id, conteo_fisico: cnt[p.id] !== undefined && cnt[p.id].trim() !== '' ? String(Math.round(num(cnt[p.id]))) : '', observacion: obs[p.id] || '' }));
  const draft = () => ({ fecha_hora: new Date().toISOString(), responsable: resp, supervisor: sup, control_fisico_items: productos.map((p) => ({ codigo: p.codigo, descripcion: p.descripcion, stock_sistema: p.stock, conteo_fisico: cnt[p.id] !== undefined && cnt[p.id].trim() !== '' ? Math.round(num(cnt[p.id])) : null, observacion: obs[p.id] || '' })) });
  const guardar = async () => {
    if (!items().some((i) => i.conteo_fisico !== '')) { setBad(true); return setMsg('Registra al menos un conteo físico.'); }
    try { const r = await mutate('guardar_control_fisico', { p_id_app: uuid(), p_responsable: resp, p_supervisor: sup, p_items: items() }, 'Control físico'); setMsg(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : 'Control guardado. Ya puedes imprimirlo también desde Reportes.'); setBad(false); setCnt({}); setObs({}); setSup(''); if (!r.queued) { cargar(); reload(); } }
    catch (e: any) { setBad(true); setMsg(e.message); dlg.alert('No se pudo guardar', e.message); }
  };
  return (
    <>
      <Card title={'Control de inventario físico – ' + fmtD(hoy())}>
        <div className="frm" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
          <label>Responsable del conteo<input value={resp} onChange={(e) => setResp(e.target.value)} /></label>
          <label>Supervisor<input value={sup} onChange={(e) => setSup(e.target.value)} /></label>
        </div>
        <Tbl list={productos} empty="Todavía no hay productos." cols={[
          { h: 'Código', r: (p) => p.codigo }, { h: 'Producto', r: (p) => p.descripcion }, { h: 'Stock sistema', r: (p) => p.stock, n: true },
          { h: 'Conteo físico', r: (p) => <input inputMode="numeric" style={{ width: 90, margin: 0 }} value={cnt[p.id] ?? ''} onChange={(e) => setCnt({ ...cnt, [p.id]: e.target.value })} /> },
          { h: 'Diferencia', n: true, r: (p) => { const d = dif(p.id, p.stock); return d === null ? '' : <b className={d < 0 ? 'low' : ''}>{d > 0 ? '+' : ''}{d}</b>; } },
          { h: 'Observación', r: (p) => <input style={{ margin: 0, minWidth: 140 }} value={obs[p.id] ?? ''} onChange={(e) => setObs({ ...obs, [p.id]: e.target.value })} /> }]} />
        <div className="prow" style={{ marginTop: 12 }}>
          <button className="btn" onClick={guardar}>Guardar control</button><button className="btn alt" onClick={() => printHtml(controlRep(draft()))}>🖨️ Imprimir control</button>
          <button className="btn alt" onClick={() => printHtml(controlBlanco(productos))}>🖨️ Imprimir hoja en blanco</button><button className="btn alt" onClick={() => { setCnt({}); setObs({}); setMsg(''); }}>Limpiar</button>
        </div>
        <Msg text={msg} error={bad} />
      </Card>
      <Card title="Controles guardados" style={{ marginTop: 14 }}>
        <Tbl list={saved} empty="Aún no hay controles guardados." cols={[
          { h: 'Fecha', r: (c) => fmtD(fechaDe(c.fecha_hora)) }, { h: 'Hora', r: (c) => horaDe(c.fecha_hora) }, { h: 'Responsable', r: (c) => c.responsable }, { h: 'Supervisor', r: (c) => c.supervisor },
          { h: 'Contados', n: true, r: (c) => (c.control_fisico_items || []).filter((i: any) => i.conteo_fisico !== null).length + ' de ' + (c.control_fisico_items || []).length },
          { h: '', r: (c) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => printHtml(controlRep(c))}>Imprimir</button> }]} />
      </Card>
    </>
  );
}
