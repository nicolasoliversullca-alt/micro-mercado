import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { kvDel, kvGet, kvKeys, kvSet } from './idb';
import { kvGetS, kvSetS } from './seguro';
import { isNetErr, uuid } from './format';

/* ------------------------------------------------------------------
   Cola de operaciones hechas sin internet (o con el servidor caído).
   - Cada operación tiene un id único, el usuario y el equipo que la hizo, y su estado.
   - Se guarda cifrada en este equipo y NO se borra hasta que el servidor confirma.
   - Estados: pendiente → (enviando) → recibida por el servidor (se quita de la cola)
                          ↘ rechazada (regla del negocio) · conflicto (otra persona cambió lo mismo)
   ------------------------------------------------------------------ */
export type Estado = 'pendiente' | 'enviando' | 'rechazada' | 'conflicto';
export type Op = { id: string; name: string; args: any; label: string; t: number; uid: string; dev: string; v: number; estado: Estado; error?: string; intentos: number; prox: number };
export type Reciente = { id: string; label: string; t: number; ok: boolean; detalle?: string };
const PREF = 'ob_'; const VERSION = 2;
let ops: Op[] = [];
let busy = false;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

export type SyncInfo = { server: 'ok' | 'down' | '?'; syncing: boolean; total: number; hecho: number; ultima: number; err: string; recientes: Reciente[] };
export const info: SyncInfo = { server: '?', syncing: false, total: 0, hecho: 0, ultima: 0, err: '', recientes: [] };

/** Identificador de este equipo (se crea una vez y se conserva). */
export function dispositivo(): { id: string; nombre: string } {
  let id = ''; try { id = localStorage.getItem('dev_id') || ''; if (!id) { id = uuid(); localStorage.setItem('dev_id', id); } } catch { id = 'sin-id'; }
  const ua = navigator.userAgent; const so = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone/iPad' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : 'Equipo';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  return { id, nombre: so + ' · ' + nav + ' · ' + id.slice(0, 6) };
}

const keyOf = (o: Op) => PREF + o.t + '_' + o.id;
const guardar = (o: Op) => kvSetS(keyOf(o), o);
export async function loadOutbox() {
  const ks = (await kvKeys()).filter((k) => String(k).startsWith(PREF));
  const l: Op[] = [];
  for (const k of ks) {
    const o = await kvGetS<Op>(k); if (!o) continue;
    l.push({ uid: '', dev: '', v: 1, intentos: 0, prox: 0, ...o, estado: o.estado === 'enviando' ? 'pendiente' : o.estado || (o.error ? 'rechazada' : 'pendiente') });
  }
  ops = l.sort((a, b) => a.t - b.t);
  info.ultima = (await kvGet<number>('sync_ultima')) || 0; info.recientes = (await kvGet<Reciente[]>('sync_recientes')) || [];
  notify();
}
export async function enqueue(o: { name: string; args: any; label: string }) {
  let uid = ''; try { uid = (await supabase.auth.getSession()).data.session?.user.id || ''; } catch { /* sin sesión */ }
  const op: Op = { id: uuid(), t: Date.now(), uid, dev: dispositivo().id, v: VERSION, estado: 'pendiente', intentos: 0, prox: 0, ...o };
  await guardar(op); ops = [...ops, op]; notify();
}
export async function discard(id: string) { const o = ops.find((x) => x.id === id); if (o) { await kvDel(keyOf(o)); ops = ops.filter((x) => x.id !== id); notify(); } }
/** Vuelve a intentar una operación rechazada o con conflicto. */
export async function reintentar(id: string, forzar = false) {
  const o = ops.find((x) => x.id === id); if (!o) return;
  if (forzar && o.args && 'p_version' in o.args) { const { p_version, ...r } = o.args; o.args = r; }   // el administrador decide aplicar SU cambio
  o.estado = 'pendiente'; o.error = undefined; o.prox = 0; await guardar(o); notify(); void flush(true);
}

async function recordar(label: string, ok: boolean, detalle = '', id = '') {
  info.recientes = [{ id: id || uuid(), label, t: Date.now(), ok, detalle }, ...info.recientes].slice(0, 15); await kvSet('sync_recientes', info.recientes);
}
async function auditar(op: Op, resultado: 'recibido' | 'rechazado' | 'conflicto', detalle = '') {
  try { await supabase.rpc('registrar_sync', { p_op: op.id, p_dispositivo: dispositivo().nombre, p_funcion: op.name, p_etiqueta: op.label, p_creada: new Date(op.t).toISOString(), p_resultado: resultado, p_detalle: detalle }); } catch { /* la auditoría nunca frena el envío */ }
}
const conTiempo = <T,>(p: PromiseLike<T>, ms = 25000): Promise<T> => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('Failed to fetch (tiempo agotado)')), ms); Promise.resolve(p).then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

/** ¿Responde de verdad el servidor? (tener Wi-Fi no es lo mismo que tener el servidor). */
export async function revisarServidor(): Promise<boolean> {
  if (!navigator.onLine) { info.server = 'down'; notify(); return false; }
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
    const { error } = await (supabase.from('empresa').select('id').limit(1) as any).abortSignal(ctl.signal); clearTimeout(t);
    info.server = error && isNetErr(error) ? 'down' : 'ok';
  } catch { info.server = 'down'; }
  notify(); return info.server === 'ok';
}

/** Envía al servidor lo que se hizo sin internet, en orden, confirmando cada operación. */
export async function flush(manual = false): Promise<{ ok: number; fallidas: number }> {
  if (busy || !navigator.onLine) return { ok: 0, fallidas: 0 };
  busy = true; let ok = 0; let fallidas = 0;
  try {
    let uid = ''; try { uid = (await supabase.auth.getSession()).data.session?.user.id || ''; } catch { /* nada */ }
    if (!uid) { info.err = ops.length ? 'Vuelve a iniciar sesión para enviar lo pendiente.' : ''; return { ok, fallidas }; }
    const lista = ops.filter((o) => (!o.uid || o.uid === uid) && o.estado === 'pendiente' && (manual || o.prox <= Date.now()));
    info.syncing = lista.length > 0; info.total = lista.length; info.hecho = 0; notify();
    for (const op of lista) {
      op.estado = 'enviando'; notify();
      let error: any = null; let status = 200;
      try { const r: any = await conTiempo(supabase.rpc(op.name, op.args)); error = r.error; status = r.status; } catch (e: any) { error = e; status = 0; }
      if (!error) {
        await auditar(op, 'recibido'); await kvDel(keyOf(op)); ops = ops.filter((x) => x.id !== op.id); ok++; info.hecho++; info.err = '';
        info.ultima = Date.now(); await kvSet('sync_ultima', info.ultima); await recordar(op.label, true, '', op.id); notify(); continue;
      }
      const msg = String(error.message || error);
      const temporal = isNetErr(error) || status === 0 || status >= 500 || status === 408 || status === 429;
      const sesion = status === 401 || /jwt|expired|not authenticated/i.test(msg);
      if (temporal || sesion) {
        op.estado = 'pendiente'; op.intentos++; op.prox = Date.now() + Math.min(300000, 5000 * 2 ** Math.min(op.intentos, 6)); await guardar(op);
        info.err = sesion ? 'Tu sesión venció. Vuelve a iniciar sesión para enviar lo pendiente.' : 'El servidor no respondió. Se reintentará solo.'; if (!sesion) info.server = 'down'; notify(); break;
      }
      const conflicto = /CONFLICTO:/.test(msg);
      op.estado = conflicto ? 'conflicto' : 'rechazada'; op.error = msg; await guardar(op); fallidas++; info.hecho++;
      await auditar(op, conflicto ? 'conflicto' : 'rechazado', msg); await recordar(op.label, false, msg, op.id); notify();
    }
    for (const o of ops) if (o.estado === 'enviando') { o.estado = 'pendiente'; }
    if (ok) window.dispatchEvent(new Event('mm-sync-ok'));
  } finally { busy = false; info.syncing = false; notify(); }
  return { ok, fallidas };
}

/** Sincroniza al abrir, al volver la conexión, al volver a la pantalla y cada 30 segundos (no depende de Background Sync). */
export function iniciarSync(): () => void {
  const paso = async (manual = false) => { if (!navigator.onLine) { info.server = 'down'; notify(); return; } if (await revisarServidor()) await flush(manual); };
  const on = () => { void paso(); }; const off = () => { info.server = 'down'; notify(); };
  const vis = () => { if (document.visibilityState === 'visible') void paso(); };
  window.addEventListener('online', on); window.addEventListener('offline', off); window.addEventListener('focus', on); document.addEventListener('visibilitychange', vis);
  const t = setInterval(() => { void paso(); }, 30000); void paso();
  return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('focus', on); document.removeEventListener('visibilitychange', vis); clearInterval(t); };
}
export const sincronizarAhora = async () => { if (await revisarServidor()) return flush(true); return { ok: 0, fallidas: 0 }; };

export const hayPendientes = () => ops.some((o) => o.estado === 'pendiente' || o.estado === 'enviando');
export type Color = 'verde' | 'amarillo' | 'rojo' | 'azul' | 'gris';
export function useOutbox() {
  const [, setN] = useState(0);
  useEffect(() => { const f = () => setN((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  useEffect(() => { const f = () => setN((n) => n + 1); window.addEventListener('online', f); window.addEventListener('offline', f); return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); }; }, []);
  const pend = ops.filter((o) => o.estado === 'pendiente' || o.estado === 'enviando').length; const prob = ops.filter((o) => o.estado === 'rechazada' || o.estado === 'conflicto').length;
  const online = navigator.onLine;
  const color: Color = !online ? 'rojo' : info.syncing ? 'amarillo' : info.server !== 'ok' ? 'gris' : pend + prob > 0 ? 'azul' : 'verde';
  return { ops, pendientes: pend, conError: prob, online, color, info };
}
