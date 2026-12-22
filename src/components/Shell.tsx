import { useEffect, useState } from 'react';
import { useAuth, useCatalog, useDlg, gradient, tema as temaDe, useOnline } from '../lib/store';
import { ICONOS } from '../lib/icons';
import { HC, HD, MODS } from '../lib/perms';
import { brandHtml } from '../lib/print';
import { EstadoRed } from './EstadoRed';
import { Html } from './ui';

export const Icono = ({ nombre, cls = '' }: { nombre: string; cls?: string }) => (ICONOS[nombre] ? <img className={'ic ' + cls} src={ICONOS[nombre]} alt="" aria-hidden /> : <span>📦</span>);

export function Header({ mod, onMenu, go }: { mod: string; onMenu: () => void; go: (m: string) => void }) {
  const { me, empresa, sucursal, sucursales, verTodas, setSucursal } = useAuth(); const online = useOnline();
  const dlg = useDlg();
  const cambiar = async (id: string) => { if (id === sucursal?.id) return; const n = sucursales.find((x) => x.id === id)?.nombre; if (await dlg.confirm('Cambiar de sucursal', 'Vas a trabajar en la sucursal ' + n + '. Las ventas, compras y reportes serán de esa sucursal.', 'Sí, cambiar')) setSucursal(id); };
  const [tema, setTema] = useState<string>(() => localStorage.getItem('tema') || '');
  useEffect(() => { if (tema) document.documentElement.dataset.theme = tema; else delete document.documentElement.dataset.theme; localStorage.setItem('tema', tema); }, [tema]);
  return (
    <>
      <header style={{ borderTop: '6px solid', borderImage: gradient(temaDe(empresa, sucursal).colores), paddingTop: 8 }}>
        <button id="menuBtn" aria-label="Abrir menú" onClick={onMenu}>☰</button>
        <div id="brand" style={{ flex: 1 }}><Html html={brandHtml(empresa)} /></div>
        <button id="themeBtn" aria-label="Cambiar tema" title="Tema" onClick={() => setTema(tema === 'dark' ? 'light' : tema === 'light' ? '' : 'dark')}>🌓</button>
        <Notificaciones go={go} />
        <EstadoRed />
        <span className="role top" id="ses">Sesión: {me?.nombre}{me?.rol ? ' (' + me.rol + ')' : ''}</span>
        {sucursal && (verTodas && sucursales.filter((x) => x.activa).length > 1
          ? <label className="role top" id="sucsel" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🏬 Sucursal
              <select aria-label="Sucursal de trabajo" value={sucursal.id} onChange={(e) => cambiar(e.target.value)} style={{ padding: '4px 8px', borderRadius: 8 }}>
                {sucursales.filter((x) => x.activa).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select></label>
          : <span className="role top" id="sucname">🏬 {sucursal.nombre}</span>)}
        <div id="modname"><Icono nombre={mod} /> {mod}</div>
      </header>
      {!online && <div className="offbar">🟠 <b>Sin internet.</b> Puedes seguir vendiendo: se guarda en este equipo y se envía cuando vuelva la conexión.</div>}
    </>
  );
}

export function Drawer({ open, mod, go, onClose }: { open: boolean; mod: string; go: (m: string) => void; onClose: () => void }) {
  const { me, empresa, hasMod, sucursal } = useAuth();
  const items = ['Inicio', ...MODS.filter(hasMod)];
  return (
    <>
      <div id="scrim" className={open ? 'open' : ''} onClick={onClose} />
      <aside id="drawer" className={open ? 'open' : ''} aria-label="Menú de módulos">
        <h2 id="dname">{empresa.nombre}</h2>
        <nav>{items.map((t) => <button key={t} aria-current={t === mod ? 'page' : undefined} onClick={() => { go(t); onClose(); }}><span className="ni"><Icono nombre={t} /></span>{t}</button>)}</nav>
        <div id="dsess" className="role" style={{ margin: '14px 4px 6px' }}>👤 {me?.nombre}{me?.rol ? ' (' + me.rol + ')' : ''} · {me?.correo}{sucursal ? <><br />🏬 {sucursal.nombre}</> : null}</div>
        <button className="swbtn" onClick={() => { go('Cambiar usuario'); onClose(); }}><span className="ni"><Icono nombre="Cambiar usuario" /></span> Cambiar usuario</button>
      </aside>
    </>
  );
}

export function Home({ go }: { go: (m: string) => void }) {
  const { hasMod } = useAuth();
  const items = [...MODS.filter(hasMod), 'Cambiar usuario'];
  return (
    <div className="home">
      {items.map((t) => (
        <button key={t} style={{ background: HC[t] }} onClick={() => go(t)}><i><Icono nombre={t} /></i><span>{t}</span><small>{HD[t]}</small></button>
      ))}
    </div>
  );
}

/** Campanita de notificaciones: por ahora, productos con stock en negativo en la sucursal de trabajo. */
export function Notificaciones({ go }: { go: (m: string) => void }) {
  const { hasMod } = useAuth(); const { productos } = useCatalog(); const [abierto, setAbierto] = useState(false);
  const ve = hasMod('Inventario') || hasMod('Compras') || hasMod('Productos');
  if (!ve) return null;
  const neg = productos.filter((p) => p.stock < 0).sort((a, b) => a.stock - b.stock); const n = neg.length;
  const ir = (m: string) => { setAbierto(false); if (hasMod(m)) go(m); };
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button id="bell" className={'net ' + (n ? 'azul' : 'verde')} aria-expanded={abierto} aria-label={n ? n + ' notificaciones. Toca para verlas.' : 'Sin notificaciones'} title="Notificaciones" onClick={() => setAbierto(!abierto)}>
        🔔{n ? ' ' + n : ''}
      </button>
      {abierto && (
        <div className="card" role="dialog" aria-label="Notificaciones" style={{ position: 'absolute', right: 0, top: '110%', width: 'min(92vw, 420px)', zIndex: 61, maxHeight: '75vh', overflow: 'auto', textAlign: 'left' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ fontWeight: 800 }}>Notificaciones</span><button className="btn alt" style={{ padding: '4px 12px' }} onClick={() => setAbierto(false)}>Cerrar</button></div>
          {!n ? <p className="role">No hay avisos. Todo el stock está en cero o más.</p> : (
            <>
              <p style={{ margin: '10px 0 6px' }}><b>Stock negativo ({n})</b></p>
              <p className="role" style={{ marginTop: 0 }}>Se vendió más de lo que el sistema tenía registrado. Se corrige solo al registrar la compra o el traspaso de esa mercadería.</p>
              <div>{neg.slice(0, 100).map((p) => (
                <div key={p.id} className="item" style={{ padding: '6px 0' }}><div>{p.descripcion}<small>Código {p.codigo}</small></div><b className="low">{p.stock}</b></div>
              ))}{n > 100 && <p className="role">… y {n - 100} más.</p>}</div>
              {hasMod('Compras') && <button className="btn" style={{ marginTop: 10 }} onClick={() => ir('Compras')}>Registrar compra</button>}
            </>
          )}
        </div>
      )}
    </span>
  );
}
