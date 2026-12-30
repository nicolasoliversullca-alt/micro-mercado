import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { supabase, configured } from './supabase';
import { fetchAll, scope, trabajo } from './api';
import { kvGet, kvSet } from './idb';
import { isNetErr } from './format';
import { hayPendientes, iniciarSync, loadOutbox } from './outbox';
import { kvGetS, kvSetS } from './seguro';
import { hasMod as _hasMod, hasSub as _hasSub } from './perms';
import { setPrintCtx } from './print';

export type Me = { id: string; correo: string; nombre: string; rol: string; claves: string[]; sucursal_id: string };
export type Suc = { id: string; codigo: string; nombre: string; direccion: string; telefono: string; activa: boolean; fondo_url?: string | null; colores?: string[] | null };
export type Empresa = { nombre: string; slogan: string; logo_url: string; fondo_url: string; colores: string[] };
export type Prod = { id: string; codigo: string; codigo_barras: string | null; descripcion: string; tamano: string; precio_venta: number; costo_promedio: number; ultimo_costo?: number; stock: number; stock_minimo: number; imagen_url: string; activo: boolean; version?: number | null };
export type Cli = { id: string; codigo: string; nombre: string; celular: string; celular_referencia: string; monto_maximo: number; activo: boolean; deuda: number; disponible: number; version?: number | null };

const EMP0: Empresa = { nombre: 'Micromercado', slogan: '', logo_url: '', fondo_url: '', colores: ['#1f7a4d', '#c9def8'] };
export const ink = (h: string) => { const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#10201a' : '#ffffff'; };
/** Colores y fondo que se ven ahora: los de la sucursal si los tiene, y si no los de la empresa. */
export const tema = (e: Empresa, s?: { colores?: string[] | null; fondo_url?: string | null }) => ({
  colores: s?.colores?.length ? s.colores : e.colores?.length ? e.colores : EMP0.colores, fondo_url: s?.fondo_url || e.fondo_url,
});
export function applyBrand(e0: Empresa, s?: Suc) {
  const t = tema(e0, s), e = { ...e0, fondo_url: t.fondo_url }; const c = t.colores; const r = document.documentElement.style;
  r.setProperty('--acc', c[0]); r.setProperty('--acc-ink', ink(c[0])); r.setProperty('--acc2', c[1] || c[0]);
  if (/^https?:\/\//i.test(e.fondo_url || '')) r.setProperty('--bgimg', 'url("' + encodeURI(e.fondo_url).replace(/"/g, '%22').replace(/[()]/g, (ch) => (ch === '(' ? '%28' : '%29')) + '")'); else r.removeProperty('--bgimg');
}
export const gradient = (c: string[]) => 'linear-gradient(90deg,' + ((c?.length || 0) > 1 ? c : [c?.[0] || '#1f7a4d', c?.[0] || '#1f7a4d']).join(',') + ') 1';

type AuthCtx = {
  me: Me | null; empresa: Empresa; sucursales: Suc[]; sucursal: Suc | undefined; verTodas: boolean; setSucursal: (id: string) => void; reloadSucursales: () => Promise<void>; loading: boolean; recovery: boolean; error: string; online: boolean;
  signIn: (e: string, p: string) => Promise<string>; signOut: () => Promise<void>; reloadEmpresa: () => Promise<void>; reloadMe: () => Promise<void>;
  clearRecovery: () => void; hasMod: (m: string) => boolean; hasSub: (m: string, s: string) => boolean;
};
const Auth = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Auth);

/** Si el servidor no responde a tiempo, se usa la copia guardada en este equipo (no se deja esperando al usuario). */
const lim = <T,>(p: PromiseLike<T>, ms = 4000): Promise<T> => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('Failed to fetch (tiempo agotado)')), ms); Promise.resolve(p).then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
const sinRed = () => { if (!navigator.onLine) throw new Error('Failed to fetch (sin internet)'); };

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => { const a = () => setOn(true), b = () => setOn(false); window.addEventListener('online', a); window.addEventListener('offline', b); return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b); }; }, []);
  return on;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [empresa, setEmpresa] = useState<Empresa>(EMP0);
  const [sucursales, setSucursales] = useState<Suc[]>([]);
  const [sucId, setSucId] = useState('');
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);
  const [error, setError] = useState('');
  const online = useOnline();

  const loadEmpresa = useCallback(async () => {
    try {
      sinRed(); const { data, error: er } = await lim(supabase.from('empresa').select('*').eq('id', 1).maybeSingle());
      if (er) throw er;
      if (data) { const e = { nombre: data.nombre, slogan: data.slogan, logo_url: data.logo_url, fondo_url: data.fondo_url, colores: data.colores } as Empresa; setEmpresa(e); kvSet('empresa', e); }
    } catch (e) { const c = await kvGet<Empresa>('empresa'); if (c) setEmpresa(c); }
  }, []);

  const loadSucursales = useCallback(async () => {
    try {
      sinRed(); const { data, error: er } = await lim(supabase.from('sucursales').select('*').order('codigo'));
      if (er) throw er;
      const l = (data || []) as Suc[]; setSucursales(l); kvSet('sucursales', l);
    } catch (e) { const c = await kvGet<Suc[]>('sucursales'); if (c) setSucursales(c); }
  }, []);

  const loadMe = useCallback(async (uid: string) => {
    try {
      sinRed(); const { data: p, error: er } = await lim(supabase.from('perfiles').select('*').eq('id', uid).maybeSingle());
      if (er) throw er;
      if (!p || !p.activo) { setError('Tu usuario no tiene acceso. Pide al administrador que lo active.'); await supabase.auth.signOut(); setMe(null); return; }
      const { data: a, error: er2 } = await lim(supabase.from('perfil_accesos').select('clave').eq('perfil_id', uid));
      if (er2) throw er2;
      const m: Me = { id: uid, correo: p.correo, nombre: p.nombre, rol: p.rol, claves: (a || []).map((x: any) => x.clave), sucursal_id: p.sucursal_id };
      kvSetS('me_' + uid, m); setMe(m); setError('');
    } catch (e: any) {
      if (isNetErr(e)) { const c = await kvGetS<Me>('me_' + uid); if (c) { setMe(c); return; } }
      setError('No se pudo cargar tu perfil: ' + (e?.message || e));
    }
  }, []);

  useEffect(() => {
    if (!configured) { setLoading(false); return; }
    let vivo = true;
    (async () => {
      await loadOutbox();
      const { data } = await supabase.auth.getSession();
      if (data.session) { await loadMe(data.session.user.id); await loadEmpresa(); await loadSucursales(); }
      if (vivo) setLoading(false);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true);
      if (ev === 'SIGNED_OUT') setMe(null);
      if (ev === 'SIGNED_IN' && session) setTimeout(async () => { await loadMe(session.user.id); await loadEmpresa(); await loadSucursales(); }, 0);
    });
    return () => { vivo = false; sub.subscription.unsubscribe(); };
  }, [loadMe, loadEmpresa, loadSucursales]);

  // Sucursal de trabajo: quien ve todas puede elegir (se recuerda); los demás usan siempre la suya.
  const verTodas = !!me && me.claves.includes('Configuración>Ver todas las sucursales');
  const activas = sucursales.filter((x) => x.activa);
  const propia = me ? sucursales.find((x) => x.id === me.sucursal_id) : undefined;
  const elegida = verTodas ? sucursales.find((x) => x.id === sucId && x.activa) || propia || activas[0] : propia;
  const sucursal = elegida;
  trabajo.id = sucursal?.id || me?.sucursal_id || '';
  useEffect(() => { scope.id = trabajo.id; }, [sucursal?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me && verTodas && !sucId) { const g = localStorage.getItem('suc_' + me.id); if (g) setSucId(g); } }, [me, verTodas, sucId]);
  const setSucursal = useCallback((id: string) => { if (me) localStorage.setItem('suc_' + me.id, id); setSucId(id); }, [me]);

  useEffect(() => { applyBrand(empresa, sucursal); setPrintCtx(empresa, me?.nombre || '', sucursal?.nombre || ''); }, [empresa, me, sucursal]);
  useEffect(() => { if (!me) return; return iniciarSync(); }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = async (email: string, pass: string) => {
    setError('');
    const { error: er } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pass });
    if (er) return isNetErr(er) ? 'Sin internet: para entrar por primera vez necesitas conexión.' : 'Correo o contraseña incorrectos.';
    return '';
  };
  const signOut = async () => { await supabase.auth.signOut(); setMe(null); try { const { kvKeys, kvDel } = await import('./idb'); for (const k of await kvKeys()) if (/^(catalog_|me_)/.test(String(k))) await kvDel(k); } catch { /* nada */ } };
  const val = useMemo<AuthCtx>(() => ({
    me, empresa, sucursales, sucursal, verTodas, setSucursal, reloadSucursales: loadSucursales, loading, recovery, error, online, signIn, signOut, reloadEmpresa: loadEmpresa, reloadMe: async () => { if (me) await loadMe(me.id); },
    clearRecovery: () => setRecovery(false), hasMod: (m) => !!me && _hasMod(me.claves, m), hasSub: (m, s) => !!me && _hasSub(me.claves, m, s),
  }), [me, empresa, sucursales, sucursal, verTodas, setSucursal, loadSucursales, loading, recovery, error, online, loadEmpresa, loadMe]);
  return <Auth.Provider value={val}>{children}</Auth.Provider>;
}

/* ---------------- Catálogo (productos y clientes) con copia local ---------------- */
type CatCtx = { productos: Prod[]; /** todos los productos de la empresa (también los que esta sucursal no tiene) */ todos: Prod[]; fpTodos: (code: string) => Prod | undefined; clientes: Cli[]; cargando: boolean; reload: () => Promise<void>; fp: (code: string) => Prod | undefined; cli: (code: string) => Cli | undefined; ajusteLocal: (items: { id: string; q: number }[], credito: { id: string; monto: number } | null) => void };
const Cat = createContext<CatCtx>(null as any);
export const useCatalog = () => useContext(Cat);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { me, sucursal } = useAuth(); const sid = sucursal?.id || '';
  const [productos, setP] = useState<Prod[]>([]);
  const [todos, setT] = useState<Prod[]>([]);
  const [clientes, setC] = useState<Cli[]>([]);
  const [cargando, setCargando] = useState(false);
  const ref = useRef({ p: [] as Prod[], c: [] as Cli[], t: [] as Prod[] }); ref.current = { p: productos, c: clientes, t: todos };
  const ultima = useRef('');

  const reload = useCallback(async () => {
    if (!me || !sid) return; setCargando(true);
    if (ultima.current !== sid) { ultima.current = sid; setP([]); setC([]); setT([]); }
    try {
      if (!navigator.onLine) throw new Error('offline');
      const red = async () => {
      const prods = await fetchAll<any>((a, b) => supabase.from('productos').select('*').eq('activo', true).order('codigo').range(a, b));
      const stk = await fetchAll<any>((a, b) => supabase.from('stock_sucursal').select('producto_id,stock,costo_promedio,ultimo_costo').eq('sucursal_id', sid).range(a, b));
      const cls = await fetchAll<any>((a, b) => supabase.from('clientes').select('*').eq('activo', true).eq('sucursal_id', sid).order('codigo').range(a, b));
      const sal = await fetchAll<any>((a, b) => supabase.from('v_clientes_saldo').select('cliente_id,deuda,disponible').eq('sucursal_id', sid).range(a, b));
      const ms = new Map(stk.map((x: any) => [x.producto_id, x]));
      const mp = new Map(sal.map((s: any) => [s.cliente_id, s]));
      const T = prods.map((p: any) => ({ ...p, precio_venta: +p.precio_venta, stock: +(ms.get(p.id)?.stock ?? 0), costo_promedio: +(ms.get(p.id)?.costo_promedio ?? 0), ultimo_costo: +(ms.get(p.id)?.ultimo_costo ?? 0) })) as Prod[];
      // cada sucursal ve solo los productos que tiene (los que están en su stock, aunque sea 0)
      const P = T.filter((p) => ms.has(p.id));
      const C = cls.map((c: any) => ({ ...c, monto_maximo: +c.monto_maximo, deuda: +(mp.get(c.id)?.deuda ?? 0), disponible: +(mp.get(c.id)?.disponible ?? c.monto_maximo) })) as Cli[];
      return { P, C, T };
      };
      const { P, C, T } = await lim(red(), 15000); setP(P); setC(C); setT(T); kvSetS('catalog_' + sid, { P, C, T });
    } catch {
      const c = await kvGetS<{ P: Prod[]; C: Cli[]; T?: Prod[] }>('catalog_' + sid); if (c) { setP(c.P); setC(c.C); setT(c.T || c.P); }
    } finally { setCargando(false); }
  }, [me, sid]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { const f = () => { reload(); }; const g = () => { if (!hayPendientes()) reload(); }; window.addEventListener('mm-sync-ok', f); window.addEventListener('online', g); return () => { window.removeEventListener('mm-sync-ok', f); window.removeEventListener('online', g); }; }, [reload]);

  const fp = useCallback((code: string) => { const c = String(code || '').trim(); if (!c) return undefined; return ref.current.p.find((p) => p.codigo === c) || ref.current.p.find((p) => p.codigo_barras && p.codigo_barras === c); }, []);
  const fpTodos = useCallback((code: string) => { const c = String(code || '').trim(); if (!c) return undefined; return ref.current.t.find((p) => p.codigo === c) || ref.current.t.find((p) => p.codigo_barras && p.codigo_barras === c); }, []);
  const cli = useCallback((code: string) => ref.current.c.find((c) => c.codigo === String(code || '').trim()), []);
  const ajusteLocal = useCallback((items: { id: string; q: number }[], cr: { id: string; monto: number } | null) => {
    const P = ref.current.p.map((p) => { const it = items.find((i) => i.id === p.id); return it ? { ...p, stock: p.stock - it.q } : p; });
    const C = ref.current.c.map((c) => (cr && c.id === cr.id ? { ...c, deuda: c.deuda + cr.monto, disponible: Math.max(0, c.disponible - cr.monto) } : c));
    setP(P); setC(C); kvSetS('catalog_' + (trabajo.id || sid), { P, C, T: ref.current.t });
  }, [sid]);
  return <Cat.Provider value={{ productos, todos, fpTodos, clientes, cargando, reload, fp, cli, ajusteLocal }}>{children}</Cat.Provider>;
}

/* ---------------- Ventanas de aviso y confirmación ---------------- */
type DlgCtx = { alert: (t: string, msg: string, icon?: string) => Promise<void>; confirm: (t: string, msg: string, ok?: string, no?: string) => Promise<boolean> };
const Dlg = createContext<DlgCtx>(null as any);
export const useDlg = () => useContext(Dlg);
export function DialogProvider({ children }: { children: ReactNode }) {
  const [d, setD] = useState<{ t: string; msg: string; icon: string; confirm: boolean; ok: string; no?: string; res: (v: boolean) => void } | null>(null);
  const api = useMemo<DlgCtx>(() => ({
    alert: (t, msg, icon = '⚠️') => new Promise((res) => setD({ t, msg, icon, confirm: false, ok: 'Entendido', res: () => res() })),
    // con «no» (acciones que borran) el botón elegido al abrir es el de No, para que Enter no borre por error
    confirm: (t, msg, ok = 'Sí, continuar', no?: string) => new Promise((res) => setD({ t, msg, icon: no ? '🗑️' : '❓', confirm: true, ok, no, res })),
  }), []);
  const close = (v: boolean) => { d?.res(v); setD(null); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && d) close(false); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); });
  return (
    <Dlg.Provider value={api}>
      {children}
      {d && (
        <div className="dlg" role="presentation">
          <div className="dlg-box" role="alertdialog" aria-modal="true">
            <div className="dlg-ic">{d.icon}</div><h3>{d.t}</h3><p>{d.msg}</p>
            <div className="act" style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn" autoFocus={!d.no} onClick={() => close(true)}>{d.ok}</button>
              {d.confirm && <button className="btn alt b3" autoFocus={!!d.no} onClick={() => close(false)}>{d.no || 'Cancelar'}</button>}
            </div>
          </div>
        </div>
      )}
    </Dlg.Provider>
  );
}
