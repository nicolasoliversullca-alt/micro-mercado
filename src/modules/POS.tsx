import { useEffect, useRef, useState } from 'react';
import { useAuth, useCatalog, useDlg, useOnline, Prod } from '../lib/store';
import { mutate, rpc, sc } from '../lib/api';
import { supabase } from '../lib/supabase';
import { esc, fmtD, hoy, horaDe, m, nowTime, num, uuid } from '../lib/format';
import { printHtml, ticketHtml } from '../lib/print';
import { Card, Html, Msg, Pgrid, Tabs, Tbl, Thumb } from '../components/ui';
import { CameraScanner } from '../components/Scanner';
import { arqueo } from '../lib/reports';

type Item = { id: string; codigo: string; nombre: string; precio: number; q: number };

export function PuntoDeVenta() {
  const { hasSub } = useAuth(); const a = hasSub('Punto de venta', 'Ventas'); const b = hasSub('Punto de venta', 'Garantía');
  const [tab, setTab] = useState(a ? 'v' : 'g');
  const t = tab === 'v' && !a ? 'g' : tab === 'g' && !b ? 'v' : tab;
  return (
    <>
      <Tabs value={t} onChange={setTab} items={[...(a ? [{ k: 'v', t: 'Ventas' }] : []), ...(b ? [{ k: 'g', t: 'Garantía' }] : [])]} />
      {t === 'v' ? <Ventas /> : <Garantia />}
    </>
  );
}

function provisional() { const n = (parseInt(localStorage.getItem('prov') || '0', 10) || 0) + 1; localStorage.setItem('prov', String(n)); return 'L-' + String(n).padStart(4, '0'); }

function Ventas() {
  const { productos, clientes, fp, reload, ajusteLocal } = useCatalog(); const { me } = useAuth(); const dlg = useDlg(); const online = useOnline();
  const [q, setQ] = useState(''); const [cart, setCart] = useState<Item[]>([]); const [sel, setSel] = useState<Prod | null>(null);
  const [pe, setPe] = useState(''); const [pq, setPq] = useState(''); const [pc, setPc] = useState('');
  const [cliTxt, setCliTxt] = useState(''); const [cliOpen, setCliOpen] = useState(false);
  const [last, setLast] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [cam, setCam] = useState(false);
  const [proximo, setProximo] = useState('');
  const qref = useRef<HTMLInputElement>(null); const pcli = useRef<HTMLInputElement>(null);
  const cartRef = useRef<Item[]>([]); cartRef.current = cart;

  useEffect(() => { if (online) rpc('proximo_recibo').then((n) => setProximo(String(n).padStart(6, '0'))).catch(() => setProximo('')); else setProximo('provisional'); }, [online, last]);
  useEffect(() => { if (window.innerWidth > 820) qref.current?.focus(); }, []);

  const T = cart.reduce((s, i) => s + i.precio * i.q, 0);
  const cliSel = clientes.find((c) => c.codigo === cliTxt.trim());
  const lista = productos.filter((p) => { const t = q.toLowerCase(); return !t || p.descripcion.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t) || (p.codigo_barras || '').includes(t); }).slice(0, 80);

  const add = (p: Prod): boolean => {
    const cur = cartRef.current; const ex = cur.find((i) => i.id === p.id); const nq = (ex?.q || 0) + 1;
    const next = ex ? cur.map((i) => (i.id === p.id ? { ...i, q: nq } : i)) : [...cur, { id: p.id, codigo: p.codigo, nombre: p.descripcion, precio: p.precio_venta, q: 1 }];
    cartRef.current = next; setCart(next); setSel(p); setLast(null); return true;
  };
  const cambiarQ = (id: string, d: number) => { const p = productos.find((x) => x.id === id); setCart((c) => c.flatMap((i) => { if (i.id !== id) return [i]; const nq = i.q + d; if (nq <= 0) return []; return [{ ...i, q: nq }]; })); };
  const buscarEnter = () => { const p = fp(q); if (p) { add(p); setQ(''); } };

  const e = num(pe), qr = num(pq), c = num(pc), paid = e + qr + c;
  const ch = paid > T + 0.005 ? paid - T : 0;
  const calc = (): { ok: boolean; html: string; chg?: string } => {
    if (!T) return { ok: false, html: '<span class="bad">Agrega productos a la venta.</span>' };
    if (paid < T - 0.005) return { ok: false, html: 'Recibido ' + m(paid) + ' · <span class="bad">Falta ' + m(T - paid) + '</span>' };
    if (ch > 0.005 && ch > e + 0.005) return { ok: false, html: '<span class="bad">Sobran ' + m(ch) + ': el cambio solo se puede dar del efectivo recibido.</span>' };
    if (c > 0) {
      if (!cliSel) return { ok: false, html: '<span class="bad">Escribe un código de cliente válido para el crédito.</span>' };
      if (c > cliSel.disponible + 0.005) return { ok: false, html: '<span class="bad">El crédito supera lo que puede sacar ' + esc(cliSel.nombre) + ' (' + m(cliSel.disponible) + ').</span>' };
    }
    return { ok: true, html: 'Recibido ' + m(paid) + (ch > 0.005 ? '' : ' · <span class="ok">Monto exacto</span>'), chg: ch > 0.005 ? m(ch) : undefined };
  };
  const r = calc();
  const fill = (k: 'e' | 'q' | 'c') => { const v = String(T); setPe(k === 'e' ? v : ''); setPq(k === 'q' ? v : ''); setPc(k === 'c' ? v : ''); if (k === 'c') { setCliOpen(true); setTimeout(() => pcli.current?.focus(), 30); } };

  const reset = () => { setCart([]); setPe(''); setPq(''); setPc(''); setCliTxt(''); setCliOpen(false); setSel(null); setErr(''); setTimeout(() => qref.current?.focus(), 30); };
  const cobrar = async () => {
    if (!r.ok || busy) return; setBusy(true); setErr('');
    try {
      const items = cart.map((i) => ({ producto_id: i.id, cantidad: i.q }));
      const res = await mutate('registrar_venta', { p_id_app: uuid(), p_items: items, p_efectivo: e, p_qr: qr, p_credito: c, p_cliente_id: c > 0 ? cliSel!.id : null, p_fecha: new Date().toISOString() }, 'Venta ' + m(T));
      const lab = [e > 0 ? 'Efectivo' : '', qr > 0 ? 'QR' : '', c > 0 ? 'Crédito' : ''].filter(Boolean).join(' + ');
      let numero: string;
      if (res.queued) { numero = provisional(); ajusteLocal(cart.map((i) => ({ id: i.id, q: i.q })), c > 0 ? { id: cliSel!.id, monto: c } : null); }
      else { numero = String(res.data.numero).padStart(6, '0'); reload(); }
      setLast({ r: numero, t: T, lab, ch, e, q: qr, c, cli: cliSel?.nombre || '', u: me!.nombre, f: hoy(), h: nowTime(), queued: res.queued, it: cart.map((i) => ({ n: i.nombre, q: i.q, p: i.precio })) });
      reset();
    } catch (er: any) { setErr(er.message); } finally { setBusy(false); }
  };
  const printRecibo = () => {
    if (cart.length) { printHtml(ticketHtml({ r: proximo || '------', t: T, ch: 0, e: 0, q: 0, c: 0, u: me!.nombre, f: hoy(), h: nowTime(), pre: true, it: cart.map((i) => ({ n: i.nombre, q: i.q, p: i.precio })) })); return; }
    if (last) printHtml(ticketHtml(last));
  };
  const printArqueo = async () => { try { const h = await arqueo(hoy(), me!.id, true); if (h) printHtml(h); } catch (er: any) { dlg.alert('Sin conexión', 'El arqueo necesita internet: ' + er.message); } };

  const filtroCli = clientes.filter((x) => { const t = cliTxt.trim().toLowerCase(); return !t || x.codigo.toLowerCase().includes(t) || x.nombre.toLowerCase().includes(t); });
  const foto = sel;
  return (
    <>
      <div className="pos">
        <div className="card">
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <input ref={qref} id="q" placeholder="Buscar o escanear código de barras" aria-label="Buscar producto" style={{ flex: 1 }} value={q} onChange={(x) => setQ(x.target.value)} onKeyDown={(x) => { if (x.key === 'Enter') buscarEnter(); }} />
            <button className="btn" style={{ whiteSpace: 'nowrap' }} onClick={() => setCam(true)}>📷 Escanear</button>
          </div>
          <div className="photo" style={{ background: foto?.imagen_url ? 'var(--bg)' : '#e8e8e8', color: foto?.imagen_url ? 'var(--ink)' : '#1f2a24' }}>
            {foto?.imagen_url ? <img src={foto.imagen_url} alt="" style={{ height: 90, maxWidth: '100%', objectFit: 'contain', borderRadius: 8 }} /> : <i>{foto ? '📦' : '📷'}</i>}
            <span>{foto ? foto.descripcion : 'Foto del producto'}</span><small>{foto ? m(foto.precio_venta) + ' · Stock ' + foto.stock : 'Agrega un producto para verlo aquí'}</small>
          </div>
          <div id="plist">
            {lista.length ? lista.map((p) => (
              <div className="item" key={p.id}>
                <div style={{ display: 'flex', alignItems: 'center' }}><Thumb url={p.imagen_url} /><div>{p.descripcion}<small>Código {p.codigo} · {m(p.precio_venta)}{p.stock <= 0 ? ' · Sin stock' : ''}</small></div></div>
                <button className="btn" onClick={() => add(p)}>Agregar</button>
              </div>
            )) : <div className="role">No hay productos con ese texto o código.</div>}
          </div>
        </div>
        <div>
          {last && !cart.length && (
            <div className="card okcard">
              <div className="okt">✅ Venta registrada{last.queued ? ' (sin internet)' : ''}</div><div className="okn">Recibo N° {last.r}</div>
              <div className="oks">{m(last.t)} · {last.lab}{last.ch > 0.005 && <> · <b>Cambio {m(last.ch)}</b></>}{last.cli && <><br />Cliente: {last.cli}</>}{last.queued && <><br />Se enviará al servidor cuando vuelva el internet.</>}</div>
              <button className="btn" onClick={printRecibo}>🖨️ Imprimir recibo</button>
            </div>
          )}
          <div className="card">
            <div className="vhead"><b style={{ fontSize: 16 }}>Venta actual</b><span className="rcpt">Recibo N° {proximo || '…'}</span></div>
            <div id="cart">{cart.length ? cart.map((i) => (
              <div className="item" key={i.id}><div>{i.nombre}<small>{m(i.precio)} × {i.q}{(() => { const p = productos.find((x) => x.id === i.id); return p && i.q > p.stock ? <span className="low"> · Sin stock suficiente en el sistema (hay {p.stock}): quedará en negativo</span> : null; })()}</small></div>
                <div><button className="btn ghost" onClick={() => cambiarQ(i.id, -1)}>−</button> <button className="btn ghost" onClick={() => cambiarQ(i.id, 1)}>+</button></div></div>
            )) : <div className="empty">Escanea un código o agrega un producto para empezar la venta.</div>}</div>
            <div className="total"><span>Total a cobrar</span><span>{m(T)}</span></div>
            <b style={{ fontSize: 16, display: 'block', margin: '12px 0 8px' }}>Forma de pago</b>
            <div className="seg"><button onClick={() => fill('e')}>Todo efectivo</button><button onClick={() => fill('q')}>Todo QR</button><button onClick={() => fill('c')}>Todo crédito</button></div>
            <div className="payrow">
              <label>Efectivo recibido<input inputMode="decimal" value={pe} placeholder="0.00" onChange={(x) => setPe(x.target.value)} /></label>
              <label>QR<input inputMode="decimal" value={pq} placeholder="0.00" onChange={(x) => setPq(x.target.value)} /></label>
              <label>Crédito<input inputMode="decimal" value={pc} placeholder="0.00" onChange={(x) => setPc(x.target.value)} /></label>
            </div>
            {c > 0 && (
              <div id="cliwrap">
                <input ref={pcli} autoComplete="off" value={cliTxt} placeholder="Código o nombre del cliente (obligatorio para crédito)" onFocus={() => setCliOpen(true)} onClick={() => setCliOpen(true)}
                  onChange={(x) => { setCliTxt(x.target.value); setCliOpen(true); }}
                  onKeyDown={(x) => { if (x.key === 'Enter') { x.preventDefault(); if (!cliSel && filtroCli.length) setCliTxt(filtroCli[0].codigo); setCliOpen(false); } if (x.key === 'Escape') setCliOpen(false); }} />
                {cliOpen && <div className="clilist">{filtroCli.length ? filtroCli.map((x) => (
                  <button type="button" className="clitem" key={x.id} onClick={() => { setCliTxt(x.codigo); setCliOpen(false); }}><span><b>{x.codigo}</b> · {x.nombre}</span><small>Puede sacar {m(x.disponible)}</small></button>
                )) : <div className="role" style={{ padding: '10px 12px' }}>Sin coincidencias.</div>}</div>}
                <div className="sum" style={{ fontSize: 15, fontWeight: 600 }}>{!cliTxt.trim() ? 'Escribe el código del cliente para verificar su nombre.' : cliSel ? <>✅ <b style={{ fontSize: 19 }}>{cliSel.nombre}</b><br />Deuda {m(cliSel.deuda)} · Puede sacar {m(cliSel.disponible)}</> : <span className="bad">No existe ese código de cliente.</span>}</div>
              </div>
            )}
            <div className="sum"><Html html={r.html} />{r.chg && <span className="chg">Cambio a entregar: {r.chg}</span>}</div>
            <button className="btn" id="cobrar" disabled={!r.ok || busy} onClick={cobrar}>{busy ? 'Guardando…' : 'Cobrar'}</button>
            <button className="btn alt" id="tkp2" style={{ width: '100%', marginTop: 8 }} disabled={!cart.length && !last} onClick={printRecibo}>🖨️ Imprimir recibo</button>
            <Msg text={err} error />
            <button className="btn alt" id="pr" style={{ marginTop: 8, width: '100%' }} onClick={printArqueo}>🖨️ Imprimir arqueo del día</button>
          </div>
        </div>
      </div>
      {cam && <CameraScanner continuous onClose={() => setCam(false)} onCode={(code) => { const p = fp(code); if (!p) return 'Código ' + code + ' no registrado'; return add(p) ? '✅ Agregado: ' + p.descripcion : ''; }} />}
    </>
  );
}

/* ---------------------------- Garantía ---------------------------- */
function Garantia() {
  const dlg = useDlg();
  const [L, setL] = useState<any[]>([]); const [id, setId] = useState(''); const [nom, setNom] = useState(''); const [cel, setCel] = useState(''); const [det, setDet] = useState(''); const [est, setEst] = useState('En custodia');
  const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const nref = useRef<HTMLInputElement>(null);
  const cargar = async () => { const d = new Date(); d.setHours(0, 0, 0, 0); const { data } = await sc(supabase.from('garantias').select('*')).gte('fecha_hora', d.toISOString()).order('fecha_hora'); setL(data || []); };
  useEffect(() => { cargar(); }, []);
  const limpiar = () => { setId(''); setNom(''); setCel(''); setDet(''); setEst('En custodia'); setTimeout(() => nref.current?.focus(), 30); };
  const guardar = async () => {
    setBad(true);
    if (!nom.trim()) return setMsg('Escribe el nombre.');
    if (cel.replace(/\D/g, '').length < 7) return setMsg('Escribe un número de celular válido.');
    if (!det.trim()) return setMsg('Escribe el detalle.');
    try {
      const r = await mutate('guardar_garantia', { p_id: id || uuid(), p_nombre: nom, p_celular: cel, p_detalle: det, p_estado: est }, 'Garantía de ' + nom);
      setMsg(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : id ? 'Cambios guardados.' : 'Garantía registrada.'); setBad(false); limpiar(); if (!r.queued) cargar();
    } catch (e: any) { setMsg(e.message); dlg.alert('No se pudo guardar', e.message); }
  };
  const elegir = (g: any) => { setId(g.id); setNom(g.nombre); setCel(g.celular); setDet(g.detalle); setEst(g.estado); setMsg(''); window.scrollTo(0, 0); };
  const e = !!id; const nc = L.filter((x) => x.estado !== 'Entregado').length;
  return (
    <Pgrid>
      <Card title={e ? 'Modificar garantía' : 'Nueva garantía'}>
        <div className="frm">
          <label>Nombre<input ref={nref} value={nom} onChange={(x) => setNom(x.target.value)} /></label>
          <label>Celular<input inputMode="tel" value={cel} onChange={(x) => setCel(x.target.value)} /></label>
          <label>Detalle<textarea rows={3} value={det} onChange={(x) => setDet(x.target.value)} /></label>
          <label>Estado<select value={est} onChange={(x) => setEst(x.target.value)}><option>En custodia</option><option>Entregado</option></select></label>
          <label>Fecha y hora<input readOnly className="ro" value={fmtD(hoy()) + ' ' + nowTime()} /></label>
        </div>
        <div className="act"><button className="btn" onClick={guardar}>Guardar</button><button className="btn alt b2" disabled={!e} onClick={guardar}>Modificar</button><button className="btn alt b3" onClick={() => { limpiar(); setMsg(''); }}>Cancelar</button></div>
        <Msg text={msg} error={bad} />
      </Card>
      <Card>
        <b style={{ fontSize: 16 }}>Garantías del día – {fmtD(hoy())}</b>
        <div className="role" style={{ margin: '4px 0 10px' }}>{L.length} registradas · {nc} en custodia · {L.length - nc} entregadas</div>
        <Tbl list={L} empty="Todavía no hay garantías registradas hoy." cols={[
          { h: 'N°', r: (x) => 'G-' + String(x.numero).padStart(3, '0') }, { h: 'Hora', r: (x) => horaDe(x.fecha_hora) }, { h: 'Nombre', r: (x) => x.nombre }, { h: 'Celular', r: (x) => x.celular },
          { h: 'Detalle', r: (x) => <div style={{ minWidth: 200 }}>{x.detalle}</div> },
          { h: 'Estado', r: (x) => (x.estado === 'Entregado' ? <span className="badge ent">Entregado{x.entregado_en ? ' · ' + horaDe(x.entregado_en) : ''}</span> : <span className="badge cus">En custodia</span>) },
          { h: '', r: (x) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(x)}>Elegir</button> },
        ]} />
      </Card>
    </Pgrid>
  );
}
