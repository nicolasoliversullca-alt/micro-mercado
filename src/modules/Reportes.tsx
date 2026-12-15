import { useEffect, useState } from 'react';
import { useAuth, useCatalog, useDlg } from '../lib/store';
import { scope, trabajo } from '../lib/api';
import * as R from '../lib/reports';
import { fixHead, printHtml, setPrintCtx } from '../lib/print';
import { hoy } from '../lib/format';
import { Html } from '../components/ui';

type P = { d: string; u: string; d1: string; d2: string; p: string };
type Def = { g: string; t: string; ask?: 'date' | 'dateuser' | 'range'; build: (p: P) => Promise<string | null> | string | null };
const P0: P = { d: '', u: '', d1: '', d2: '', p: '' };

export function Reportes() {
  const { productos } = useCatalog(); const dlg = useDlg(); const { sucursal, sucursales, verTodas } = useAuth();
  // «Sucursal del reporte»: quien ve todas puede elegir otra sucursal o el total de todas.
  const [amb, setAmb] = useState(scope.id || trabajo.id);
  useEffect(() => { setAmb(trabajo.id); }, [sucursal?.id]);
  useEffect(() => {
    scope.id = amb === 'todas' ? '' : amb || trabajo.id;
    setPrintCtx({}, undefined, amb === 'todas' ? 'Todas las sucursales' : sucursales.find((s) => s.id === scope.id)?.nombre || sucursal?.nombre || '');
    return () => { scope.id = trabajo.id; setPrintCtx({}, undefined, sucursal?.nombre || ''); };
  }, [amb, sucursales, sucursal?.nombre]); // eslint-disable-line react-hooks/exhaustive-deps
  const defs: Def[] = [
    { g: 'Punto de venta', t: 'Arqueo de caja del día', ask: 'dateuser', build: (p) => R.arqueo(p.d || hoy(), p.u || undefined) },
    { g: 'Punto de venta', t: 'Productos por utilidad bruta del mes', build: () => R.utilidadMes() },
    { g: 'Punto de venta', t: 'Horarios de mayores ventas (comparativo)', build: () => R.horarios() },
    { g: 'Punto de venta', t: 'Ventas totales del mes a la fecha', build: () => R.ventasMes() },
    ...(verTodas ? [{ g: 'Punto de venta', t: 'Ventas por sucursal del mes', build: () => R.ventasPorSucursalMes() } as Def] : []),
    { g: 'Punto de venta', t: 'Productos más vendidos del mes', build: () => R.masVendidosMes() },
    { g: 'Punto de venta', t: 'Histórico de ventas por producto', ask: 'range', build: (p) => R.historico(p.d1, p.d2, p.p) },
    { g: 'Productos', t: 'Todos los productos', build: async () => R.todosProductos(await R.productosAmbito()) },
    { g: 'Productos', t: 'Productos más vendidos', build: () => R.masVendidos() },
    { g: 'Inventario', t: 'Inventario existente', build: async () => R.inventarioExistente(await R.productosAmbito()) },
    { g: 'Inventario', t: 'Bajo stock mínimo', build: async () => R.bajoMinimo(await R.productosAmbito()) },
    { g: 'Inventario', t: 'Control de inventario físico (hoja en blanco)', build: async () => R.controlBlanco(await R.productosAmbito()) },
    ...(verTodas ? [{ g: 'Inventario', t: 'Existencias por sucursal', build: () => R.existenciasPorSucursal() } as Def] : []),
    { g: 'Inventario', t: 'Traspasos de mercadería', ask: 'date', build: (p) => R.traspasosRep(p.d || hoy()) },
    { g: 'Inventario', t: 'Mermas registradas', ask: 'date', build: (p) => R.mermas(p.d || hoy()) },
    { g: 'Inventario', t: 'Control de inventario físico realizado', ask: 'date', build: (p) => R.controlFecha(p.d || hoy()) },
    { g: 'Caja', t: 'Gastos de caja', ask: 'range', build: async (p) => R.gastosHtml(await R.gastos(p.d1, p.d2), p.d1, p.d2) },
    { g: 'Clientes', t: 'Deudores por antigüedad', build: () => R.deudoresAntig() },
    { g: 'Clientes', t: 'Mayores deudas', build: () => R.mayoresDeudas() },
    { g: 'Clientes', t: 'Historial de clientes', build: () => R.historialClientes() },
    { g: 'Compras', t: 'Lista de compras', ask: 'date', build: (p) => R.listaCompras(p.d || hoy()) },
    { g: 'Compras', t: 'Productos más comprados', build: () => R.masComprados() },
    { g: 'Configuración', t: 'Lista de anulaciones del mes a la fecha', build: () => R.anulaciones() },
  ];
  const grupos = [...new Set(defs.map((d) => d.g))];
  const [sel, setSel] = useState(-1); const [html, setHtml] = useState(''); const [p, setP] = useState<P>(P0); const [asking, setAsking] = useState(-1); const [tmp, setTmp] = useState<P>(P0); const [users, setUsers] = useState<any[]>([]); const [busy, setBusy] = useState(false);

  const correr = async (i: number, par: P) => {
    setBusy(true);
    try {
      const h = await defs[i].build(par);
      if (h == null) { await dlg.alert('Sin datos', 'No hay datos de «' + defs[i].t + '» para lo que elegiste.'); return false; }
      setSel(i); setP(par); setHtml(h); return true;
    } catch (e: any) { await dlg.alert('No se pudo generar el reporte', (navigator.onLine ? '' : 'Este reporte necesita internet. ') + e.message); return false; } finally { setBusy(false); }
  };
  const elegir = async (i: number) => {
    const d = defs[i];
    if (d.ask) { setTmp({ ...P0, d: p.d || hoy(), d1: hoy().slice(0, 8) + '01', d2: hoy() }); if (d.ask === 'dateuser') { try { setUsers([...(await R.usuariosMap()).entries()]); } catch { setUsers([]); } } setAsking(i); return; }
    await correr(i, P0);
  };
  const aplicar = async () => {
    const d = defs[asking]; const i = asking;
    if (d.ask === 'range') { if (!tmp.d1 || !tmp.d2) return dlg.alert('Elige las fechas', 'Selecciona la fecha de inicio y la fecha final.'); if (tmp.d1 > tmp.d2) return dlg.alert('Fechas no válidas', 'La fecha de inicio no puede ser mayor que la fecha final.'); }
    else if (!tmp.d) return dlg.alert('Elige una fecha', 'Selecciona la fecha del reporte.');
    setAsking(-1); await correr(i, tmp);
  };
  return (
    <>
      <div className="pgrid">
        <div className="card rl">
          {verTodas && sucursales.filter((s) => s.activa).length > 1 && (
            <label style={{ display: 'block', marginBottom: 12, fontSize: 14, fontWeight: 600 }}>🏬 Sucursal del reporte
              <select value={amb} onChange={(e) => { setAmb(e.target.value); setSel(-1); setHtml(''); }} style={{ width: '100%', marginTop: 4 }}>
                {sucursales.filter((s) => s.activa).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                <option value="todas">Todas las sucursales (total)</option>
              </select></label>
          )}
          {grupos.map((g, gi) => (
            <div key={g}><b style={{ display: 'block', margin: (gi ? 14 : 0) + 'px 0 8px', fontSize: 15 }}>{g}</b>
              {defs.map((d, i) => d.g === g && <button key={i} className="btn alt" aria-pressed={sel === i} disabled={busy} onClick={() => elegir(i)}>{d.t}</button>)}</div>
          ))}
        </div>
        <div id="rpv">
          {sel >= 0 ? (
            <>
              <div className="card"><Html html={fixHead(html)} /></div>
              <div className="prow" style={{ marginTop: 14 }}><button className="btn" onClick={() => printHtml(html)}>🖨️ Imprimir</button>{defs[sel].ask && <button className="btn alt" onClick={() => elegir(sel)}>📅 Cambiar fecha o filtros</button>}</div>
            </>
          ) : <div className="card empty">Elige un reporte de la izquierda para verlo aquí.</div>}
        </div>
      </div>
      {asking >= 0 && (
        <div className="dlg"><div className="dlg-box" role="dialog" aria-modal="true">
          <div className="dlg-ic">📅</div><h3>{defs[asking].ask === 'range' ? '¿De qué fechas?' : '¿De qué fecha?'}</h3><p>{defs[asking].t}</p>
          {defs[asking].ask !== 'range' && <input type="date" max={hoy()} value={tmp.d} onChange={(e) => setTmp({ ...tmp, d: e.target.value })} style={{ marginBottom: 12 }} />}
          {defs[asking].ask === 'dateuser' && <label className="dl">Usuario<select value={tmp.u} onChange={(e) => setTmp({ ...tmp, u: e.target.value })}><option value="">Todos los usuarios</option>{users.map(([id, u]) => <option key={id} value={id}>{u.nombre}{u.rol ? ' (' + u.rol + ')' : ''}</option>)}</select></label>}
          {defs[asking].ask === 'range' && <>
            <label className="dl">Desde<input type="date" max={hoy()} value={tmp.d1} onChange={(e) => setTmp({ ...tmp, d1: e.target.value })} /></label>
            <label className="dl">Hasta<input type="date" max={hoy()} value={tmp.d2} onChange={(e) => setTmp({ ...tmp, d2: e.target.value })} /></label>
            <label className="dl">Producto<select value={tmp.p} onChange={(e) => setTmp({ ...tmp, p: e.target.value })}><option value="">Todos los productos</option>{productos.map((x) => <option key={x.id} value={x.codigo}>{x.codigo} · {x.descripcion}</option>)}</select></label></>}
          <div style={{ height: 12 }} />
          <div className="act" style={{ display: 'flex', gap: 10, justifyContent: 'center' }}><button className="btn" onClick={aplicar}>Ver reporte</button><button className="btn alt b3" onClick={() => setAsking(-1)}>Cancelar</button></div>
        </div></div>
      )}
    </>
  );
}
