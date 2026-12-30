import { useEffect, useState } from 'react';
import { useAuth, useCatalog, useDlg, useOnline, gradient } from '../lib/store';
import { fetchAll, rpc, subirImagen } from '../lib/api';
import { supabase } from '../lib/supabase';
import { PanelSync, fechaHora, NecesitaInternet } from '../components/EstadoRed';
import { allKeys, MODS, normMods, ROLES, SUBS, sameMods } from '../lib/perms';
import { esc, fechaDe, fmtD, hoy, horaDe, m, num } from '../lib/format';
import { brandHtml, printHtml } from '../lib/print';
import { anulaciones, constancia } from '../lib/reports';
import { manualesDoc, MANUALES, ROL_NOMBRES } from '../lib/manualesRoles';
import { Card, Html, Msg, Pgrid, Tabs, Tbl } from '../components/ui';
import { Icono } from '../components/Shell';
import { Respaldos } from './Respaldos';

const TABS = ['Datos de la empresa', 'Sucursales', 'Usuarios', 'Exportación de Productos', 'Respaldo y sin internet', 'Manuales', 'Anulación de recibos'];
export function Config() {
  const { hasSub } = useAuth(); const online = useOnline(); const ok = TABS.filter((t) => hasSub('Configuración', t)); const [tab, setTab] = useState(ok[0]); const t = ok.includes(tab) ? tab : ok[0];
  if (!ok.length) return <div className="card empty">Tu usuario no tiene opciones de configuración asignadas.</div>;
  return (
    <>
      {ok.includes('Manuales') && <div className="prow" style={{ marginBottom: 10 }}><button className="btn alt" onClick={() => setTab('Manuales')}>📘 Manuales</button></div>}
      <Tabs value={t} onChange={setTab} items={ok.map((k) => ({ k, t: k }))} />
      {!online && t !== 'Respaldo y sin internet' && t !== 'Manuales' ? <NecesitaInternet que={t} /> : <>
      {t === 'Datos de la empresa' && <Empresa />}{t === 'Sucursales' && <Sucursales />}{t === 'Usuarios' && <Usuarios />}{t === 'Exportación de Productos' && <Exportacion />}
      {t === 'Respaldo y sin internet' && <Respaldo />}{t === 'Manuales' && <Manuales />}{t === 'Anulación de recibos' && <Anulacion />}
      </>}
    </>
  );
}

function descargar(name: string, data: BlobPart, mime: string) {
  const u = URL.createObjectURL(new Blob([data], { type: mime })); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(u); }, 800);
}

/* ---------------------------- Datos de la empresa ---------------------------- */
function Empresa() {
  const { empresa, reloadEmpresa } = useAuth(); const dlg = useDlg();
  const [d, setD] = useState(empresa); const [edit, setEdit] = useState(false); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { if (!edit) setD(empresa); }, [empresa, edit]);
  const cols = d.colores?.length ? d.colores : ['#1f7a4d', '#c9def8'];
  const subir = async (file: File | undefined, k: 'logo_url' | 'fondo_url') => { if (!file) return; try { const u = await subirImagen(file, k === 'logo_url' ? 'logos' : 'fondos', k === 'logo_url' ? 400 : 1600); setD((x) => ({ ...x, [k]: u })); } catch (e: any) { dlg.alert('No se pudo subir la imagen', e.message); } };
  const guardar = async () => {
    if (!d.nombre.trim()) { setBad(true); return setMsg('Escribe el nombre de la empresa.'); }
    setBusy(true);
    try { await rpc('guardar_empresa', { p_nombre: d.nombre, p_slogan: d.slogan, p_logo_url: d.logo_url, p_fondo_url: d.fondo_url, p_colores: cols }); await reloadEmpresa(); setEdit(false); setMsg('Datos de la empresa guardados.'); setBad(false); }
    catch (e: any) { setBad(true); setMsg(e.message); } finally { setBusy(false); }
  };
  const setCol = (i: number, v: string) => setD({ ...d, colores: cols.map((c, k) => (k === i ? v : c)) });
  return (
    <Pgrid>
      <Card title="Datos de la empresa">
        <div className="frm">
          <label>Nombre de la empresa<input disabled={!edit} value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} /></label>
          <label>Slogan de la empresa<input disabled={!edit} value={d.slogan} onChange={(e) => setD({ ...d, slogan: e.target.value })} /></label>
          <label>Logo de la empresa<input type="file" accept="image/*" disabled={!edit} onChange={(e) => subir(e.target.files?.[0], 'logo_url')} /></label>
        </div>
        <div style={{ marginBottom: 10 }}>{d.logo_url ? <img src={d.logo_url} alt="Logo" style={{ height: 56, maxWidth: 180, objectFit: 'contain' }} /> : <span className="role">Sin logo</span>}</div>
        <label style={{ fontSize: 14, fontWeight: 600 }}>Imagen de fondo de pantalla<input type="file" accept="image/*" disabled={!edit} onChange={(e) => subir(e.target.files?.[0], 'fondo_url')} /></label>
        <div style={{ margin: '8px 0 10px' }}>{d.fondo_url ? <img src={d.fondo_url} alt="Fondo" style={{ width: '100%', maxWidth: 280, height: 110, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--line)' }} /> : <span className="role">Fondo original del sistema</span>}</div>
        {edit && d.fondo_url && <button className="btn alt" style={{ padding: '6px 14px', marginBottom: 12 }} onClick={() => setD({ ...d, fondo_url: '' })}>Quitar fondo</button>}
        <b style={{ fontSize: 14 }}>Colores corporativos</b>
        <div style={{ margin: '8px 0' }}>
          {cols.map((c, i) => <div className="crow" key={i}><input type="color" value={c} disabled={!edit} onChange={(e) => setCol(i, e.target.value)} /><span style={{ flex: 1, fontSize: 14 }}>{i === 0 ? 'Color principal' : i === 1 ? 'Color secundario' : 'Color adicional ' + (i + 1)}</span>{edit && i > 1 && <button className="btn alt" style={{ padding: '4px 10px' }} onClick={() => setD({ ...d, colores: cols.filter((_, k) => k !== i) })}>Quitar</button>}</div>)}
          {edit && <button className="btn alt" style={{ padding: '6px 12px' }} onClick={() => setD({ ...d, colores: [...cols, '#f0a35e'] })}>+ Agregar color</button>}
        </div>
        <div className="act"><button className="btn" disabled={!edit || busy} onClick={guardar}>Guardar</button><button className="btn alt b2" disabled={edit} onClick={() => { setEdit(true); setMsg(''); }}>Modificar</button><button className="btn alt b3" disabled={!edit} onClick={() => { setEdit(false); setD(empresa); setMsg(''); }}>Cancelar</button></div>
        <Msg text={msg} error={bad} />
      </Card>
      <div><Card title="Así se verá en cada página">
        <div style={{ marginTop: 10, paddingTop: 8, borderTop: '6px solid', borderImage: gradient(cols) }}><Html html={brandHtml(d)} /></div>
        <p className="role">El color principal se usa en botones y títulos; el secundario y los adicionales forman la franja superior.</p></Card></div>
    </Pgrid>
  );
}

/* ---------------------------- Usuarios ---------------------------- */
function ModTree({ mods, onChange }: { mods: string[]; onChange: (m: string[]) => void }) {
  const tog = (k: string, on: boolean) => {
    let a = [...mods];
    if (!k.includes('>')) { if (on) { if (!a.includes(k)) a.push(k); (SUBS[k] || []).forEach((s) => { if (!a.includes(k + '>' + s)) a.push(k + '>' + s); }); } else a = a.filter((x) => x !== k && !x.startsWith(k + '>')); }
    else { const mm = k.split('>')[0]; if (on) { if (!a.includes(k)) a.push(k); if (!a.includes(mm)) a.push(mm); } else { a = a.filter((x) => x !== k); if (!SUBS[mm].some((s) => a.includes(mm + '>' + s))) a = a.filter((x) => x !== mm); } }
    onChange(a);
  };
  const nm = MODS.filter((x) => mods.includes(x)).length;
  return (
    <details className="dd"><summary>Asignar módulos y submódulos ({nm} módulos)</summary>
      <div className="ddb"><div className="ddt"><button type="button" className="btn alt" onClick={() => onChange(allKeys())}>Marcar todo</button><button type="button" className="btn alt" onClick={() => onChange([])}>Quitar todo</button></div>
        {MODS.map((k) => (
          <div className="mod" key={k}>
            <label className="mrow"><input type="checkbox" checked={mods.includes(k)} onChange={(e) => tog(k, e.target.checked)} /><span className="ni"><Icono nombre={k} /></span><b>{k}</b></label>
            {(SUBS[k] || []).length > 0 && <div className="subs">{SUBS[k].map((s) => <label className="srow" key={s}><input type="checkbox" checked={mods.includes(k + '>' + s)} onChange={(e) => tog(k + '>' + s, e.target.checked)} /><span>{s}</span></label>)}</div>}
          </div>
        ))}
      </div>
    </details>
  );
}

function Usuarios() {
  const { me, reloadMe, sucursal, sucursales, verTodas } = useAuth(); const dlg = useDlg();
  const [suc, setSuc] = useState(sucursal?.id || ''); const nomS = (i: string) => sucursales.find((x) => x.id === i)?.nombre || '—';
  const [L, setL] = useState<any[]>([]); const [id, setId] = useState(''); const [correo, setCorreo] = useState(''); const [clave, setClave] = useState(''); const [clave2, setClave2] = useState(''); const [rol, setRol] = useState('Personalizado'); const [mods, setMods] = useState<string[]>([]); const [activo, setActivo] = useState(true);
  const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const ed = !!id;
  const cargar = async () => { let q: any = supabase.from('perfiles').select('id,correo,nombre,rol,activo,sucursal_id,perfil_accesos(clave)').order('correo'); if (!verTodas && me?.sucursal_id) q = q.eq('sucursal_id', me.sucursal_id); const { data } = await q; setL(data || []); };
  useEffect(() => { cargar(); }, []);
  const limpiar = () => { setId(''); setCorreo(''); setClave(''); setClave2(''); setRol('Personalizado'); setMods([]); setActivo(true); setSuc(sucursal?.id || ''); };
  const guardar = async () => {
    setBad(true); const e = correo.trim().toLowerCase(); const mm = normMods(mods);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return setMsg('Escribe un correo electrónico válido.');
    if ((!ed && !clave) || (clave && !/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9]{6}$/.test(clave))) return setMsg('La contraseña debe tener 6 caracteres, con letras y números.');
    if (!suc) return setMsg('Elige la sucursal del usuario.'); if (clave !== clave2) return setMsg('La confirmación no coincide con la contraseña.'); if (!mm.length) return setMsg('Asigna al menos un módulo.');
    const rl = ROLES.find((r) => r.r === rol); const rolv = rl && sameMods(rl.mods, mm) ? rl.r : 'Personalizado';
    try {
      if (ed) await rpc('admin_actualizar_usuario', { p_id: id, p_clave: clave, p_rol: rolv, p_claves: mm, p_activo: activo, p_sucursal_id: suc });
      else await rpc('admin_crear_usuario', { p_correo: e, p_clave: clave, p_rol: rolv, p_claves: mm, p_sucursal_id: suc });
      setMsg((ed ? 'Usuario modificado: ' : 'Usuario guardado: ') + e); setBad(false); if (id === me?.id) reloadMe(); limpiar(); cargar();
    } catch (er: any) { setMsg(er.message); dlg.alert('No se pudo guardar el usuario', er.message); }
  };
  const elegir = (u: any) => { setId(u.id); setCorreo(u.correo); setClave(''); setClave2(''); setRol(u.rol || 'Personalizado'); setMods((u.perfil_accesos || []).map((a: any) => a.clave)); setActivo(u.activo); setSuc(u.sucursal_id || ''); setMsg(''); window.scrollTo(0, 0); };
  const rolDesc = ROLES.find((r) => r.r === rol)?.d || 'Elige los módulos manualmente en la lista de abajo.';
  return (
    <Pgrid>
      <Card title={ed ? 'Modificar usuario' : 'Nuevo usuario'}>
        <div className="frm">
          <label>Usuario (correo electrónico)<input type="email" value={correo} readOnly={ed} className={ed ? 'ro' : ''} onChange={(e) => setCorreo(e.target.value)} /></label>
          <label>Sucursal donde trabaja<select value={suc} disabled={!verTodas} onChange={(e) => setSuc(e.target.value)}>{sucursales.filter((x) => x.activa || x.id === suc).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
          <label>Rol / cargo<select value={rol} onChange={(e) => { setRol(e.target.value); const r = ROLES.find((x) => x.r === e.target.value); if (r) setMods([...r.mods]); }}><option>Personalizado</option>{ROLES.map((r) => <option key={r.r}>{r.r}</option>)}</select></label>
          <div className="role" style={{ margin: '-4px 0 6px' }}>{rolDesc}</div>
          <label>Contraseña (6 caracteres, letras y números){ed ? ' – déjala vacía para no cambiarla' : ''}<input type="password" maxLength={6} value={clave} onChange={(e) => setClave(e.target.value)} /></label>
          <label>Confirmar contraseña<input type="password" maxLength={6} value={clave2} onChange={(e) => setClave2(e.target.value)} /></label>
        </div>
        <ModTree mods={mods} onChange={setMods} />
        {ed && <label className="srow" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0 10px' }}><input type="checkbox" style={{ width: 24, height: 24, minHeight: 0 }} checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Usuario activo (puede entrar al sistema)</label>}
        <div className="act"><button className="btn" onClick={guardar}>Guardar</button><button className="btn alt b2" disabled={!ed} onClick={guardar}>Modificar</button><button className="btn alt b3" onClick={() => { limpiar(); setMsg(''); }}>Cancelar</button></div>
        <Msg text={msg} error={bad} />
        <p className="role">Si un usuario olvida su contraseña, puede pedir un correo de recuperación desde la pantalla de inicio de sesión.</p>
      </Card>
      <div><Tbl list={L} empty="Cargando usuarios…" cols={[
        { h: 'Usuario', r: (u) => u.correo }, { h: 'Sucursal', r: (u) => nomS(u.sucursal_id) }, { h: 'Rol', r: (u) => u.rol }, { h: 'Acceso', r: (u) => MODS.filter((k) => (u.perfil_accesos || []).some((a: any) => a.clave === k)).length + ' de ' + MODS.length + ' módulos' },
        { h: 'Estado', r: (u) => (u.activo ? 'Activo' : <span className="low">Inactivo</span>) }, { h: '', r: (u) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(u)}>Elegir</button> }]} /></div>
    </Pgrid>
  );
}

/* ---------------------------- Sucursales ---------------------------- */
function Sucursales() {
  const { sucursales, reloadSucursales } = useAuth(); const dlg = useDlg();
  const [id, setId] = useState(''); const [codigo, setCodigo] = useState(''); const [nombre, setNombre] = useState(''); const [dir, setDir] = useState(''); const [tel, setTel] = useState(''); const [activa, setActiva] = useState(true);
  const { empresa } = useAuth(); const [fondo, setFondo] = useState(''); const [propios, setPropios] = useState(false); const [cols, setCols] = useState<string[]>(['#1f7a4d', '#c9def8']);
  const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false); const ed = !!id;
  const limpiar = () => { setId(''); setCodigo(''); setNombre(''); setDir(''); setTel(''); setActiva(true); setFondo(''); setPropios(false); setCols(empresa.colores?.slice(0, 2) || ['#1f7a4d', '#c9def8']); };
  const subirFondo = async (f?: File) => { if (!f) return; try { setFondo(await subirImagen(f, 'fondos', 1600)); } catch (e: any) { dlg.alert('No se pudo subir la imagen', e.message); } };
  const guardar = async () => {
    setBad(true);
    if (!codigo.trim()) return setMsg('Escribe el código de la sucursal (por ejemplo S02).'); if (!nombre.trim()) return setMsg('Escribe el nombre de la sucursal.');
    setBusy(true);
    try {
      await rpc('guardar_sucursal', { p_id: id || null, p_codigo: codigo, p_nombre: nombre, p_direccion: dir, p_telefono: tel, p_activa: activa, p_fondo_url: fondo, p_colores: propios ? cols : null });
      await reloadSucursales(); setMsg((ed ? 'Sucursal modificada: ' : 'Sucursal creada: ') + nombre.trim()); setBad(false); limpiar();
    } catch (e: any) { setMsg(e.message); dlg.alert('No se pudo guardar la sucursal', e.message); } finally { setBusy(false); }
  };
  const elegir = (s: any) => { setId(s.id); setCodigo(s.codigo); setNombre(s.nombre); setDir(s.direccion || ''); setTel(s.telefono || ''); setActiva(s.activa); setFondo(s.fondo_url || ''); setPropios(!!s.colores?.length); setCols(s.colores?.length ? s.colores.slice(0, 2) : empresa.colores?.slice(0, 2) || ['#1f7a4d', '#c9def8']); setMsg(''); window.scrollTo(0, 0); };
  return (
    <Pgrid>
      <Card title={ed ? 'Modificar sucursal' : 'Nueva sucursal'}>
        <div className="frm">
          <label>Código (corto, por ejemplo S02)<input value={codigo} maxLength={12} onChange={(e) => setCodigo(e.target.value)} /></label>
          <label>Nombre de la sucursal<input value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} /></label>
          <label>Dirección (opcional)<input value={dir} maxLength={120} onChange={(e) => setDir(e.target.value)} /></label>
          <label>Teléfono (opcional)<input value={tel} maxLength={30} onChange={(e) => setTel(e.target.value)} /></label>
        </div>
        <b style={{ display: 'block', margin: '10px 0 4px' }}>Imagen y colores de esta sucursal</b>
        <p className="role" style={{ margin: '0 0 8px' }}>Así se distingue en qué sucursal se está trabajando: al entrar a ella, la pantalla cambia de fondo y de colores.</p>
        <label style={{ fontSize: 14, fontWeight: 600 }}>Imagen de fondo de pantalla<input type="file" accept="image/*" onChange={(e) => { subirFondo(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {fondo ? <div style={{ margin: '6px 0' }}><img src={fondo} alt="Fondo de la sucursal" style={{ width: '100%', maxHeight: 110, objectFit: 'cover', borderRadius: 10 }} /><button className="btn alt" style={{ padding: '4px 12px', marginTop: 6 }} onClick={() => setFondo('')}>Quitar imagen (usar la de la empresa)</button></div> : <p className="role">Sin imagen propia: se usa la de la empresa.</p>}
        <label className="srow" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0' }}><input type="checkbox" style={{ width: 24, height: 24, minHeight: 0 }} checked={propios} onChange={(e) => setPropios(e.target.checked)} /> Usar colores corporativos propios de esta sucursal</label>
        {propios && <div>{cols.map((c, i) => <div className="crow" key={i}><input type="color" value={c} onChange={(e) => setCols(cols.map((x, k) => (k === i ? e.target.value : x)))} /><span style={{ flex: 1, fontSize: 14 }}>{i === 0 ? 'Color principal' : 'Color secundario'}</span></div>)}</div>}
        {ed && <label className="srow" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0 10px' }}><input type="checkbox" style={{ width: 24, height: 24, minHeight: 0 }} checked={activa} onChange={(e) => setActiva(e.target.checked)} /> Sucursal activa (se puede vender y comprar en ella)</label>}
        <div className="act"><button className="btn" disabled={busy} onClick={guardar}>{ed ? 'Guardar cambios' : 'Crear sucursal'}</button><button className="btn alt b3" onClick={() => { limpiar(); setMsg(''); }}>Cancelar</button></div>
        <Msg text={msg} error={bad} />
        <p className="role">Cada sucursal tiene su propio stock, caja, clientes y reportes. El catálogo de productos y los precios son comunes. Después de crearla, registra sus usuarios en la pestaña Usuarios y su mercadería con Compras o Traspasos.</p>
      </Card>
      <div><Tbl list={sucursales} empty="Cargando sucursales…" cols={[
        { h: 'Código', r: (s) => s.codigo }, { h: 'Sucursal', r: (s) => s.nombre }, { h: 'Dirección', r: (s) => s.direccion || '—' }, { h: 'Teléfono', r: (s) => s.telefono || '—' },
        { h: 'Colores', r: (s) => <span style={{ display: 'inline-flex', gap: 4 }}>{(s.colores?.length ? s.colores : empresa.colores).slice(0, 2).map((c, i) => <i key={i} style={{ width: 18, height: 18, borderRadius: 5, background: c, border: '1px solid rgba(0,0,0,.25)', display: 'inline-block' }} />)}{!s.colores?.length && <small style={{ marginLeft: 4 }}>empresa</small>}</span> },
        { h: 'Estado', r: (s) => (s.activa ? 'Activa' : <span className="low">Inactiva</span>) }, { h: '', r: (s) => <button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => elegir(s)}>Elegir</button> }]} /></div>
    </Pgrid>
  );
}

/* ---------------------------- Exportación de Productos ---------------------------- */
const norm = (t: any) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function parseCSV(t: string): string[][] {
  t = t.replace(/^\ufeff/, ''); const first = t.split(/\r?\n/)[0] || ''; const nc = first.split(';').length, nm = first.split(',').length; const del = nc > 1 && nc >= nm ? ';' : first.split('\t').length > 1 ? '\t' : ',';
  const rows: string[][] = []; let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === del) { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur !== '' || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
  return rows;
}
function parseX(rows: any[][], existentes: Set<string>) {
  const hd = (rows[0] || []).map(norm); const ix: any = { c: -1, n: -1, p: -1, k: -1, m: -1, s: -1, t: -1, cb: -1 };
  hd.forEach((t, i) => { if (t === 'codigo') ix.c = i; else if (t === 'descripcion' || t === 'producto' || t === 'nombre') ix.n = i; else if (t === 'precio de venta' || t === 'precio') ix.p = i; else if (t === 'precio de compra' || t === 'precio compra' || t === 'costo' || t === 'costo unitario' || t === 'precio de costo') ix.k = i; else if (t === 'stock minimo' || t === 'minimo') ix.m = i; else if (t === 'stock inicial' || t === 'stock' || t === 'existencia') ix.s = i; else if (t === 'tamano') ix.t = i; else if (t === 'codigo de barras' || t === 'codigo paralelo') ix.cb = i; });
  if (ix.c < 0 || ix.n < 0 || ix.p < 0) return { fatal: 'No se encontraron las columnas Código, Descripción y Precio de venta. Usa el formato descargado.' } as any;
  const g = (w: any[], i: number) => (i < 0 || w[i] == null ? '' : String(w[i]).trim()); const seen: any = {}; const add: any[] = [], upd: any[] = [], err: any[] = [];
  for (let r = 1; r < rows.length; r++) {
    const w = rows[r]; const c = g(w, ix.c), n = g(w, ix.n), pv = g(w, ix.p); if (!c && !n && !pv) continue; const p = num(pv);
    const kv = g(w, ix.k), k = kv === '' ? 0 : num(kv);
    const er = !c ? 'Falta el código.' : !n ? 'Falta la descripción.' : !p ? 'Precio de venta inválido.' : kv !== '' && !(k >= 0 && k < 1e9) ? 'Precio de compra inválido.' : seen[c] ? 'Código repetido en el archivo.' : '';
    if (er) { err.push({ f: r + 1, c, e: er }); continue; } seen[c] = 1;
    (existentes.has(c) ? upd : add).push({ codigo: c, descripcion: n, precio: p, precio_compra: kv === '' ? '' : String(Math.round(k * 10000) / 10000), stock_minimo: g(w, ix.m) === '' ? '' : String(Math.round(num(g(w, ix.m)))), stock_inicial: g(w, ix.s) === '' ? '' : String(Math.round(num(g(w, ix.s)))), tamano: g(w, ix.t), codigo_barras: g(w, ix.cb) });
  }
  return { add, upd, err };
}
const CAB = ['Código', 'Descripción', 'Precio de venta', 'Precio de compra', 'Stock mínimo', 'Stock inicial', 'Tamaño', 'Código de barras'];

function Exportacion() {
  const { productos, reload } = useCatalog(); const dlg = useDlg(); const on = useOnline();
  const [r, setR] = useState<any>(null); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false);
  const bajar = async (datos: boolean) => {
    const rows: any[][] = [CAB]; if (datos) productos.forEach((p) => rows.push([p.codigo, p.descripcion, p.precio_venta, (p.ultimo_costo && p.ultimo_costo > 0 ? p.ultimo_costo : p.costo_promedio) || '', p.stock_minimo, p.stock, p.tamano, p.codigo_barras || '']));
    const base = datos ? 'productos_' + hoy() : 'formato_productos';
    try {
      const X = await import('xlsx'); const wb = X.utils.book_new(); const ws = X.utils.aoa_to_sheet(rows); (ws as any)['!cols'] = [{ wch: 14 }, { wch: 40 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 20 }]; X.utils.book_append_sheet(wb, ws, 'Productos');
      if (!datos) X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Instrucciones'], ['1. Llena una fila por producto en la hoja Productos.'], ['2. Código, Descripción y Precio de venta son obligatorios.'], ['3. Precio de compra = lo que te costó cada unidad (sirve para calcular la ganancia). Stock mínimo vacío = 5. Stock inicial vacío = 0.'], ['4. Si el código ya existe, se actualizan su descripción, precios, tamaño y stock mínimo. Su stock no cambia.'], ['5. No cambies los títulos de las columnas.']]), 'Instrucciones');
      descargar(base + '.xlsx', X.write(wb, { bookType: 'xlsx', type: 'array' }), 'application/octet-stream'); setMsg('Archivo guardado: ' + base + '.xlsx'); setBad(false);
    } catch { descargar(base + '.csv', '\ufeff' + rows.map((x) => x.map((v) => (/[;"\n\r]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v)).join(';')).join('\r\n'), 'text/csv;charset=utf-8'); setMsg('Archivo guardado: ' + base + '.csv (se guardó como CSV, que Excel abre normal)'); setBad(false); }
  };
  const subir = async (f?: File) => {
    if (!f) return; if (!/\.(xlsx|csv)$/i.test(f.name)) { setBad(true); return setMsg('Usa un archivo .xlsx o .csv (el formato que descargaste aquí).'); } if (f.size > 5e6) { setBad(true); return setMsg('El archivo es muy grande (máximo 5 MB).'); }
    try {
      let rows: any[][];
      if (/\.csv$/i.test(f.name)) rows = parseCSV(await f.text());
      else { const X = await import('xlsx'); const wb = X.read(await f.arrayBuffer(), { type: 'array' }); const sn = wb.SheetNames.includes('Productos') ? 'Productos' : wb.SheetNames[0]; rows = X.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '' }) as any[][]; }
      if (rows.length > 5001) { setR(null); setBad(true); return setMsg('El archivo tiene demasiadas filas (máximo 5000 por carga).'); }
      const p = parseX(rows, new Set(productos.map((x) => x.codigo)));
      if (p.fatal) { setR(null); setBad(true); return setMsg(p.fatal); }
      setR(p); setMsg(p.add.length + p.upd.length + p.err.length ? '' : 'El archivo no tiene filas con datos.'); setBad(!!(!p.add.length && !p.upd.length && !p.err.length));
    } catch { setR(null); setBad(true); setMsg('No se pudo leer el archivo. Usa un .xlsx o .csv válido.'); }
  };
  const importar = async () => {
    if (!r || !on) return; const filas = [...r.add, ...r.upd];
    try { const res = await rpc('importar_productos', { p_filas: filas }); setMsg('Importados: ' + res.nuevos + ' nuevos y ' + res.actualizados + ' actualizados.'); setBad(false); setR(null); await reload(); }
    catch (e: any) { setBad(true); setMsg(e.message); dlg.alert('No se pudo importar', e.message); }
  };
  const t = r ? r.add.length + r.upd.length : 0;
  return (
    <Pgrid>
      <Card title="Exportación de Productos">
        <p className="role" style={{ margin: '6px 0 10px' }}>Descarga el formato, llénalo y súbelo para cargar o actualizar productos. Se realiza una sola vez, al parametrizar el sistema.</p>
        <div className="prow" style={{ marginBottom: 8 }}><button className="btn alt" onClick={() => bajar(false)}>Descargar formato</button><button className="btn alt" onClick={() => bajar(true)}>Exportar actuales</button></div>
        <label style={{ fontSize: 13, color: 'var(--mut)' }}>Subir archivo Excel<input type="file" accept=".xlsx,.csv" onChange={(e) => { subir(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {r && <>
          <div className="sum" style={{ fontSize: 14, fontWeight: 500 }}>{r.add.length} nuevos · {r.upd.length} por actualizar · {r.err.length} con errores</div>
          {r.err.length > 0 && <div style={{ fontSize: 13, color: 'var(--bad)', maxHeight: 120, overflow: 'auto' }}>{r.err.slice(0, 30).map((e: any, i: number) => <div key={i}>Fila {e.f}{e.c ? ' (' + e.c + ')' : ''}: {e.e}</div>)}</div>}
          <div className="prow" style={{ marginTop: 10 }}><button className="btn" disabled={!t || !on} onClick={importar}>Importar {t} productos</button><button className="btn alt" onClick={() => { setR(null); setMsg(''); }}>Descartar</button></div>
          {!on && <div className="role">Necesitas internet para importar.</div>}</>}
        <Msg text={msg} error={bad} />
      </Card>
      <Card title="¿Cuándo se usa?">
        <p>La <b>Exportación de Productos</b> se realiza <b>una sola vez</b>, al parametrizar el sistema, para cargar tu base de productos desde Excel.</p>
        <ol style={{ paddingLeft: 20 }}><li>Pulsa <b>Descargar formato</b>.</li><li>Llena una fila por producto: código, descripción, precio de venta, precio de compra, stock mínimo, stock inicial, tamaño y código de barras del envoltorio.</li><li>Pulsa <b>Subir archivo Excel</b> y revisa el resumen.</li><li>Pulsa <b>Importar</b>.</li></ol>
        <p className="role">Después, los productos se crean y modifican desde el módulo Productos.</p>
      </Card>
    </Pgrid>
  );
}

/* ---------------------------- Respaldo y sin internet ---------------------------- */
function Respaldo() {
  return (
    <Pgrid>
      <div>
        <Card title="Estado de la conexión y de la sincronización"><PanelSync /></Card>
        <div style={{ marginTop: 14 }}><Respaldos /></div>
      </div>
      <div>
        <Card title="Registro de lo que llegó al servidor"><RegistroSync /></Card>
        <Card title="Instalar como aplicación" style={{ marginTop: 14 }}>
          <ol style={{ paddingLeft: 20, margin: '6px 0 0' }}><li>En el celular (Chrome): menú ⋮ → <b>Instalar aplicación</b> o <b>Agregar a la pantalla principal</b>.</li><li>En la computadora (Chrome o Edge): el ícono de instalar en la barra de direcciones.</li><li>Así el sistema abre desde un ícono y sigue funcionando aunque se vaya el internet.</li><li>Abre el sistema <b>una vez con internet</b> en cada equipo: así se guarda todo lo necesario para trabajar sin conexión.</li></ol>
        </Card>
      </div>
    </Pgrid>
  );
}

function RegistroSync() {
  const { hasSub } = useAuth(); const [L, setL] = useState<any[] | null>(null);
  useEffect(() => { (async () => { try { const { data, error } = await supabase.from('sync_log').select('op_id,dispositivo,etiqueta,creada_cliente,recibida,resultado,detalle').order('recibida', { ascending: false }).limit(40); if (error) throw error; setL(data || []); } catch { setL([]); } })(); }, []);
  if (!hasSub('Configuración', 'Respaldo y sin internet')) return null;
  if (L === null) return <p className="role">Cargando…</p>;
  return <Tbl list={L} empty="Todavía no hay registros (o no hay internet para verlos)." cols={[
    { h: 'Qué', r: (o) => o.etiqueta }, { h: 'Equipo', r: (o) => o.dispositivo }, { h: 'Hecha', r: (o) => fechaHora(new Date(o.creada_cliente).getTime()) },
    { h: 'Llegó', r: (o) => fechaHora(new Date(o.recibida).getTime()) }, { h: 'Resultado', r: (o) => (o.resultado === 'recibido' ? 'Aceptada' : o.resultado === 'conflicto' ? 'Conflicto' : 'Rechazada') }]} />;
}

/* ---------------------------- Manuales ---------------------------- */
function Manuales() {
  const [man, setMan] = useState<string[]>(MANUALES.map((x) => x.k)); const [rol, setRol] = useState<string[]>([...ROL_NOMBRES]);
  const tog = (a: string[], f: (v: string[]) => void, k: string) => f(a.includes(k) ? a.filter((x) => x !== k) : [...a, k]);
  const ok = man.length > 0 && rol.length > 0; const h = ok ? manualesDoc(man, rol) : '';
  const ck = (on: boolean, t: string, f: () => void) => <label className="srow" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0' }}><input type="checkbox" style={{ width: 24, height: 24, minHeight: 0 }} checked={on} onChange={f} /> {t}</label>;
  return (
    <Pgrid>
      <Card title="Manuales">
        <p className="role" style={{ marginTop: 0 }}>Elige qué manuales y de qué roles. Al imprimir, escoge «Guardar como PDF» como impresora.</p>
        <strong>Manuales</strong>
        {MANUALES.map((x) => ck(man.includes(x.k), x.t, () => tog(man, setMan, x.k)))}
        <strong style={{ display: 'block', marginTop: 10 }}>Roles</strong>
        {ROL_NOMBRES.map((r) => ck(rol.includes(r), r, () => tog(rol, setRol, r)))}
        <div className="act" style={{ marginTop: 10 }}>
          <button className="btn alt" onClick={() => { setMan(MANUALES.map((x) => x.k)); setRol([...ROL_NOMBRES]); }}>Todos en conjunto</button>
          <button className="btn alt b2" onClick={() => { setMan([]); setRol([]); }}>Quitar todo</button>
        </div>
      </Card>
      <div>
        {ok ? <Card><Html html={h} /></Card> : <div className="card empty">Elige al menos un manual y un rol.</div>}
        <div className="prow" style={{ marginTop: 14 }}><button className="btn" disabled={!ok} onClick={() => printHtml(h)}>🖨️ Imprimir / guardar en PDF</button></div>
      </div>
    </Pgrid>
  );
}

/* ---------------------------- Anulación de recibos ---------------------------- */
const JUST = ['Error de digitación', 'Producto equivocado', 'Cliente desistió de la compra', 'Error en la forma de pago', 'Cobro duplicado', 'Otro motivo autorizado'];
function Anulacion() {
  const { reload } = useCatalog(); const dlg = useDlg();
  const [num_, setNum] = useState(''); const [mot, setMot] = useState(''); const [rec, setRec] = useState<any>(null); const [an, setAn] = useState<any>(null); const [res, setRes] = useState('');
  const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [lista, setLista] = useState(''); const n = parseInt(num_.replace(/\D/g, '') || '0', 10);
  const listar = async () => { try { setLista(await anulaciones()); } catch { setLista(''); } };
  useEffect(() => { listar(); }, []);
  useEffect(() => {
    setRec(null); setAn(null); setRes(''); if (!n) return;
    const t = setTimeout(async () => {
      const { data: r } = await supabase.from('recibos').select('id,numero,fecha_hora,estado,total,recibo_items(descripcion,cantidad,precio_unitario)').eq('numero', n).maybeSingle();
      if (!r) return setRes('No existe ese recibo.'); setRec(r);
      if (r.estado === 'anulado') { const { data: a } = await supabase.from('anulaciones').select('*').eq('recibo_id', r.id).maybeSingle(); setAn(a); }
    }, 300);
    return () => clearTimeout(t);
  }, [num_]);
  const aviso = (t: string, e = true) => { setMsg(t); setBad(e); };
  const guardar = async () => {
    if (!rec) return aviso('Escribe un número de recibo que exista.'); if (!mot) return aviso('Elige la justificación de la anulación.'); if (rec.estado === 'anulado') return aviso('Ese recibo ya está anulado. Usa Modificar para cambiar la justificación.');
    if (!(await dlg.confirm('Anular recibo ' + String(n).padStart(6, '0'), 'El stock volverá al inventario y el recibo saldrá del arqueo. Esta acción no se puede deshacer. ¿Continuar?'))) return;
    try { await rpc('anular_recibo', { p_numero: n, p_justificacion: mot }); aviso('Recibo ' + String(n).padStart(6, '0') + ' anulado. El stock volvió al inventario y se descontó del arqueo.', false); setNum(''); setMot(''); reload(); listar(); }
    catch (e: any) { aviso(e.message); dlg.alert('No se pudo anular', e.message); }
  };
  const modificar = async () => {
    if (!rec || rec.estado !== 'anulado') return aviso('Ese recibo no está anulado.'); if (!mot) return aviso('Elige la nueva justificación.');
    try { await rpc('modificar_anulacion', { p_numero: n, p_justificacion: mot }); aviso('Justificación modificada.', false); listar(); setNum(''); setMot(''); } catch (e: any) { aviso(e.message); }
  };
  const imprimir = async () => { const h = await constancia(n); if (!h) return aviso('Primero anula el recibo para imprimir su constancia.'); printHtml(h); };
  const total = rec ? (rec.recibo_items || []).reduce((s: number, i: any) => s + i.cantidad * i.precio_unitario, 0) : 0;
  return (
    <Pgrid>
      <Card title="Anulación de recibos">
        <div className="frm"><label>Número de recibo<input inputMode="numeric" value={num_} onChange={(e) => setNum(e.target.value)} /></label></div>
        <div className="sum" style={{ fontSize: 14, fontWeight: 500 }}>
          {!n ? 'Escribe el número de recibo.' : res ? <span className="bad">{res}</span> : !rec ? 'Buscando…' : rec.estado === 'anulado' && an ? <><b className="low">Recibo {String(n).padStart(6, '0')} ANULADO</b><br />{fmtD(fechaDe(an.fecha_hora))} {horaDe(an.fecha_hora)}<br />Justificación: {an.justificacion}<br />Total anulado: {m(an.monto)}</> :
            <><b>Recibo {String(n).padStart(6, '0')}</b> · {horaDe(rec.fecha_hora)} · {fmtD(fechaDe(rec.fecha_hora))}<br />{(rec.recibo_items || []).map((i: any, k: number) => <div key={k}>{i.cantidad} × {i.descripcion} ({m(i.precio_unitario)})</div>)}<b>Total: {m(total)}</b></>}
        </div>
        <div className="frm"><label>Observación (justificación de la anulación)<select value={mot} onChange={(e) => setMot(e.target.value)}><option value="">Elegir justificación</option>{JUST.map((j) => <option key={j}>{j}</option>)}</select></label></div>
        <div className="act"><button className="btn" onClick={guardar}>Guardar</button><button className="btn alt b2" onClick={modificar}>Modificar</button><button className="btn alt b3" onClick={() => { setNum(''); setMot(''); setMsg(''); }}>Cancelar</button><button className="btn alt" onClick={imprimir}>🖨️ Imprimir</button></div>
        <Msg text={msg} error={bad} />
      </Card>
      <div><Card><Html html={lista || '<p class="role">Cargando…</p>'} /></Card><div className="prow" style={{ marginTop: 14 }}><button className="btn" onClick={() => lista && printHtml(lista)}>🖨️ Imprimir lista de anulaciones</button></div></div>
    </Pgrid>
  );
}
export { esc };
