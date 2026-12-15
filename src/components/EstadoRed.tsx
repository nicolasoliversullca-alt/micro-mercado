import { useState } from 'react';
import { useAuth, useDlg } from '../lib/store';
import { discard, reintentar, sincronizarAhora, useOutbox, Color, Op } from '../lib/outbox';

const ROT: Record<Color, string> = { verde: '🟢 Conectado y sincronizado', amarillo: '🟡 Sincronizando', rojo: '🔴 Sin internet', azul: '🔵 Pendiente de enviar', gris: '⚪ Servidor no disponible' };
const AYUDA: Record<Color, string> = {
  verde: 'Hay conexión con el servidor y todo lo que hiciste ya está guardado allí.',
  amarillo: 'Estoy enviando al servidor lo que hiciste sin conexión.',
  rojo: 'Este equipo no tiene internet. Puedes seguir trabajando: todo se guarda aquí y se envía solo cuando vuelva.',
  azul: 'Hay operaciones guardadas en este equipo que todavía no llegaron al servidor, o que necesitan tu revisión.',
  gris: 'Hay red, pero el servidor no responde (o todavía se está comprobando). Lo que hagas se guarda aquí y se enviará solo.',
};
export const fechaHora = (t: number) => (t ? new Date(t).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) : 'todavía no');
export const textoEstado = (o: Op, uid?: string) => o.uid && uid && o.uid !== uid ? 'Pendiente (de otro usuario)' : o.estado === 'enviando' ? 'Enviando…' : o.estado === 'rechazada' ? 'Rechazada por el servidor' : o.estado === 'conflicto' ? 'Conflicto: requiere revisión' : 'Pendiente de sincronización';
const limpio = (m?: string) => String(m || '').replace(/^CONFLICTO:\s*/, '');

export function EstadoRed() {
  const [abierto, setAbierto] = useState(false); const { color, pendientes, conError, info } = useOutbox();
  const n = pendientes + conError; const txt = color === 'amarillo' ? ROT[color] + ' ' + info.hecho + '/' + info.total : color === 'azul' ? '🔵 ' + n + ' por enviar' : (color === 'rojo' || color === 'gris') && n ? ROT[color] + ' · ' + n + ' por enviar' : ROT[color];
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button id="net" className={'net ' + color + (color === 'rojo' ? ' off' : color === 'verde' ? ' on' : '')} role="status" aria-live="polite" aria-expanded={abierto} aria-label={txt + '. Toca para ver el detalle.'} onClick={() => setAbierto(!abierto)} style={{ border: 0, cursor: 'pointer' }}>
        {txt}{conError ? ' · ⚠ ' + conError + ' por revisar' : ''}
      </button>
      {abierto && (
        <div id="netpanel" className="card" role="dialog" aria-label="Estado de la conexión" style={{ position: 'absolute', right: 0, top: '110%', width: 'min(92vw, 460px)', zIndex: 60, maxHeight: '75vh', overflow: 'auto', textAlign: 'left' }}>
          <div className="act" style={{ justifyContent: 'space-between', display: 'flex', alignItems: 'center' }}><span style={{ fontWeight: 800 }}>Estado de la conexión</span><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => setAbierto(false)}>Cerrar</button></div>
          <PanelSync compacto />
        </div>
      )}
    </span>
  );
}

export function PanelSync({ compacto = false }: { compacto?: boolean }) {
  const { me } = useAuth(); const dlg = useDlg(); const { ops, pendientes, conError, color, info } = useOutbox(); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const sync = async () => { setBusy(true); const r = await sincronizarAhora(); setBusy(false); setMsg(r.ok || r.fallidas ? 'Se enviaron ' + r.ok + ' operaciones' + (r.fallidas ? ' y ' + r.fallidas + ' necesitan revisión.' : '.') : color === 'rojo' ? 'Sin internet: se enviará cuando vuelva la conexión.' : color === 'gris' ? 'El servidor no responde. Se reintentará solo.' : 'No hay nada pendiente.'); };
  const descartar = async (o: Op) => { if (await dlg.confirm('Descartar operación', (o.estado === 'conflicto' ? 'Se mantendrá lo que ya está en el servidor y se perderá tu cambio: «' : 'Se perderá esta operación: «') + o.label + '». ¿Continuar?', 'Sí, descartar')) discard(o.id); };
  const forzar = async (o: Op) => { if (await dlg.confirm('Aplicar mi cambio', 'Tu cambio reemplazará lo que otra persona guardó mientras tanto en «' + o.label + '». El cambio anterior queda en el historial. ¿Aplicarlo?', 'Sí, aplicar mi cambio')) reintentar(o.id, true); };
  const revisar = ops.filter((o) => o.estado === 'rechazada' || o.estado === 'conflicto');
  return (
    <div style={{ fontSize: 14, lineHeight: 1.6 }}>
      <p style={{ margin: '8px 0' }}><span className={'net ' + color}>{ROT[color]}</span></p>
      <p className="role" style={{ margin: '4px 0 8px' }}>{AYUDA[color]}</p>
      <div className="sum" style={{ fontSize: 14, fontWeight: 600 }}>
        Operaciones pendientes: {pendientes}<br />Requieren tu revisión: {conError}<br />Última sincronización exitosa: {fechaHora(info.ultima)}
        {info.syncing && <><br />Progreso: {info.hecho} de {info.total}</>}
        {info.err && <><br /><span className="low">⚠ {info.err}</span></>}
      </div>
      <div className="act" style={{ marginTop: 8 }}><button className="btn" disabled={busy} onClick={sync}>🔄 Sincronizar ahora</button></div>
      {msg && <p className="role">{msg}</p>}
      {revisar.length > 0 && <div style={{ marginTop: 10 }}><span style={{ fontWeight: 800 }}>Necesitan tu revisión</span>
        {revisar.map((o) => (
          <div key={o.id} className="card" style={{ margin: '8px 0', padding: 10 }}>
            <span style={{ fontWeight: 700 }}>{o.label}</span> <span className="low">· {textoEstado(o)}</span>
            <div className="role" style={{ margin: '4px 0' }}>{limpio(o.error)}</div>
            <div className="act" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {o.estado === 'conflicto'
                ? <><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => forzar(o)}>Aplicar mi cambio</button><button className="btn alt b3" style={{ padding: '4px 12px' }} onClick={() => descartar(o)}>Mantener lo del servidor</button></>
                : <><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => reintentar(o.id)}>Reintentar</button><button className="btn alt b3" style={{ padding: '4px 12px' }} onClick={() => descartar(o)}>Descartar</button></>}
            </div>
          </div>))}</div>}
      {!compacto && (
        <div style={{ marginTop: 12 }}>
          <span style={{ fontWeight: 800 }}>Todas las operaciones guardadas en este equipo</span>
          {ops.length === 0 ? <p className="role">No hay operaciones pendientes.</p> : (
            <div className="wrap"><table><thead><tr><th>Qué</th><th>Hecha</th><th>Estado</th></tr></thead><tbody>{ops.map((o) => <tr key={o.id}><td>{o.label}</td><td>{fechaHora(o.t)}</td><td>{textoEstado(o, me?.id)}</td></tr>)}</tbody></table></div>)}
          <span style={{ fontWeight: 800, display: 'block', marginTop: 12 }}>Últimas confirmadas por el servidor</span>
          {info.recientes.length === 0 ? <p className="role">Todavía no hay.</p> : (
            <div className="wrap"><table><thead><tr><th>Qué</th><th>Cuándo</th><th>Resultado</th></tr></thead><tbody>{info.recientes.map((r) => <tr key={r.id}><td>{r.label}</td><td>{fechaHora(r.t)}</td><td>{r.ok ? 'Recibida por el servidor' : 'Rechazada: ' + limpio(r.detalle)}</td></tr>)}</tbody></table></div>)}
        </div>)}
      {compacto && ops.length > 0 && <p className="role" style={{ marginTop: 8 }}>Detalle completo en Configuración → Respaldo y sin internet.</p>}
    </div>
  );
}

/** Aviso para lo que solo funciona con internet (clase C). */
export function NecesitaInternet({ que }: { que: string }) {
  return <div className="card empty" role="alert"><div style={{ fontSize: 34 }}>🔴</div><b style={{ fontSize: 18 }}>{que} necesita internet</b><p className="role">No hay conexión en este momento, así que esta parte no está disponible. Mientras tanto puedes vender y registrar compras, mermas, clientes y gastos: se guardan en este equipo y se envían solos al volver la conexión.</p></div>;
}
