import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth, useDlg, useOnline } from '../lib/store';
import { ServicioRespaldo, type Estado, type Resultado } from '../lib/backup/servicio';
import { crearFuenteServidor } from '../lib/backup/fuenteServidor';
import type { Historial, Validado } from '../lib/backup/tipos';
import { Card, Msg, Tbl } from '../components/ui';

/* Un solo servicio para toda la app. Lee el usuario y el permiso del momento. */
const ctx = { usuario: '', verTodas: false };
let svc: ServicioRespaldo | null = null; let listo: Promise<void> | null = null;
export function servicio() {
  if (!svc) { svc = new ServicioRespaldo(crearFuenteServidor({ usuario: () => ctx.usuario, puedeCompleto: () => ctx.verTodas })); listo = svc.iniciar(); }
  return { s: svc, listo: listo! };
}
const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
const tam = (b: number) => (b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const TIPOS: Record<string, string> = { automatico: 'Automático', manual: 'Manual', 'previo-restauracion': 'Previo a restaurar', restauracion: 'Restauración' };

/** Respaldo automático: se revisa al abrir la app y cada 30 minutos mientras está abierta. */
export function useAutoRespaldo() {
  const { me, verTodas } = useAuth(); const dlg = useDlg(); const on = useOnline();
  useEffect(() => { ctx.usuario = me?.nombre || me?.correo || ''; ctx.verTodas = verTodas; }, [me, verTodas]);
  useEffect(() => {
    if (!me || !verTodas || !on || !me.claves.includes('Configuración>Respaldo y sin internet')) return;
    let vivo = true;
    const revisar = async () => { const { s, listo } = servicio(); await listo; const r = await s.revisarAutomatico(); if (vivo && r && !r.ok) dlg.alert('No se pudo completar el respaldo automático', (r.error || '') + ' Puedes intentarlo en Configuración → Respaldo.'); };
    revisar(); const t = setInterval(revisar, 30 * 60 * 1000); return () => { vivo = false; clearInterval(t); };
  }, [me?.id, verTodas, on]); // eslint-disable-line react-hooks/exhaustive-deps
}

type Modal = null | { titulo: string; pct: number; texto: string; fin?: Resultado; recargar?: boolean; reintento?: () => void } | { confirmar: Validado };

export function Respaldos() {
  const { verTodas } = useAuth(); const on = useOnline(); const dlg = useDlg();
  const [est, setEst] = useState<Estado | null>(null); const [hist, setHist] = useState<Historial[]>([]); const [log, setLog] = useState<any[]>([]);
  const [verHist, setVerHist] = useState(false); const [modal, setModal] = useState<Modal>(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState(false);
  const arch = useRef<HTMLInputElement>(null);
  const cargar = useCallback(async () => { const { s, listo } = servicio(); await listo; setEst(await s.estado()); setHist(await s.historial()); setLog(await s.registroTecnico()); }, []);
  useEffect(() => { cargar(); }, [cargar]);
  if (!verTodas) return <Card title="Copias de seguridad"><p className="role">Para hacer o restaurar copias de seguridad necesitas el permiso «Ver todas las sucursales», porque la copia incluye los datos de todo el negocio.</p></Card>;
  const { s } = servicio();
  const aviso = (t: string, e = false) => { setMsg(t); setErr(e); };

  const respaldar = async (tipo: 'manual' | 'automatico' = 'manual') => {
    setModal({ titulo: 'Haciendo el respaldo…', pct: 0, texto: 'Preparando…' });
    const r = await s.respaldar(tipo, (pct, texto) => setModal({ titulo: 'Haciendo el respaldo…', pct, texto }));
    setModal({ titulo: r.ok ? 'Respaldo realizado correctamente' : 'No se pudo completar el respaldo', pct: r.ok ? 100 : 0, texto: '', fin: r, reintento: r.ok ? undefined : () => respaldar(tipo) }); cargar();
  };
  const elegir = async () => { try { const n = await s.elegirCarpeta(); aviso('Carpeta elegida: ' + n); } catch (e: any) { if (e?.name !== 'AbortError') aviso(e.message || String(e), true); } cargar(); };
  const permiso = async () => { const ok = await s.activarPermiso(); aviso(ok ? 'Permiso concedido.' : 'No se dio el permiso a la carpeta.', !ok); cargar(); };
  const elegirZip = async (f?: File) => {
    if (!f) return; setModal({ titulo: 'Revisando el archivo…', pct: 30, texto: 'Comprobando que no esté dañado y que sea compatible…' });
    try { const v = await s.abrirArchivo(f); setModal({ confirmar: v }); } catch (e: any) { setModal(null); dlg.alert('No se puede usar ese archivo', e.message || String(e)); }
    if (arch.current) arch.current.value = ''; cargar();
  };
  const restaurar = async (v: Validado) => {
    const t = 'Restaurando la copia…'; setModal({ titulo: t, pct: 0, texto: 'Preparando…' });
    const r = await s.restaurar(v, (pct, texto) => setModal({ titulo: t, pct, texto }));
    setModal({ titulo: r.ok ? 'Copia restaurada correctamente' : 'No se pudo restaurar', pct: r.ok ? 100 : 0, texto: '', fin: r, recargar: r.ok }); cargar();
  };

  const estadoAuto = !est ? '…' : est.permiso === 'concedido' && est.auto ? '🟢 Activado: se hace solo cada ' + est.horas + ' horas, al abrir el sistema' : est.permiso === 'pendiente' ? '🟠 Falta el permiso de la carpeta (pulsa «Dar permiso a la carpeta»)' : est.permiso === 'sin-carpeta' ? '⚪ Sin carpeta elegida: el respaldo automático necesita una carpeta' : '⚪ Desactivado';
  const u = est?.ultimo;
  return (
    <>
      <Card title="Respaldo automático y copias de seguridad">
        <div className="sum" style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.8 }}>
          Respaldo automático: {estadoAuto}<br />
          Carpeta de destino: {est ? (est.carpeta ? '📁 ' + est.carpeta : 'Descargas del navegador (sin carpeta fija)') : '…'}<br />
          Último respaldo: {est?.ultimoExitoso ? fechaHora(est.ultimoExitoso.fecha) : 'Aún no hay'}<br />
          Estado de la última operación: {u ? (u.estado === 'exitoso' ? '✅ ' + TIPOS[u.tipo] + ' exitoso' : '❌ ' + TIPOS[u.tipo] + ' fallido') : '—'}<br />
          Respaldos almacenados: {est?.guardados ?? (est?.modo === 'descarga' ? 'no se puede contar (modo descarga)' : '—')}{est?.guardados != null ? ' (se conservan los últimos 30)' : ''}
        </div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '10px 0', fontWeight: 600 }}><input type="checkbox" style={{ width: 20, height: 20, margin: 0 }} checked={!!est?.auto} onChange={async (e) => { await s.guardarConfig({ auto: e.target.checked }); cargar(); }} /> Hacer respaldo automático</label>
        <div className="act" style={{ flexWrap: 'wrap' }}>
          {est?.soportaCarpeta && <button className="btn alt" onClick={elegir}>📁 Seleccionar carpeta</button>}
          {est?.permiso === 'pendiente' && <button className="btn alt" onClick={permiso}>🔑 Dar permiso a la carpeta</button>}
          <button className="btn" disabled={!on} onClick={() => respaldar('manual')}>💾 Realizar respaldo ahora</button>
          <button className="btn alt" onClick={() => { setVerHist(!verHist); cargar(); }}>🕘 Ver historial de respaldos</button>
          <button className="btn alt" disabled={!on} onClick={() => arch.current?.click()}>♻️ Restaurar copia de seguridad</button>
          <input ref={arch} type="file" accept=".zip,application/zip" hidden onChange={(e) => elegirZip(e.target.files?.[0])} />
        </div>
        <Msg text={msg} error={err} />
        {!est?.soportaCarpeta && <p className="role">Este navegador no permite elegir una carpeta: cada respaldo se descarga como archivo ZIP. Para la carpeta fija usa Chrome o Edge en la computadora.</p>}
        <p className="role">Cada respaldo es un ZIP con los datos de todas las sucursales, la configuración y su información de control. Nombre: <b>Micromercado_Backup_AAAA-MM-DD_HHMMSS.zip</b>. Los usuarios y sus claves no se restauran (siguen en Supabase).</p>
      </Card>
      {verHist && (
        <Card title="Historial de respaldos" style={{ marginTop: 14 }}>
          <Tbl list={hist} empty="Aún no hay respaldos." cols={[
            { h: 'Fecha y hora', r: (o) => fechaHora(o.fecha) }, { h: 'Archivo', r: (o) => <span style={{ wordBreak: 'break-all' }}>{o.nombre}{o.eliminado ? ' (eliminado por antigüedad)' : ''}</span> },
            { h: 'Tamaño', r: (o) => (o.bytes ? tam(o.bytes) : '—'), n: true }, { h: 'Tipo', r: (o) => TIPOS[o.tipo] || o.tipo },
            { h: 'Estado', r: (o) => (o.estado === 'exitoso' ? '✅ Exitoso' : <span className="low">❌ Fallido</span>) }, { h: 'Ubicación', r: (o) => o.ubicacion },
            { h: 'Error', r: (o) => o.error || '' }]} />
          <p className="role">El navegador no permite abrir la carpeta desde aquí: la ubicación indicada es la carpeta que elegiste (o la de descargas).</p>
          {log.length > 0 && <details style={{ marginTop: 8 }}><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Registro técnico de errores ({log.length})</summary>
            <ul style={{ paddingLeft: 18, fontSize: 13 }}>{log.slice(0, 30).map((l, i) => <li key={i}><b>{fechaHora(l.t)}</b> · {l.msg}</li>)}</ul></details>}
        </Card>
      )}
      {modal && <ModalRespaldo m={modal} cerrar={() => { setModal(null); cargar(); }} restaurar={restaurar} />}
    </>
  );
}

function ModalRespaldo({ m, cerrar, restaurar }: { m: NonNullable<Modal>; cerrar: () => void; restaurar: (v: Validado) => void }) {
  if ('confirmar' in m) {
    const v = m.confirmar, mf = v.manifiesto, t = mf.tablas;
    return (
      <div className="dlg" role="alertdialog" aria-modal="true"><div className="dlg-box" style={{ width: 'min(520px,100%)', textAlign: 'left' }}>
        <div className="dlg-ic" style={{ textAlign: 'center' }}>♻️</div><h3 style={{ textAlign: 'center' }}>Restaurar esta copia</h3>
        <div className="sum" style={{ fontSize: 14, lineHeight: 1.7 }}>
          Archivo: <b style={{ wordBreak: 'break-all' }}>{v.nombre}</b><br />Creada: <b>{fechaHora(mf.creado)}</b> ({TIPOS[mf.tipo] || mf.tipo})<br />Tamaño: <b>{tam(v.bytes)}</b><br />
          Versión de la app: <b>{mf.versionApp}</b><br />Contiene: {t.productos ?? 0} productos, {t.clientes ?? 0} clientes, {t.recibos ?? 0} recibos, {t.traspasos ?? 0} traspasos<br />
          ✅ El archivo no está dañado y es compatible.
        </div>
        {v.avisos.map((a, i) => <p key={i} className="role">ℹ️ {a}</p>)}
        <p style={{ margin: '12px 0' }}><b>Se reemplazarán los datos actuales del negocio</b> por los de esta copia. Antes, el sistema guarda automáticamente un respaldo del estado actual; si algo falla, todo queda como estaba.</p>
        <div className="act" style={{ display: 'flex', gap: 10, justifyContent: 'center' }}><button className="btn" onClick={() => restaurar(v)}>Sí, restaurar</button><button className="btn alt" onClick={cerrar}>Cancelar</button></div>
      </div></div>
    );
  }
  const f = m.fin, e = f?.entrada;
  return (
    <div className="dlg" role="alertdialog" aria-modal="true"><div className="dlg-box" style={{ width: 'min(480px,100%)' }}>
      <div className="dlg-ic">{!f ? '⏳' : f.ok ? '✅' : '⚠️'}</div><h3>{m.titulo}</h3>
      {!f && <><div style={{ height: 14, background: 'rgba(0,0,0,.12)', borderRadius: 8, overflow: 'hidden', margin: '12px 0 6px' }}><div style={{ height: '100%', width: m.pct + '%', background: 'var(--acc)', transition: 'width .2s' }} /></div><p>{Math.round(m.pct)}% · {m.texto}</p><p className="role">No cierres esta ventana.</p></>}
      {f && f.ok && e && <div className="sum" style={{ textAlign: 'left', fontSize: 14, lineHeight: 1.7 }}>{m.recargar ? <>{f.mensaje}. La aplicación se recargará para mostrar los datos restaurados.<br /></> : null}
        Fecha y hora: <b>{fechaHora(e.fecha)}</b><br />Ubicación: <b>{e.ubicacion}</b><br />Archivo: <b style={{ wordBreak: 'break-all' }}>{e.nombre}</b><br />Tamaño: <b>{tam(e.bytes)}</b>
        {f.avisos?.map((a, i) => <div key={i} className="low" style={{ marginTop: 6 }}>⚠️ {a}</div>)}</div>}
      {f && f.ok && !e && <p>{f.mensaje}</p>}
      {f && !f.ok && <><p>{f.mensaje}</p>{f.error && <p><b>Causa:</b> {f.error}</p>}</>}
      {f && <div className="act" style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14 }}>
        {m.recargar ? <button className="btn" onClick={() => window.location.reload()}>Recargar ahora</button> : <>{m.reintento && <button className="btn" onClick={m.reintento}>Intentar de nuevo</button>}<button className="btn alt" onClick={cerrar}>Cerrar</button></>}</div>}
    </div></div>
  );
}
