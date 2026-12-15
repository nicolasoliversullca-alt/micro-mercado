import { FormEvent, useState } from 'react';
import { useAuth } from '../lib/store';
import { supabase } from '../lib/supabase';
import { brandHtml } from '../lib/print';
import { Html } from './ui';

export function Login() {
  const { signIn, error, empresa, online } = useAuth();
  const [e, setE] = useState(''); const [p, setP] = useState(''); const [msg, setMsg] = useState(''); const [bad, setBad] = useState(false); const [busy, setBusy] = useState(false);
  const entrar = async (ev: FormEvent) => { ev.preventDefault(); setBusy(true); const r = await signIn(e, p); setBusy(false); setMsg(r); setBad(!!r); };
  const olvide = async () => {
    if (!online) { setMsg('Sin internet no se puede enviar el correo. Pide al administrador que cambie tu contraseña.'); setBad(true); return; }
    if (!e.trim()) { setMsg('Escribe tu correo para recuperar la contraseña.'); setBad(true); return; }
    const { error: er } = await supabase.auth.resetPasswordForEmail(e.trim().toLowerCase(), { redirectTo: window.location.origin });
    if (er) { setMsg('No se pudo enviar el correo: ' + er.message); setBad(true); return; }
    setMsg('Te enviamos un correo con un enlace para crear una nueva contraseña.'); setBad(false);
  };
  return (
    <div className="app" style={{ maxWidth: 520, paddingTop: 40 }}>
      <div id="view" style={{ padding: 24 }}>
        <div style={{ marginBottom: 18, color: 'var(--ink)' }}><div className="card" style={{ padding: 16 }}><Html html={brandHtml(empresa)} /></div></div>
        <form className="card" onSubmit={entrar}>
          <b style={{ fontSize: 19 }}>Iniciar sesión</b>
          <div className="frm">
            <label>Correo electrónico<input type="email" autoComplete="username" value={e} onChange={(x) => setE(x.target.value)} required /></label>
            <label>Contraseña<input type="password" autoComplete="current-password" value={p} onChange={(x) => setP(x.target.value)} required /></label>
          </div>
          <div className="act"><button className="btn" type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Ingresar'}</button><button type="button" className="btn alt b2" onClick={olvide}>Olvidé mi contraseña</button></div>
          {(msg || error) && <div className="toast" style={bad || error ? { color: 'var(--bad)' } : undefined}>{msg || error}</div>}
        </form>
      </div>
    </div>
  );
}

export function Recovery() {
  const { clearRecovery } = useAuth();
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [msg, setMsg] = useState('');
  const guardar = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9]{6}$/.test(a)) { setMsg('La contraseña debe tener 6 caracteres, con letras y números.'); return; }
    if (a !== b) { setMsg('La confirmación no coincide con la contraseña.'); return; }
    const { error } = await supabase.auth.updateUser({ password: a });
    if (error) { setMsg('No se pudo cambiar la contraseña: ' + error.message); return; }
    clearRecovery();
  };
  return (
    <div className="app" style={{ maxWidth: 520, paddingTop: 40 }}><div id="view" style={{ padding: 24 }}>
      <form className="card" onSubmit={guardar}>
        <b style={{ fontSize: 19 }}>Crear una nueva contraseña</b>
        <div className="frm">
          <label>Nueva contraseña (6 caracteres, letras y números)<input type="password" maxLength={6} value={a} onChange={(x) => setA(x.target.value)} /></label>
          <label>Confirmar contraseña<input type="password" maxLength={6} value={b} onChange={(x) => setB(x.target.value)} /></label>
        </div>
        <div className="act"><button className="btn" type="submit">Guardar contraseña</button></div>
        {msg && <div className="toast" style={{ color: 'var(--bad)' }}>{msg}</div>}
      </form>
    </div></div>
  );
}

export function SinConfigurar() {
  return (
    <div className="app" style={{ maxWidth: 640, paddingTop: 40 }}><div id="view" style={{ padding: 24 }}>
      <div className="card"><b style={{ fontSize: 19 }}>Falta conectar con Supabase</b>
        <p>Abre el archivo <b>src/config.ts</b> y pega tus dos datos: la <b>Project URL</b> y la <b>clave pública (anon / publishable)</b>. Después vuelve a publicar la página.</p>
        <p className="role">Otra opción: en Netlify, crea las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.</p></div>
    </div></div>
  );
}
