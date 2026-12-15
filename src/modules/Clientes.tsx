import { useRef, useState } from 'react';
import { useCatalog, useDlg, Cli } from '../lib/store';
import { mutate } from '../lib/api';
import { m, num, uuid } from '../lib/format';
import { printHtml } from '../lib/print';
import { deudoresAntig, historialClientes, mayoresDeudas } from '../lib/reports';
import { Card, Msg, Pgrid, Tbl } from '../components/ui';

const F0 = { id: '', codigo: '', nombre: '', celular: '', celular_referencia: '', monto: '', version: null as number | null | undefined };
export function Clientes() {
  const { clientes, reload, cli } = useCatalog(); const dlg = useDlg();
  const [f, setF] = useState({ ...F0 }); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false);
  const [ac, setAc] = useState(''); const [am, setAm] = useState(''); const [amsg, setAmsg] = useState(''); const [abad, setAbad] = useState(false);
  const cref = useRef<HTMLInputElement>(null); const aref = useRef<HTMLInputElement>(null); const ed = !!f.id;
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  const aviso = (t: string, e = true) => { setMsg(t); setBad(e); };

  const guardar = async () => {
    const codigo = f.codigo.trim();
    if (!codigo) return aviso('Escribe el código.'); if (!f.nombre.trim()) return aviso('Escribe el nombre.'); if (!f.monto.trim()) return aviso('Escribe el monto máximo de crédito.');
    if (clientes.some((c) => c.id !== f.id && c.codigo === codigo)) { aviso('Ese código ya existe.'); return dlg.alert('Este código ya existe', 'El código ' + codigo + ' ya está asignado a otro cliente. Usa un código distinto.').then(() => cref.current?.focus()); }
    try {
      const r = await mutate('guardar_cliente', { p_id: f.id || uuid(), p_codigo: codigo, p_nombre: f.nombre, p_celular: f.celular, p_celular_ref: f.celular_referencia, p_maximo: num(f.monto), ...(f.id && f.version ? { p_version: f.version } : {}) }, 'Cliente ' + codigo);
      aviso(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : (ed ? 'Cambios guardados: ' : 'Cliente guardado: ') + f.nombre, false);
      setF({ ...F0 }); if (!r.queued) await reload(); setTimeout(() => cref.current?.focus(), 30);
    } catch (e: any) { aviso(e.message); dlg.alert('No se pudo guardar', e.message); }
  };
  const elegir = (c: Cli) => { setF({ id: c.id, codigo: c.codigo, nombre: c.nombre, celular: c.celular, celular_referencia: c.celular_referencia, monto: String(c.monto_maximo), version: c.version }); setMsg(''); window.scrollTo(0, 0); };
  const ax = cli(ac); const deuda = ax?.deuda ?? 0;
  const abonar = async () => {
    setAbad(true); const monto = num(am);
    if (!ax) return setAmsg('Escribe un código de cliente válido.'); if (!monto) return setAmsg('Escribe el monto del abono.'); if (monto > deuda + 0.005) return setAmsg('El abono supera la deuda (' + m(deuda) + ').');
    try {
      const r = await mutate('registrar_abono', { p_id_app: uuid(), p_cliente_id: ax.id, p_monto: monto }, 'Abono de ' + ax.nombre);
      setAmsg(r.queued ? 'Guardado sin internet: se enviará cuando vuelva la conexión.' : 'Abono de ' + m(monto) + ' registrado. Saldo: ' + m(deuda - monto)); setAbad(false); setAc(''); setAm(''); if (!r.queued) await reload(); setTimeout(() => aref.current?.focus(), 30);
    } catch (e: any) { setAmsg(e.message); dlg.alert('No se pudo registrar', e.message); }
  };
  const rep = async (k: string) => { try { printHtml(k === 'a' ? await deudoresAntig() : k === 'd' ? await mayoresDeudas() : k === 'h' ? await historialClientes() : await historialClientes(f.id)); } catch (e: any) { dlg.alert('Estos reportes necesitan internet', e.message); } };
  return (
    <Pgrid>
      <div>
        <Card title={ed ? 'Modificar cliente ' + f.codigo : 'Nuevo cliente'}>
          <div className="frm">
            <label>Código<input ref={cref} value={f.codigo} readOnly={ed} className={ed ? 'ro' : ''} onChange={(e) => set('codigo', e.target.value)} /></label>
            <label>Nombre<input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} /></label>
            <label>Nro. de Cel<input inputMode="tel" value={f.celular} onChange={(e) => set('celular', e.target.value)} /></label>
            <label>Nro. de Cel de referencia<input inputMode="tel" value={f.celular_referencia} onChange={(e) => set('celular_referencia', e.target.value)} /></label>
            <label>Monto máximo de crédito (Bs)<input inputMode="decimal" value={f.monto} onChange={(e) => set('monto', e.target.value)} /></label>
          </div>
          <div className="act"><button className="btn" onClick={guardar}>Guardar</button><button className="btn alt b2" disabled={!ed} onClick={guardar}>Modificar</button><button className="btn alt b3" disabled={!ed && !f.codigo} onClick={() => { setF({ ...F0 }); setMsg(''); }}>Cancelar</button></div>
          <Msg text={msg} error={bad} />
        </Card>
        <div className="prow" style={{ marginTop: 14 }}>
          <button className="btn alt" onClick={() => rep('a')}>🖨️ Deudores por antigüedad</button><button className="btn alt" onClick={() => rep('d')}>🖨️ Mayores deudas</button><button className="btn alt" onClick={() => rep('h')}>🖨️ Historial de clientes</button>
          {ed && <button className="btn alt" onClick={() => rep('1')}>🖨️ Historial de {f.codigo}</button>}
        </div>
      </div>
      <div>
        <Card title="Registrar abono" style={{ marginBottom: 14 }}>
          <div className="frm">
            <label>Código del cliente<input ref={aref} list="dlcl" autoComplete="off" value={ac} onChange={(e) => setAc(e.target.value)} /></label>
            <datalist id="dlcl">{clientes.map((c) => <option key={c.id} value={c.codigo}>{c.nombre}</option>)}</datalist>
            <label>Monto del abono (Bs)<input inputMode="decimal" value={am} onChange={(e) => setAm(e.target.value)} /></label>
          </div>
          <div className="sum" style={{ fontSize: 14, fontWeight: 500 }}>{!ac.trim() ? 'Escribe el código del cliente.' : ax ? <><b>{ax.nombre}</b> · Deuda {m(deuda)}</> : <span className="bad">No existe ese código.</span>}</div>
          <button className="btn" onClick={abonar}>Registrar abono</button><Msg text={amsg} error={abad} />
        </Card>
        <Tbl list={clientes} empty="Todavía no hay clientes. Crea el primero con el formulario." cols={[
          { h: 'Código', r: (c) => c.codigo }, { h: 'Nombre', r: (c) => c.nombre }, { h: 'Deuda actualizada', r: (c) => (c.deuda < -0.005 ? 'A favor ' + m(-c.deuda) : m(c.deuda)), n: true },
          { h: 'Monto máx. crédito', r: (c) => m(c.monto_maximo), n: true }, { h: 'Puede sacar', r: (c) => m(c.disponible), n: true },
          { h: '', r: (c) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(c)}>Elegir</button> }]} />
      </div>
    </Pgrid>
  );
}
