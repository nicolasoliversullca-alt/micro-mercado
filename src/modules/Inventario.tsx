import { useEffect, useRef, useState } from 'react';
import { useAuth, useCatalog, useDlg } from '../lib/store';
import { mutate, rpc, sc } from '../lib/api';
import { Traspasos } from './Traspasos';
import { supabase } from '../lib/supabase';
import { fechaDe, fmtD, hoy, horaDe, m, num, uuid } from '../lib/format';
import { printHtml } from '../lib/print';
import { bajoMinimo, controlBlanco, controlRep, inventarioExistente, mermas } from '../lib/reports';
import { Card, Msg, Pgrid, Tabs, Tbl } from '../components/ui';

export function Inventario() {
  const { hasSub } = useAuth(); const a = hasSub('Inventario', 'Existencias y mermas'); const b = hasSub('Inventario', 'Control de inventario físico'); const c = hasSub('Inventario', 'Traspasos'); const r = hasSub('Inventario', 'Reiniciar inventario');
  const ok = [a && 'e', b && 'c', c && 't', r && 'r'].filter(Boolean) as string[];
  const [tab, setTab] = useState(ok[0]); const t = ok.includes(tab) ? tab : ok[0];
  if (!t) return <Card title="Inventario"><p>No tienes acceso a ninguna sección de Inventario.</p></Card>;
  return (<><Tabs value={t} onChange={setTab} items={[...(a ? [{ k: 'e', t: 'Existencias y mermas' }] : []), ...(b ? [{ k: 'c', t: 'Control de inventario físico' }] : []), ...(c ? [{ k: 't', t: 'Traspasos' }] : []), ...(r ? [{ k: 'r', t: 'Reiniciar inventario' }] : [])]} />{t === 'e' ? <Existencias /> : t === 'c' ? <Control /> : t === 'r' ? <Reiniciar /> : <Traspasos />}</>);
}

const MOTIVOS = ['Merma', 'Pérdida', 'Producto vencido', 'Producto dañado'];
function Existencias() {
  const { productos, fp, reload } = useCatalog(); const dlg = useDlg();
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
  const imp = async (k: string) => { try { const h = k === 'e' ? inventarioExistente(productos) : k === 'b' ? bajoMinimo(productos) : await mermas(null); if (h) printHtml(h); } catch (e: any) { dlg.alert('No se pudo generar', e.message); } };
  return (
    <Pgrid>
      <div>
        <Card title="Ajuste por pérdidas o mermas">
          <div className="frm">
            <label>Código del producto<input ref={cref} list="dlm" autoComplete="off" inputMode="numeric" value={c} onChange={(e) => setC(e.target.value)} /></label>
            <datalist id="dlm">{productos.map((p) => <option key={p.id} value={p.codigo}>{p.descripcion}</option>)}</datalist>
            <div className="sum" style={{ fontSize: 15, fontWeight: 500 }}>{!c.trim() ? 'Escribe el código del producto.' : x ? <><b>{x.descripcion}</b> · Stock {x.stock}</> : <span className="bad">No existe ese código.</span>}</div>
            <label>Cantidad perdida<input inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <label>Motivo<select value={mo} onChange={(e) => setMo(e.target.value)}>{MOTIVOS.map((o) => <option key={o}>{o}</option>)}</select></label>
            <label>Observación (opcional)<input value={ob} onChange={(e) => setOb(e.target.value)} /></label>
          </div>
          <button className="btn" onClick={registrar}>Registrar merma</button><Msg text={msg} error={bad} />
        </Card>
        <div className="prow" style={{ marginTop: 14 }}><button className="btn alt" onClick={() => imp('e')}>🖨️ Inventario existente</button><button className="btn alt" onClick={() => imp('b')}>🖨️ Bajo stock mínimo</button><button className="btn alt" onClick={() => imp('m')}>🖨️ Mermas registradas</button></div>
      </div>
      <div>
        <Tbl list={productos} empty="Todavía no hay productos." cols={[
          { h: 'Código', r: (p) => p.codigo }, { h: 'Producto', r: (p) => p.descripcion },
          { h: 'Stock', r: (p) => (p.stock <= p.stock_minimo ? <span className="low">{p.stock} (bajo)</span> : p.stock), n: true }, { h: 'Mín.', r: (p) => p.stock_minimo, n: true },
          { h: 'Costo promedio', r: (p) => m(p.costo_promedio), n: true }, { h: 'Valor', r: (p) => m(p.costo_promedio * p.stock), n: true }]} />
        {L.length > 0 && <><p style={{ margin: '16px 0 6px' }}><b>Ajustes registrados hoy</b></p><Tbl list={L} cols={[
          { h: 'Hora', r: (o) => horaDe(o.fecha_hora) }, { h: 'Código', r: (o) => o.productos?.codigo }, { h: 'Producto', r: (o) => o.productos?.descripcion }, { h: 'Cant.', r: (o) => o.cantidad, n: true }, { h: 'Motivo', r: (o) => o.motivo }, { h: 'Observación', r: (o) => o.observacion }]} /></>}
      </div>
    </Pgrid>
  );
}

function Control() {
  const { productos, reload } = useCatalog(); const { me, hasSub, online } = useAuth(); const dlg = useDlg(); const puedeAjustar = hasSub('Inventario', 'Ajustar stock'); const [aplicando, setAplicando] = useState('');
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
  const difs = (c: any) => (c.control_fisico_items || []).filter((i: any) => i.conteo_fisico !== null && i.conteo_fisico !== i.stock_sistema);
  const aplicar = async (c: any) => {
    if (aplicando) return;
    if (!online) return dlg.alert('Sin internet', 'Para aplicar un conteo al stock necesitas conexión a internet.');
    const d = difs(c);
    if (!d.length) return dlg.alert('Sin diferencias', 'En este control lo contado coincide con el sistema: no hay nada que ajustar.', 'ℹ️');
    const det = d.slice(0, 8).map((i: any) => i.descripcion + ': ' + (i.conteo_fisico - i.stock_sistema > 0 ? '+' : '') + (i.conteo_fisico - i.stock_sistema)).join(' · ') + (d.length > 8 ? ' · y ' + (d.length - 8) + ' más' : '');
    if (!(await dlg.confirm('¿Aplicar este conteo al stock?', 'Se corregirá el stock de ' + d.length + ' producto(s) con la diferencia contada: ' + det + '. Cada cambio queda registrado como «Ajuste por conteo físico» y no se puede aplicar dos veces.', 'Sí, aplicar'))) return;
    setAplicando(c.id);
    try { const r = await rpc('aplicar_control_fisico', { p_control_id: c.id }); await dlg.alert('Stock corregido', 'Se ajustaron ' + r.productos + ' producto(s) (' + r.unidades + ' unidades en total).', '✅'); await cargar(); await reload(); }
    catch (e: any) { dlg.alert('No se pudo aplicar', e.message); } finally { setAplicando(''); }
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
          { h: 'Stock', r: (c) => (c.aplicado_en ? <span title={'Aplicado el ' + fmtD(fechaDe(c.aplicado_en)) + ' ' + horaDe(c.aplicado_en)}>✅ Aplicado</span> : difs(c).length ? <span className="low">{difs(c).length} con diferencia</span> : 'Sin diferencias') },
          { h: '', r: (c) => <div className="prow" style={{ gap: 6 }}><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => printHtml(controlRep(c))}>Imprimir</button>
            {puedeAjustar && !c.aplicado_en && difs(c).length > 0 && <button className="btn" style={{ padding: '4px 12px' }} disabled={!!aplicando} onClick={() => aplicar(c)}>{aplicando === c.id ? 'Aplicando…' : 'Aplicar al stock'}</button>}</div> }]} />
      </Card>
    </>
  );
}

function Reiniciar() {
  const { productos, reload } = useCatalog(); const { sucursal, online } = useAuth(); const dlg = useDlg();
  const [mot, setMot] = useState(''); const [conf, setConf] = useState(''); const [resp, setResp] = useState(false); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false);
  const con = productos.filter((p) => p.stock !== 0); const uni = con.reduce((t, p) => t + p.stock, 0); const val = con.reduce((t, p) => t + p.stock * p.costo_promedio, 0);
  const listo = online && mot.trim().length >= 3 && conf.trim().toUpperCase() === 'REINICIAR' && resp && con.length > 0 && !busy;
  const ejecutar = async () => {
    if (!listo) return;
    if (!(await dlg.confirm('Última confirmación', 'Se pondrá en 0 el stock de ' + con.length + ' producto(s) de ' + (sucursal?.nombre || 'esta sucursal') + '. Esto no se puede deshacer desde la app.', 'Sí, reiniciar'))) return;
    setBusy(true);
    try {
      const r = await rpc('reiniciar_inventario', { p_motivo: mot.trim() });
      setBad(false); setMsg('Inventario reiniciado: ' + r.productos + ' producto(s), ' + r.unidades + ' unidades, valor al costo ' + m(r.valor) + '. Ahora registra la mercadería real con Compras.');
      setMot(''); setConf(''); setResp(false); await reload();
    } catch (e: any) { setBad(true); setMsg(e.message); dlg.alert('No se pudo reiniciar', e.message); } finally { setBusy(false); }
  };
  return (
    <Pgrid>
      <Card title={'Reiniciar inventario – ' + (sucursal?.nombre || '')}>
        <p>Pone en <b>0</b> el stock de todos los productos de <b>esta sucursal</b>. Úsalo para empezar a contar desde cero (por ejemplo, después de hacer pruebas).</p>
        <p><b>No se borra</b> el catálogo, los precios, las ventas, las compras ni los reportes. Cada producto queda con un movimiento «Reinicio de inventario» con tu nombre y el motivo.</p>
        {!online && <p className="bad">Necesitas internet para reiniciar el inventario.</p>}
        <div className="sum" style={{ fontSize: 15, margin: '10px 0' }}>Productos con stock: <b>{con.length}</b> · Unidades: <b>{uni}</b> · Valor al costo: <b>{m(val)}</b></div>
        <div className="frm">
          <label>Motivo<input maxLength={200} value={mot} onChange={(e) => setMot(e.target.value)} placeholder="Ej.: Fin de las pruebas, empezar inventario real" /></label>
          <label>Escribe REINICIAR para confirmar<input value={conf} onChange={(e) => setConf(e.target.value)} autoComplete="off" /></label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={resp} onChange={(e) => setResp(e.target.checked)} />Ya hice una copia de seguridad (Configuración → Respaldo) o no la necesito.</label>
        </div>
        <button className="btn" disabled={!listo} onClick={ejecutar}>{busy ? 'Reiniciando…' : 'Reiniciar inventario'}</button><Msg text={msg} error={bad} />
      </Card>
      <div>
        <Tbl list={con} empty="Ningún producto tiene stock en esta sucursal." cols={[
          { h: 'Código', r: (p) => p.codigo }, { h: 'Producto', r: (p) => p.descripcion }, { h: 'Stock actual', r: (p) => p.stock, n: true }, { h: 'Valor', r: (p) => m(p.costo_promedio * p.stock), n: true }]} />
      </div>
    </Pgrid>
  );
}
