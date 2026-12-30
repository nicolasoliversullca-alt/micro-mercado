import { useEffect, useRef, useState } from 'react';
import { useAuth, useCatalog, useDlg } from '../lib/store';
import { mutate } from '../lib/api';
import { esc, fechaDe, fmtD, hoy, m, nowTime, num, sumBy, uuid, nombreP } from '../lib/format';
import { printHtml, stamp, titulo } from '../lib/print';
import { masComprados, proveedoresUsados, ultimaCompra, type UltCompra } from '../lib/reports';
import { Card, Html, Msg, Pgrid } from '../components/ui';

type It = { id: string; codigo: string; nombre: string; q: number; t: number; pv?: string };
type Prev = UltCompra | null | 'err';
const cent = (n: number) => Math.round(n * 100);
/** Compara el precio unitario de esta compra con el de la última compra del producto. */
function comparar(i: It, p: Prev | undefined) {
  if (p === undefined || p === 'err' || p === null) return { k: 'sin' as const, d: 0, pct: 0 };
  const a = cent(i.t / i.q), b = cent(p.unitario); const d = (a - b) / 100;
  return { k: a > b ? ('sube' as const) : a < b ? ('baja' as const) : ('igual' as const), d, pct: b ? ((a - b) / b) * 100 : 0 };
}
export function Compras() {
  const { fpTodos: fp, reload } = useCatalog(); const { me, sucursal } = useAuth(); const dlg = useDlg();
  const key = 'compra_borrador_' + me?.id + '_' + sucursal?.id;
  const [L, setL] = useState<It[]>(() => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(L)); }, [L, key]);
  useEffect(() => { try { setL(JSON.parse(localStorage.getItem(key) || '[]')); } catch { setL([]); } }, [key]);
  const [c, setC] = useState(''); const [q, setQ] = useState(''); const [t, setT] = useState(''); const [ed, setEd] = useState(-1); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false);
  const cref = useRef<HTMLInputElement>(null); const x = fp(c); const cant = Math.round(num(q)); const monto = num(t);
  const [ult, setUlt] = useState<{ fecha: string; unitario: number; cantidad: number } | null | 'err' | 'cargando'>(null); const [recarga, setRecarga] = useState(0);
  useEffect(() => { if (!x) { setUlt(null); return; } let vivo = true; setUlt('cargando'); ultimaCompra(x.id).then((r) => vivo && setUlt(r), () => vivo && setUlt('err')); return () => { vivo = false; }; }, [x?.id, sucursal?.id, recarga]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pv, setPv] = useState(''); const [provs, setProvs] = useState<string[]>([]); const [prev, setPrev] = useState<Record<string, Prev>>({}); const [info, setInfo] = useState<It | null>(null);
  useEffect(() => { proveedoresUsados().then(setProvs, () => {}); }, [sucursal?.id, recarga]);
  useEffect(() => { setPrev({}); }, [sucursal?.id, recarga]);
  useEffect(() => { L.forEach((i) => { if (prev[i.id] === undefined) { setPrev((p) => (p[i.id] === undefined ? { ...p, [i.id]: 'err' } : p)); ultimaCompra(i.id).then((r) => setPrev((p) => ({ ...p, [i.id]: r })), () => {}); } }); }, [L, prev, sucursal?.id, recarga]); // eslint-disable-line react-hooks/exhaustive-deps
  const aviso = (s: string, e = true) => { setMsg(s); setBad(e); };
  const reset = (s: string) => { setC(''); setQ(''); setT(''); setPv(''); setEd(-1); aviso(s, false); setTimeout(() => cref.current?.focus(), 30); };
  const valida = (): It | null => { if (!x) { aviso('Escribe un código de producto válido.'); return null; } if (cant < 1) { aviso('Escribe la cantidad en unidades.'); return null; } if (!monto) { aviso('Escribe el monto de compra.'); return null; } return { id: x.id, codigo: x.codigo, nombre: nombreP(x), q: cant, t: monto, pv: pv.trim() }; };
  const agregar = () => { if (ed >= 0) return modificar(); const o = valida(); if (!o) return; const ex = L.find((i) => i.id === o.id); setL(ex ? L.map((i) => (i.id === o.id ? { ...i, q: i.q + o.q, t: i.t + o.t, pv: o.pv || i.pv } : i)) : [...L, o]); reset('Agregado a la lista: ' + o.nombre); };
  const modificar = () => { if (ed < 0) return; const o = valida(); if (!o) return; if (L.some((i, k) => k !== ed && i.id === o.id)) return aviso('Ese producto ya está en la lista.'); setL(L.map((i, k) => (k === ed ? o : i))); reset('Ítem modificado: ' + o.nombre); };
  const eliminar = () => { if (ed < 0) return; const n = L[ed].nombre; setL(L.filter((_, k) => k !== ed)); reset('Eliminado de la lista: ' + n); };
  const elegir = (k: number) => { const i = L[k]; setEd(k); setC(i.codigo); setQ(String(i.q)); setT(String(i.t)); setPv(i.pv || ''); setMsg(''); };
  const guardar = async () => {
    if (!L.length || busy) return; setBusy(true);
    try {
      const r = await mutate('guardar_compra', { p_id_app: uuid(), p_items: L.map((i) => ({ producto_id: i.id, cantidad: i.q, monto: i.t, proveedor: i.pv || '' })) }, 'Compra ' + m(sumBy(L, (i) => i.t)));
      const n = L.length, tot = sumBy(L, (i) => i.t); setRecarga((k) => k + 1); setL([]); reset(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : 'Compra guardada: ' + n + ' productos por ' + m(tot) + '. Stock, costo promedio y valor del inventario actualizados.'); if (!r.queued) await reload();
    } catch (e: any) { aviso(e.message); dlg.alert('No se pudo guardar la compra', e.message); } finally { setBusy(false); }
  };
  const imprimir = () => {
    if (!L.length) return dlg.alert('Lista vacía', 'Agrega productos a la lista para imprimirla.');
    const u = sumBy(L, (i) => i.q), tt = sumBy(L, (i) => i.t);
    const body = '<div class="wrap"><table><tr><th class="n">#</th><th>Hora</th><th>Código</th><th>Producto</th><th>Proveedor</th><th class="n">Cantidad</th><th class="n">Monto de compra</th><th class="n">Costo unit.</th></tr>' +
      L.map((i, k) => '<tr><td class="n">' + (k + 1) + '</td><td>' + nowTime() + '</td><td>' + esc(i.codigo) + '</td><td>' + esc(i.nombre) + '</td><td>' + esc(i.pv || '—') + '</td><td class="n">' + i.q + '</td><td class="n">' + m(i.t) + '</td><td class="n">' + m(i.t / i.q) + '</td></tr>').join('') +
      '<tfoot><tr><td colspan="5">Total de la compra</td><td class="n">' + u + '</td><td class="n bigtot">' + m(tt) + '</td><td></td></tr></tfoot></table></div>';
    printHtml(titulo('Lista de compras', '<span data-f="' + hoy() + '"></span>') + stamp() + '<p class="role">Comprador: ' + esc(me?.nombre) + '</p>' + body + '<div class="firmas"><div><hr>Comprador<br><b>' + esc(me?.nombre) + '</b></div><div><hr>Supervisor<br>Nombre y firma</div></div>');
  };
  const top = async () => { try { const h = await masComprados(); if (h) printHtml(h); else dlg.alert('Sin datos', 'Aún no hay compras guardadas.'); } catch (e: any) { dlg.alert('Necesita internet', e.message); } };
  const u = sumBy(L, (i) => i.q), tt = sumBy(L, (i) => i.t);
  return (
    <Pgrid>
      <div>
        <Card title={ed >= 0 ? 'Modificar ítem de la lista' : 'Nueva compra'}>
          <div className="frm"><label>Código del producto<input ref={cref} autoComplete="off" value={c} readOnly={ed >= 0} className={ed >= 0 ? 'ro' : ''} onChange={(e) => setC(e.target.value)} /></label></div>
          <div className="photo" style={{ height: 160, background: x?.imagen_url ? 'var(--bg)' : '#e8e8e8', color: '#1f2a24' }}>
            {!c.trim() ? <><i>📷</i><span>Escribe el código del producto</span></> : !x ? <><i>❓</i><span style={{ color: 'var(--bad)' }}>No existe ese código</span></> :
              <>{x.imagen_url ? <img src={x.imagen_url} alt="" style={{ height: 80, maxWidth: '100%', objectFit: 'contain', borderRadius: 8 }} /> : <i>📦</i>}<span>{nombreP(x)}</span><small>Stock {x.stock} · Costo prom. {m(x.costo_promedio)} · Precio {m(x.precio_venta)}</small>
                <small id="ultcompra" style={{ fontWeight: 700 }}>{ult === 'cargando' ? 'Últ. compra: buscando…' : ult === 'err' ? 'Últ. compra: sin conexión' : ult ? 'Últ. compra: ' + fmtD(fechaDe(ult.fecha)) + ' · ' + m(ult.unitario) + ' c/u (' + ult.cantidad + ' u.)' : 'Últ. compra: sin compras aquí'}</small></>}
          </div>
          <div className="frm"><label>Proveedor<input list="provs" autoComplete="off" maxLength={80} value={pv} onChange={(e) => setPv(e.target.value)} placeholder="Nombre del proveedor" /></label><datalist id="provs">{provs.map((p) => <option key={p} value={p} />)}</datalist></div>
          <div className="frm"><label>Cantidad (unidades)<input inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} /></label><label>Monto de compra (Bs)<input inputMode="decimal" value={t} onChange={(e) => setT(e.target.value)} /></label></div>
          <div className="sum" style={{ fontSize: 14, fontWeight: 500 }}>{cant > 0 && monto > 0 ? <Html html={'Costo por unidad: <b>' + m(monto / cant) + '</b>'} /> : ''}</div>
          <div className="act"><button className="btn" onClick={agregar}>Agregar a la lista</button><button className="btn alt b2" disabled={ed < 0} onClick={modificar}>Modificar</button><button className="btn alt b3" disabled={ed < 0} onClick={eliminar}>Eliminar</button>{ed >= 0 && <button className="btn alt" onClick={() => reset('')}>Cancelar</button>}</div>
          <Msg text={msg} error={bad} />
        </Card>
      </div>
      <div>
        <div className="prow"><button className="btn" disabled={!L.length || busy} onClick={guardar}>Guardar compra</button><button className="btn alt" onClick={imprimir}>🖨️ Imprimir lista de compras</button><button className="btn alt" onClick={top}>🖨️ Más comprados</button></div>
        {L.length ? (
          <div className="wrap"><table>
            <thead><tr><th className="n">#</th><th>Código</th><th>Producto</th><th>Proveedor</th><th className="n">Cant.</th><th className="n">Monto</th><th className="n">Costo unit.</th><th title="Costo unitario comparado con la última compra">Vs. últ.</th><th /></tr></thead>
            <tbody>{L.map((i, k) => <tr key={i.id}><td className="n">{k + 1}</td><td>{i.codigo}</td><td>{i.nombre}</td><td>{i.pv || '—'}</td><td className="n">{i.q}</td><td className="n">{m(i.t)}</td><td className="n">{m(i.t / i.q)}</td><td style={{ textAlign: 'center' }}><Punto i={i} p={prev[i.id]} abrir={() => setInfo(i)} /></td><td><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(k)}>Elegir</button></td></tr>)}</tbody>
            <tfoot><tr><td colSpan={4}>Total de la compra</td><td className="n">{u}</td><td className="n bigtot">{m(tt)}</td><td colSpan={3} /></tr></tfoot>
          </table></div>
        ) : <div className="card empty">La lista de compras está vacía. Agrega productos desde la izquierda.</div>}
      </div>
      {info && <InfoPrecio i={info} p={prev[info.id]} cerrar={() => setInfo(null)} />}
    </Pgrid>
  );
}

const COL = { sube: '#e53935', baja: '#2e9d4f', igual: '#ffffff', sin: '#8a949c' };
function Punto({ i, p, abrir }: { i: It; p: Prev | undefined; abrir: () => void }) {
  const c = comparar(i, p); const t = c.k === 'sube' ? 'Más caro que la última compra' : c.k === 'baja' ? 'Más barato que la última compra' : c.k === 'igual' ? 'Mismo precio que la última compra' : 'Sin compra anterior para comparar';
  return <button className="pdot" aria-label={t + '. Ver detalle'} title={t} onClick={abrir} style={{ width: 22, height: 22, minHeight: 0, padding: 0, borderRadius: '50%', border: '2px solid ' + (c.k === 'igual' ? '#9aa5ad' : 'rgba(0,0,0,.35)'), background: COL[c.k], cursor: 'pointer' }} />;
}
function InfoPrecio({ i, p, cerrar }: { i: It; p: Prev | undefined; cerrar: () => void }) {
  const c = comparar(i, p), u = i.t / i.q, ult = p && p !== 'err' ? p : null; const sg = c.d > 0 ? '+' : c.d < 0 ? '−' : '';
  return (
    <div className="dlg" role="dialog" aria-modal="true" onClick={cerrar}><div className="dlg-box" style={{ width: 'min(430px,100%)', textAlign: 'left' }} onClick={(e) => e.stopPropagation()}>
      <h3 style={{ textAlign: 'center' }}>{i.nombre}</h3>
      <div className="sum" style={{ fontSize: 15, lineHeight: 1.8 }}>
        Esta compra: <b>{m(u)} c/u</b>{i.pv ? ' · ' + i.pv : ''}<br />
        {ult ? <>Últ. compra ({fmtD(fechaDe(ult.fecha))}): <b>{m(ult.unitario)} c/u</b>{ult.proveedor ? ' · ' + ult.proveedor : ''}<br />
          <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: '50%', background: COL[c.k], border: '2px solid rgba(0,0,0,.35)', verticalAlign: 'middle', marginRight: 6 }} />
          {c.k === 'igual' ? <b>Mismo precio unitario</b> : <b>Diferencia: {sg}{m(Math.abs(c.d))} c/u ({sg}{Math.abs(c.pct).toFixed(1)}%) — {c.k === 'sube' ? 'más caro' : 'más barato'}</b>}</> : p === 'err' ? 'No se pudo consultar la última compra (sin conexión).' : 'Es la primera compra de este producto en esta sucursal: no hay con qué comparar.'}
      </div>
      <div className="act" style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}><button className="btn" onClick={cerrar}>Cerrar</button></div>
    </div></div>
  );
}
