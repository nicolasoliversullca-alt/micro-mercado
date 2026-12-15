import { useEffect, useState } from 'react';
import { useAuth, useDlg, gradient, tema as temaDe, useOnline } from '../lib/store';
import { ICONOS } from '../lib/icons';
import { HC, HD, MODS } from '../lib/perms';
import { brandHtml } from '../lib/print';
import { EstadoRed } from './EstadoRed';
import { Html } from './ui';

export const Icono = ({ nombre, cls = '' }: { nombre: string; cls?: string }) => (ICONOS[nombre] ? <img className={'ic ' + cls} src={ICONOS[nombre]} alt="" aria-hidden /> : <span>📦</span>);

export function Header({ mod, onMenu }: { mod: string; onMenu: () => void }) {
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
