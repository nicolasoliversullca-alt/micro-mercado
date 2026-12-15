import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth, useDlg } from '../lib/store';
import { mutate, rpc } from '../lib/api';
import { hoy, m, uuid } from '../lib/format';
import { printHtml } from '../lib/print';
import { CATS_GASTO, FORMA_G, Gasto, gastos, gastosHtml, efectivoVendido, listarProveedores, Prov, totalesGastos } from '../lib/reports';
import { Card, Msg, Pgrid, Tbl } from '../components/ui';

const F0 = { cat: '', desc: '', monto: '', forma: 'efectivo', comp: '', prov: '' };

export function Caja() {
  const { sucursal, hasSub } = useAuth(); const dlg = useDlg();
  const puedeReg = hasSub('Caja', 'Registrar gastos'), puedeAnular = hasSub('Caja', 'Anular gastos');
  const [fecha, setFecha] = useState(hoy()); const [G, setG] = useState<Gasto[] | null>(null); const [ef, setEf] = useState(0); const [P, setP] = useState<Prov[]>([]);
  const [f, setF] = useState({ ...F0 }); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  const aviso = (t: string, e = true) => { setMsg(t); setBad(e); };

  const cargar = useCallback(async () => {
    try { setErr(''); const [g, e, p] = await Promise.all([gastos(fecha, fecha), efectivoVendido(fecha), listarProveedores().catch(() => [] as Prov[])]); setG(g); setEf(e); setP(p.filter((x) => x.activo)); }
    catch (e: any) { setErr(e.message || 'No se pudo cargar'); setG((x) => x || []); }
  }, [fecha, sucursal?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setG(null); cargar(); }, [cargar]);

  const T = useMemo(() => totalesGastos(G || []), [G]);
  const guardar = async () => {
    if (busy) return; const monto = Number(String(f.monto).replace(',', '.'));
    if (!f.cat) return aviso('Elige la categoría del gasto.');
    if (!f.desc.trim()) return aviso('Escribe en qué se gastó.');
    if (!(monto > 0)) return aviso('Escribe un monto mayor a cero.');
    if (f.forma === 'efectivo' && monto > ef - T.efectivo && !(await dlg.confirm('El efectivo no alcanza', 'Según el sistema hoy hay ' + m(Math.max(ef - T.efectivo, 0)) + ' en efectivo de ventas y este gasto es de ' + m(monto) + '. ¿Quieres registrarlo de todos modos?'))) return;
    setBusy(true);
    try {
      const r = await mutate('registrar_gasto', { p_id_app: uuid(), p_categoria: f.cat, p_descripcion: f.desc, p_monto: Math.round(monto * 100) / 100, p_forma: f.forma, p_comprobante: f.comp, p_proveedor_id: f.prov || null }, 'Gasto: ' + f.desc.trim().slice(0, 40));
      aviso(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : 'Gasto registrado: ' + m(monto) + ' · ' + f.cat, false);
      setF({ ...F0, forma: f.forma }); if (!r.queued) { if (fecha !== hoy()) setFecha(hoy()); else await cargar(); }
    } catch (e: any) { aviso(e.message); dlg.alert('No se pudo guardar', e.message); } finally { setBusy(false); }
  };
  const [anu, setAnu] = useState<Gasto | null>(null); const [mot, setMot] = useState('');
  const anular = async () => {
    if (!anu || busy) return; if (mot.trim().length < 3) return dlg.alert('Falta el motivo', 'Escribe el motivo de la anulación.');
    setBusy(true);
    try { await rpc('anular_gasto', { p_id: anu.id, p_motivo: mot.trim() }); aviso('Gasto anulado.', false); setAnu(null); setMot(''); await cargar(); } catch (e: any) { dlg.alert('No se pudo anular', e.message); } finally { setBusy(false); }
  };
  const imprimir = () => { const h = gastosHtml(G || [], fecha, fecha); if (h) printHtml(h); else dlg.alert('Sin gastos', 'No hay gastos registrados en esa fecha.'); };

  return (
    <Pgrid>
      <div>
        {puedeReg ? (
          <Card title="Registrar gasto">
            <p className="role" style={{ margin: '0 0 8px' }}>Solo para gastos que <span style={{ fontWeight: 700 }}>no</span> son compra de productos (eso va en Compras).</p>
            <div className="frm">
              <label>Categoría<select value={f.cat} onChange={(e) => set('cat', e.target.value)}><option value="">Elegir…</option>{CATS_GASTO.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>¿En qué se gastó?<input value={f.desc} maxLength={200} placeholder="Ej.: Factura de luz de noviembre" onChange={(e) => set('desc', e.target.value)} /></label>
              <label>Monto (Bs)<input inputMode="decimal" value={f.monto} onChange={(e) => set('monto', e.target.value)} /></label>
              <label>Forma de pago<select value={f.forma} onChange={(e) => set('forma', e.target.value)}>{Object.entries(FORMA_G).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Proveedor (opcional)<select value={f.prov} onChange={(e) => set('prov', e.target.value)}><option value="">Ninguno</option>{P.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
              <label>Nro. de comprobante o factura (opcional)<input value={f.comp} maxLength={40} onChange={(e) => set('comp', e.target.value)} /></label>
            </div>
            <div className="act"><button className="btn" disabled={busy} onClick={guardar}>Guardar gasto</button></div>
            <Msg text={msg} error={bad} />
          </Card>
        ) : <div className="card empty">Tu usuario puede ver los gastos pero no registrarlos.</div>}
      </div>
      <div>
        {anu && (
          <Card title="Anular gasto">
            <div className="sum" style={{ fontSize: 15 }}>{m(anu.monto)} · {anu.categoria} · {anu.descripcion}</div>
            <div className="frm"><label>Motivo de la anulación<input value={mot} maxLength={200} onChange={(e) => setMot(e.target.value)} placeholder="Ej.: Monto mal escrito" /></label></div>
            <div className="act"><button className="btn" disabled={busy} onClick={anular}>Confirmar anulación</button><button className="btn alt" onClick={() => setAnu(null)}>Cancelar</button></div>
            <p className="role">No se borra: queda registrado con el motivo y deja de contar en los totales.</p>
          </Card>
        )}
        <div className="frm" style={{ marginBottom: 8 }}><label>Fecha<input type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value || hoy())} /></label></div>
        {err && <div className="card empty">Este módulo necesita internet para mostrar los gastos. {err} <button className="btn alt" onClick={cargar}>Reintentar</button></div>}
        {G === null ? <div className="card empty">Cargando…</div> : (
          <>
            <div className="card"><div className="sum" style={{ fontSize: 15, lineHeight: 1.8 }}>
              Gastos del día: <span style={{ fontWeight: 800, fontSize: 18 }}>{m(T.total)}</span> ({T.n})
              <br />Efectivo {m(T.efectivo)} · QR {m(T.qr)} · Transferencia {m(T.transferencia)}
              <br />Efectivo vendido: {m(ef)} − gastos en efectivo: {m(T.efectivo)} = <span style={{ fontWeight: 800, fontSize: 15 }}>Efectivo neto en caja: {m(ef - T.efectivo)}</span>
            </div></div>
            <Tbl list={G} empty="No hay gastos registrados en esta fecha." cols={[
              { h: 'Hora', r: (g) => g.hora }, { h: 'Categoría', r: (g) => g.categoria },
              { h: 'Detalle', r: (g) => <span style={g.anulado ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{g.descripcion}{g.proveedor_nombre ? ' · ' + g.proveedor_nombre : ''}{g.comprobante ? ' · Comp. ' + g.comprobante : ''}{g.anulado && <b> (anulado: {g.anulado_motivo})</b>}</span> },
              { h: 'Pago', r: (g) => FORMA_G[g.forma_pago] || g.forma_pago },
              { h: 'Monto', r: (g) => <span style={g.anulado ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{m(g.monto)}</span>, n: true },
              { h: 'Registró', r: (g) => g.usuario_nombre },
              { h: '', r: (g) => (puedeAnular && !g.anulado ? <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => { setAnu(g); setMot(''); }}>Anular</button> : null) },
            ]} />
            <div className="act"><button className="btn alt" disabled={!G.length} onClick={imprimir}>🖨️ Imprimir gastos del día</button></div>
          </>
        )}
      </div>
    </Pgrid>
  );
}
