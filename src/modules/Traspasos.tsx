import { useEffect, useRef, useState } from 'react';
import { useAuth, useCatalog, useDlg } from '../lib/store';
import { mutate } from '../lib/api';
import { supabase } from '../lib/supabase';
import { esc, fechaDe, fmtD, hoy, horaDe, m, num, sumBy, uuid, nombreP } from '../lib/format';
import { printHtml, stamp, titulo } from '../lib/print';
import { Card, Msg, Pgrid, Tabs, Tbl } from '../components/ui';

type It = { id: string; codigo: string; nombre: string; q: number };

/** Hoja imprimible de un traspaso (para entregar junto con la mercadería). */
export function hojaTraspaso(o: { numero?: number | string; origen: string; destino: string; fecha: string; nota?: string; usuario: string; items: { codigo: string; descripcion: string; cantidad: number; costo: number }[] }): string {
  const u = sumBy(o.items, (i) => i.cantidad); const val = sumBy(o.items, (i) => i.cantidad * i.costo);
  const body = '<div class="wrap"><table><tr><th class="n">#</th><th>Código</th><th>Producto</th><th class="n">Cantidad</th><th class="n">Costo últ. compra</th><th class="n">Valor</th></tr>' +
    o.items.map((i, k) => '<tr><td class="n">' + (k + 1) + '</td><td>' + esc(i.codigo) + '</td><td>' + esc(i.descripcion) + '</td><td class="n">' + i.cantidad + '</td><td class="n">' + m(i.costo) + '</td><td class="n">' + m(i.cantidad * i.costo) + '</td></tr>').join('') +
    '<tfoot><tr><td colspan="3">Total de unidades y valor al costo</td><td class="n bigtot">' + u + '</td><td></td><td class="n bigtot">' + m(val) + '</td></tr></tfoot></table></div>';
  return titulo('Traspaso de mercadería' + (o.numero ? ' N° ' + String(o.numero).padStart(6, '0') : ''), '<span data-f="' + o.fecha + '"></span>') + stamp() +
    '<p class="role">De: <b>' + esc(o.origen) + '</b> → A: <b>' + esc(o.destino) + '</b> · Registrado por: ' + esc(o.usuario) + (o.nota ? ' · Nota: ' + esc(o.nota) : '') + '</p>' + body +
    '<div class="firmas"><div><hr>Entrega (' + esc(o.origen) + ')<br>Nombre y firma</div><div><hr>Recibe (' + esc(o.destino) + ')<br>Nombre y firma</div></div>';
}

export function Traspasos() {
  const [tab, setTab] = useState('n');
  return (<><Tabs value={tab} onChange={setTab} items={[{ k: 'n', t: 'Nuevo traspaso' }, { k: 'h', t: 'Traspasos realizados' }]} />{tab === 'n' ? <Nuevo /> : <Historial />}</>);
}

function Nuevo() {
  const { fp, reload } = useCatalog(); const { me, sucursal, sucursales } = useAuth(); const dlg = useDlg();
  const destinos = sucursales.filter((s) => s.activa && s.id !== sucursal?.id);
  const key = 'traspaso_borrador_' + me?.id + '_' + sucursal?.id;
  const [L, setL] = useState<It[]>(() => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(L)); }, [L, key]);
  useEffect(() => { try { setL(JSON.parse(localStorage.getItem(key) || '[]')); } catch { setL([]); } }, [key]);
  const [dest, setDest] = useState(''); const [nota, setNota] = useState('');
  const [c, setC] = useState(''); const [q, setQ] = useState(''); const [ed, setEd] = useState(-1); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false);
  const cref = useRef<HTMLInputElement>(null); const x = fp(c); const cant = Math.round(num(q));
  const d = destinos.find((s) => s.id === dest);
  const costoDe = (cod: string) => { const p = fp(cod); return p ? (p.ultimo_costo && p.ultimo_costo > 0 ? p.ultimo_costo : p.costo_promedio) : 0; };
  const aviso = (s: string, e = true) => { setMsg(s); setBad(e); };
  const reset = (s: string) => { setC(''); setQ(''); setEd(-1); aviso(s, false); setTimeout(() => cref.current?.focus(), 30); };
  const enLista = (id: string, salvo = -1) => L.reduce((a, i, k) => (i.id === id && k !== salvo ? a + i.q : a), 0);
  const valida = (): It | null => {
    if (!x) { aviso('Escribe un código de producto válido.'); return null; }
    if (cant < 1) { aviso('Escribe la cantidad en unidades.'); return null; }
    if (cant + enLista(x.id, ed) > x.stock) { aviso('No alcanza el stock de esta sucursal: quedan ' + x.stock + '.'); return null; }
    return { id: x.id, codigo: x.codigo, nombre: nombreP(x), q: cant };
  };
  const agregar = () => { if (ed >= 0) return modificar(); const o = valida(); if (!o) return; const ex = L.find((i) => i.id === o.id); setL(ex ? L.map((i) => (i.id === o.id ? { ...i, q: i.q + o.q } : i)) : [...L, o]); reset('Agregado: ' + o.nombre); };
  const modificar = () => { if (ed < 0) return; const o = valida(); if (!o) return; setL(L.map((i, k) => (k === ed ? o : i))); reset('Ítem modificado: ' + o.nombre); };
  const eliminar = () => { if (ed < 0) return; const n = L[ed].nombre; setL(L.filter((_, k) => k !== ed)); reset('Eliminado de la lista: ' + n); };
  const elegir = (k: number) => { const i = L[k]; setEd(k); setC(i.codigo); setQ(String(i.q)); setMsg(''); };
  const hoja = () => hojaTraspaso({ origen: sucursal?.nombre || '', destino: d?.nombre || '(elige el destino)', fecha: hoy(), nota, usuario: me?.nombre || '', items: L.map((i) => ({ codigo: i.codigo, descripcion: i.nombre, cantidad: i.q, costo: costoDe(i.codigo) })) });
  const guardar = async () => {
    if (!L.length || busy) return;
    if (!d) return aviso('Elige la sucursal de destino.');
    if (!(await dlg.confirm('Confirmar traspaso', 'Vas a pasar ' + sumBy(L, (i) => i.q) + ' unidades de ' + sucursal?.nombre + ' a ' + d.nombre + '. El stock se mueve de inmediato.', 'Sí, hacer el traspaso'))) return;
    setBusy(true);
    try {
      const pdf = hoja();
      const r = await mutate('traspasar_mercaderia', { p_id_app: uuid(), p_destino: d.id, p_items: L.map((i) => ({ producto_id: i.id, cantidad: i.q })), p_nota: nota }, 'Traspaso a ' + d.nombre);
      setL([]); setNota(''); reset(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : 'Traspaso hecho. El stock ya cambió en las dos sucursales.');
      if (!r.queued) { await reload(); if (await dlg.confirm('Traspaso hecho', '¿Quieres imprimir la hoja del traspaso para entregarla con la mercadería?', 'Imprimir')) printHtml(pdf.replace('Traspaso de mercadería', 'Traspaso de mercadería N° ' + String(r.data?.numero ?? '').padStart(6, '0'))); }
    } catch (e: any) { aviso(e.message); dlg.alert('No se pudo hacer el traspaso', e.message); } finally { setBusy(false); }
  };
  const u = sumBy(L, (i) => i.q);
  if (!destinos.length) return <div className="card empty">No hay otra sucursal activa a la cual pasar mercadería. Crea otra sucursal en Configuración → Sucursales.</div>;
  return (
    <Pgrid>
      <div>
        <Card title={'Pasar mercadería desde ' + (sucursal?.nombre || '')}>
          <div className="frm">
            <label>Sucursal de destino<select value={dest} onChange={(e) => setDest(e.target.value)}><option value="">— Elige —</option>{destinos.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
            <label>Nota (opcional)<input value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} /></label>
            <label>Código del producto<input ref={cref} autoComplete="off" value={c} readOnly={ed >= 0} className={ed >= 0 ? 'ro' : ''} onChange={(e) => setC(e.target.value)} /></label>
          </div>
          <div className="sum" style={{ fontSize: 15, fontWeight: 500 }}>{!c.trim() ? 'Escribe el código del producto.' : x ? <><b>{nombreP(x)}</b> · Stock aquí: {x.stock} · Costo últ. compra: <b>{m(costoDe(x.codigo))}</b> c/u</> : <span className="bad">No existe ese código.</span>}</div>
          <div className="frm"><label>Cantidad (unidades)<input inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
          <div className="act"><button className="btn" onClick={agregar}>Agregar a la lista</button><button className="btn alt b2" disabled={ed < 0} onClick={modificar}>Modificar</button><button className="btn alt b3" disabled={ed < 0} onClick={eliminar}>Eliminar</button>{ed >= 0 && <button className="btn alt" onClick={() => reset('')}>Cancelar</button>}</div>
          <Msg text={msg} error={bad} />
        </Card>
      </div>
      <div>
        <div className="prow"><button className="btn" disabled={!L.length || busy} onClick={guardar}>Hacer el traspaso</button><button className="btn alt" disabled={!L.length} onClick={() => printHtml(hoja())}>🖨️ Imprimir hoja</button></div>
        {L.length ? (
          <div className="wrap"><table>
            <thead><tr><th className="n">#</th><th>Código</th><th>Producto</th><th className="n">Cant.</th><th className="n">Costo últ. compra</th><th className="n">Valor</th><th /></tr></thead>
            <tbody>{L.map((i, k) => <tr key={i.id}><td className="n">{k + 1}</td><td>{i.codigo}</td><td>{i.nombre}</td><td className="n">{i.q}</td><td className="n">{m(costoDe(i.codigo))}</td><td className="n">{m(i.q * costoDe(i.codigo))}</td><td><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(k)}>Elegir</button></td></tr>)}</tbody>
            <tfoot><tr><td colSpan={3}>Total de unidades y valor al costo</td><td className="n bigtot">{u}</td><td /><td className="n bigtot">{m(sumBy(L, (i) => i.q * costoDe(i.codigo)))}</td><td /></tr></tfoot>
          </table></div>
        ) : <div className="card empty">La lista está vacía. Agrega productos desde la izquierda.</div>}
      </div>
    </Pgrid>
  );
}

function Historial() {
  const { sucursal, sucursales, me } = useAuth(); const dlg = useDlg();
  const [L, setL] = useState<any[] | null>(null);
  const nom = (id: string) => sucursales.find((s) => s.id === id)?.nombre || '—';
  useEffect(() => {
    let vivo = true; setL(null);
    (async () => {
      const id = sucursal?.id; if (!id) return;
      const { data, error } = await supabase.from('traspasos').select('id,numero,fecha_hora,origen_id,destino_id,usuario_id,nota,traspaso_items(cantidad,costo_unitario,productos(codigo,descripcion))')
        .or('origen_id.eq.' + id + ',destino_id.eq.' + id).order('fecha_hora', { ascending: false }).limit(60);
      if (vivo) { if (error) { dlg.alert('No se pudo cargar', error.message); setL([]); } else setL(data || []); }
    })();
    return () => { vivo = false; };
  }, [sucursal?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const imprimir = (t: any) => printHtml(hojaTraspaso({ numero: t.numero, origen: nom(t.origen_id), destino: nom(t.destino_id), fecha: fechaDe(t.fecha_hora), nota: t.nota, usuario: me?.nombre || '',
    items: (t.traspaso_items || []).map((i: any) => ({ codigo: i.productos?.codigo || '', descripcion: i.productos?.descripcion || '', cantidad: i.cantidad, costo: +i.costo_unitario })) }));
  if (L === null) return <div className="card empty">Cargando…</div>;
  return (
    <Tbl list={L} empty="Esta sucursal todavía no tiene traspasos." cols={[
      { h: 'N°', r: (t) => String(t.numero).padStart(6, '0') },
      { h: 'Fecha', r: (t) => fmtD(fechaDe(t.fecha_hora)) + ' ' + horaDe(t.fecha_hora) },
      { h: 'Movimiento', r: (t) => (t.origen_id === sucursal?.id ? <>📤 Enviado a <b>{nom(t.destino_id)}</b></> : <>📥 Recibido de <b>{nom(t.origen_id)}</b></>) },
      { h: 'Unidades', r: (t) => sumBy(t.traspaso_items || [], (i: any) => i.cantidad), n: true },
      { h: 'Valor al costo', r: (t) => m(sumBy(t.traspaso_items || [], (i: any) => i.cantidad * +i.costo_unitario)), n: true },
      { h: 'Detalle', r: (t) => (t.traspaso_items || []).map((i: any) => i.cantidad + '× ' + (i.productos?.descripcion || '') + ' (' + m(+i.costo_unitario) + ' c/u)').join(', ') },
      { h: '', r: (t) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => imprimir(t)}>Imprimir</button> },
    ]} />
  );
}
