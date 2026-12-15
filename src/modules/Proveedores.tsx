import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth, useDlg } from '../lib/store';
import { mutate } from '../lib/api';
import { esc, fechaDe, fmtD, m, sumBy, uuid } from '../lib/format';
import { printHtml } from '../lib/print';
import { comprasDeProveedores, directorioProveedoresHtml, historialProveedorHtml, listarProveedores, Prov, ProvLinea } from '../lib/reports';
import { Card, Msg, Pgrid, Tbl } from '../components/ui';

const F0 = { id: '', nombre: '', contacto: '', celular: '', correo: '', nit: '', direccion: '', notas: '', activo: true, version: null as number | null | undefined };

export function Proveedores() {
  const { sucursal } = useAuth(); const dlg = useDlg();
  const [P, setP] = useState<Prov[] | null>(null); const [L, setL] = useState<ProvLinea[]>([]); const [err, setErr] = useState('');
  const [f, setF] = useState({ ...F0 }); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false);
  const [q, setQ] = useState(''); const [sel, setSel] = useState('');
  const ed = !!f.id; const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const aviso = (t: string, e = true) => { setMsg(t); setBad(e); };

  const cargar = useCallback(async () => {
    try { setErr(''); const [p, l] = await Promise.all([listarProveedores(), comprasDeProveedores()]); setP(p); setL(l); }
    catch (e: any) { setErr(e.message || 'No se pudo cargar'); setP((x) => x || []); }
  }, [sucursal?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setP(null); setSel(''); cargar(); }, [cargar]);

  // resumen de compras de cada proveedor en la sucursal de trabajo
  const res = useMemo(() => {
    const r = new Map<string, { n: number; t: number; u: string; c: Set<string> }>();
    L.forEach((x) => { const a = r.get(x.proveedor_id) || { n: 0, t: 0, u: '', c: new Set<string>() }; a.c.add(x.compra_id); a.t += x.monto; if (x.fecha > a.u) a.u = x.fecha; r.set(x.proveedor_id, a); });
    const o = new Map<string, { n: number; t: number; u: string }>(); r.forEach((a, k) => o.set(k, { n: a.c.size, t: a.t, u: a.u })); return o;
  }, [L]);

  const guardar = async () => {
    if (busy) return; const nombre = f.nombre.trim();
    if (!nombre) return aviso('Escribe el nombre del proveedor.');
    if ((P || []).some((p) => p.id !== f.id && p.nombre.trim().toLowerCase() === nombre.toLowerCase())) { aviso('Ya existe un proveedor con ese nombre.'); return dlg.alert('Ese proveedor ya existe', 'Ya hay un proveedor llamado «' + nombre + '». Búscalo en la lista y pulsa Elegir para modificarlo.'); }
    setBusy(true);
    try {
      const r = await mutate('guardar_proveedor', { p_id: f.id || uuid(), p_nombre: nombre, p_contacto: f.contacto, p_celular: f.celular, p_correo: f.correo, p_nit: f.nit, p_direccion: f.direccion, p_notas: f.notas, p_activo: f.activo, ...(f.id && f.version ? { p_version: f.version } : {}) }, 'Proveedor ' + nombre);
      aviso(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : (ed ? 'Cambios guardados: ' : 'Proveedor guardado: ') + nombre, false);
      setF({ ...F0 }); if (!r.queued) await cargar();
    } catch (e: any) { aviso(e.message); dlg.alert('No se pudo guardar', e.message); } finally { setBusy(false); }
  };
  const elegir = (p: Prov) => { setF({ id: p.id, nombre: p.nombre, contacto: p.contacto, celular: p.celular, correo: p.correo, nit: p.nit, direccion: p.direccion, notas: p.notas, activo: p.activo, version: p.version }); setMsg(''); window.scrollTo(0, 0); };

  const lista = (P || []).filter((p) => { const t = q.trim().toLowerCase(); return !t || [p.nombre, p.contacto, p.celular, p.nit].some((x) => (x || '').toLowerCase().includes(t)); });
  const ps = (P || []).find((p) => p.id === sel); const Ls = L.filter((x) => x.proveedor_id === sel);
  const nC = new Set(Ls.map((x) => x.compra_id)).size;

  return (
    <Pgrid>
      <div>
        <Card title={ed ? 'Modificar proveedor' : 'Nuevo proveedor'}>
          <div className="frm">
            <label>Nombre del proveedor<input value={f.nombre} maxLength={80} onChange={(e) => set('nombre', e.target.value)} /></label>
            <label>Persona de contacto<input value={f.contacto} maxLength={80} onChange={(e) => set('contacto', e.target.value)} /></label>
            <label>Nro. de Cel<input inputMode="tel" value={f.celular} maxLength={40} onChange={(e) => set('celular', e.target.value)} /></label>
            <label>Correo (opcional)<input type="email" value={f.correo} maxLength={120} onChange={(e) => set('correo', e.target.value)} /></label>
            <label>NIT (opcional)<input value={f.nit} maxLength={30} onChange={(e) => set('nit', e.target.value)} /></label>
            <label>Dirección<input value={f.direccion} maxLength={160} onChange={(e) => set('direccion', e.target.value)} /></label>
            <label>Notas (condiciones de pago, días de entrega…)<input value={f.notas} maxLength={300} onChange={(e) => set('notas', e.target.value)} /></label>
            <label>Estado<select value={f.activo ? '1' : '0'} onChange={(e) => set('activo', e.target.value === '1')}><option value="1">Activo</option><option value="0">Inactivo (ya no se le compra)</option></select></label>
          </div>
          <div className="act"><button className="btn" disabled={busy} onClick={guardar}>Guardar</button>{ed && <button className="btn alt" onClick={() => { setF({ ...F0 }); setMsg(''); }}>Cancelar</button>}</div>
          <Msg text={msg} error={bad} />
        </Card>
        <div className="prow" style={{ marginTop: 14 }}>
          <button className="btn alt" disabled={!P?.length} onClick={() => printHtml(directorioProveedoresHtml(P || [], res, sucursal?.nombre || ''))}>🖨️ Directorio de proveedores</button>
        </div>
      </div>
      <div>
        {err && <div className="card empty">Este módulo necesita internet para mostrar los proveedores y sus compras. {esc(err)} <button className="btn alt" onClick={cargar}>Reintentar</button></div>}
        {P === null ? <div className="card empty">Cargando…</div> : (
          <>
            <div className="frm" style={{ marginBottom: 8 }}><label>Buscar proveedor<input value={q} placeholder="Nombre, contacto, celular o NIT" onChange={(e) => setQ(e.target.value)} /></label></div>
            <Tbl list={lista} empty="Todavía no hay proveedores. Registra el primero a la izquierda, o se irán creando solos al escribir su nombre en Compras." cols={[
              { h: 'Proveedor', r: (p) => <><b>{p.nombre}</b>{!p.activo && <span className="low"> (inactivo)</span>}</> },
              { h: 'Contacto', r: (p) => [p.contacto, p.celular].filter(Boolean).join(' · ') || '—' },
              { h: 'Compras aquí', r: (p) => res.get(p.id)?.n || 0, n: true },
              { h: 'Total comprado', r: (p) => m(res.get(p.id)?.t || 0), n: true },
              { h: 'Última compra', r: (p) => (res.get(p.id)?.u ? fmtD(fechaDe(res.get(p.id)!.u)) : '—') },
              { h: '', r: (p) => <><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(p)}>Elegir</button> <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => setSel(p.id)}>Historial</button></> },
            ]} />
            {ps && (
              <Card title={'Historial de compras – ' + ps.nombre} style={{ marginTop: 14 }}>
                <div className="sum" style={{ fontSize: 15 }}>
                  {[ps.contacto && 'Contacto: ' + ps.contacto, ps.celular && 'Cel.: ' + ps.celular, ps.correo, ps.nit && 'NIT: ' + ps.nit, ps.direccion].filter(Boolean).join(' · ') || 'Sin datos de contacto.'}
                  {ps.notas && <><br />Notas: {ps.notas}</>}
                  <br /><span style={{ fontWeight: 700, fontSize: 15 }}>{nC} compras</span> en {sucursal?.nombre} · Total comprado: <span style={{ fontWeight: 700, fontSize: 15 }}>{m(sumBy(Ls, (x) => x.monto))}</span>
                </div>
                <Tbl list={Ls} empty="Todavía no hay compras a este proveedor en esta sucursal." cols={[
                  { h: 'Fecha', r: (x) => fmtD(fechaDe(x.fecha)) }, { h: 'Producto', r: (x) => x.codigo + ' · ' + x.producto },
                  { h: 'Cant.', r: (x) => x.cantidad, n: true }, { h: 'Monto', r: (x) => m(x.monto), n: true }, { h: 'Costo unit.', r: (x) => m(x.monto / x.cantidad), n: true },
                ]} />
                <div className="act"><button className="btn alt" onClick={() => printHtml(historialProveedorHtml(ps, Ls, sucursal?.nombre || ''))}>🖨️ Imprimir historial</button><button className="btn alt" onClick={() => setSel('')}>Cerrar</button></div>
              </Card>
            )}
          </>
        )}
      </div>
    </Pgrid>
  );
}
