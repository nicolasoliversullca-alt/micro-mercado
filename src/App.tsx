import { useState } from 'react';
import { AuthProvider, CatalogProvider, DialogProvider, useAuth, useOnline } from './lib/store';
import { NecesitaInternet } from './components/EstadoRed';
import { configured } from './lib/supabase';
import { Login, Recovery, SinConfigurar } from './components/Login';
import { Drawer, Header, Home } from './components/Shell';
import { PuntoDeVenta } from './modules/POS';
import { Productos } from './modules/Productos';
import { Inventario } from './modules/Inventario';
import { Clientes } from './modules/Clientes';
import { Proveedores } from './modules/Proveedores';
import { Caja } from './modules/Caja';
import { Compras } from './modules/Compras';
import { Reportes } from './modules/Reportes';
import { Config } from './modules/Config';
import { useAutoRespaldo } from './modules/Respaldos';

function BannerSucursal() {
  const { sucursal } = useAuth(); if (!sucursal) return null;
  return <div id="sucban" role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: 'var(--acc)', color: 'var(--acc-ink)', borderRadius: 14, padding: '10px 16px', marginBottom: 14, fontWeight: 800, fontSize: 18, boxShadow: '0 2px 8px rgba(0,0,0,.25)' }}><span style={{ fontSize: 22 }}>🏬</span><span>Trabajando en: {sucursal.nombre}</span>{sucursal.direccion ? <span style={{ fontWeight: 500, fontSize: 14, opacity: 0.9 }}>· {sucursal.direccion}</span> : null}</div>;
}

function Main() {
  const { hasMod, signOut } = useAuth(); const online = useOnline(); useAutoRespaldo();
  const [mod, setMod] = useState('Inicio'); const [menu, setMenu] = useState(false);
  const go = (m: string) => { if (m === 'Cambiar usuario') { signOut(); return; } setMod(m); window.scrollTo(0, 0); };
  const actual = mod === 'Inicio' || hasMod(mod) ? mod : 'Inicio';
  const vista = { 'Punto de venta': <PuntoDeVenta />, Productos: <Productos />, Inventario: <Inventario />, Clientes: <Clientes />, Compras: <Compras />, Proveedores: <Proveedores />, Caja: <Caja />, Reportes: <Reportes />, Configuración: <Config /> } as Record<string, JSX.Element>;
  return (
    <div className="app">
      <Header mod={actual} onMenu={() => setMenu(true)} go={go} />
      <Drawer open={menu} mod={actual} go={go} onClose={() => setMenu(false)} />
      <main id="view"><BannerSucursal />{actual === 'Inicio' ? <Home go={go} /> : actual === 'Reportes' && !online ? <NecesitaInternet que="Reportes" /> : vista[actual]}</main>
    </div>
  );
}

function Gate() {
  const { me, loading, recovery } = useAuth();
  if (!configured) return <SinConfigurar />;
  if (loading) return <div className="app"><div className="card empty">Cargando…</div></div>;
  if (recovery) return <Recovery />;
  if (!me) return <Login />;
  return <CatalogProvider><Main /></CatalogProvider>;
}
export function App() { return <AuthProvider><DialogProvider><Gate /></DialogProvider></AuthProvider>; }
