import { useEffect, useRef, useState } from 'react';
import { listMessages, listOrders } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { viewerLib } from '../lib/scripts';
import { loadSession, setAdmin, useSession } from '../lib/session';
import { Icon } from '../components/Icon';
import ThemeToggle from './ThemeToggle';
import Resumen from './Resumen';
import Pedidos from './Pedidos';
import Mensajes from './Mensajes';
import Categorias from './Categorias';
import Productos from './Productos';
import Ajustes from './Ajustes';
import Moldes from './Moldes';

const TITLES = {
  resumen: ['Resumen', 'Así va tu tienda hoy'], productos: ['Productos', 'Administra tu catálogo y el inventario'],
  categorias: ['Categorías', 'Organiza cómo se agrupan tus productos'], moldes: ['Moldes 3D', 'Sube la foto de un producto y se vuelve el molde que decora el cliente'],
  pedidos: ['Pedidos', 'Revisa y actualiza el estado de cada pedido'], mensajes: ['Mensajes', 'Lo que tus clientes te escriben'], ajustes: ['Ajustes', 'Envíos, contacto, métodos de pago y acceso']
};
const TABS = [['resumen', 'chart', 'Resumen'], ['productos', 'bag', 'Productos'], ['categorias', 'tag', 'Categorías'], ['moldes', 'layers', 'Moldes 3D'], ['pedidos', 'box', 'Pedidos'], ['mensajes', 'mail', 'Mensajes'], ['ajustes', 'gear', 'Ajustes']];

const EyeSvg = ({ off }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

function Login() {
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [show, setShow] = useState(false);
  const submit = async e => {
    e.preventDefault();
    try { await viewerLib().DB.adminLogin(u.trim(), p); setAdmin(true); }
    catch (x) { setErr(x.message); }
  };
  return (
    <>
      <ThemeToggle style={{ position: 'fixed', top: 14, right: 14 }} />
      <form id="lf" className="panel login-box" onSubmit={submit}>
        <div className="adm-brand login-logo"><img className="adm-logo" src="/img/logo.svg" alt="Pau & Kittens" /></div>
        <p className="muted" style={{ textAlign: 'center' }}>Panel de administración</p>
        <label className="f" htmlFor="u">Usuario</label><input type="text" id="u" required autoFocus value={u} onChange={e => setU(e.target.value)} />
        <label className="f" htmlFor="p">Contraseña</label><div className="pw-wrap">
          <input type={show ? 'text' : 'password'} id="p" required autoComplete="current-password" value={p} onChange={e => setP(e.target.value)} />
          <button type="button" className="pw-eye" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={show} onClick={() => setShow(v => !v)}><EyeSvg off={show} /></button>
        </div>
        <div className="err" id="err">{err}</div>
        <button className="btn block">Entrar</button>
        <p style={{ textAlign: 'center', marginBottom: 0 }}><a className="pink" href="/"><Icon name="back" /> Volver a la tienda</a></p>
      </form>
    </>
  );
}

function Shell() {
  const [tab, setTab] = useState('resumen'), [ver, setVer] = useState(0), [badges, setBadges] = useState({});
  const nav = useRef(null);

  useEffect(() => {
    let dead = false;
    Promise.all([listOrders(), listMessages()])
      .then(([o, m]) => { if (!dead) setBadges({ pedidos: o.filter(x => x.status === 'Pendiente').length, mensajes: m.filter(x => !x.read).length }); })
      .catch(e => { if (e.status === 401) setAdmin(false); });
    return () => { dead = true; };
  }, [ver]);

  const reload = () => setVer(v => v + 1);
  const goTab = t => { setTab(t); reload(); };
  const key = tab + ':' + ver;
  return (
    <div className="adm">
      <aside className="adm-side">
        <a className="adm-brand" href="#" aria-label="Pau & Kittens"><img className="adm-logo" src="/img/logo.svg" alt="Pau & Kittens" /></a>
        <small className="adm-tag">Panel de administración</small>
        <nav className="adm-nav" ref={nav}>
          {TABS.map(([k, ic, l]) => <button key={k} className={'nav-i ' + (tab === k ? 'on' : '')} onClick={() => { setTab(k); reload(); }}><span className="ni"><Icon name={ic} /></span>{l}{badges[k] ? <b className="badge">{badges[k]}</b> : null}</button>)}
        </nav>
        <div className="adm-foot">
          <a className="btn ghost sm block" href="/" target="_blank" rel="noopener">Ver tienda <Icon name="external" /></a>
          <div className="adm-foot-row">
            <ThemeToggle />
            <button className="btn sm" onClick={() => { viewerLib().DB.adminLogout(); setAdmin(false); }}>Cerrar sesión</button>
          </div>
        </div>
      </aside>
      <main className="adm-main">
        <header className="adm-head"><div><h1>{TITLES[tab][0]}</h1><p className="muted">{TITLES[tab][1]}</p></div></header>
        <div id="pane">
          {tab === 'resumen' && <Resumen key={key} />}
          {tab === 'pedidos' && <Pedidos key={key} reload={reload} />}
          {tab === 'mensajes' && <Mensajes key={key} reload={reload} />}
          {tab === 'productos' && <Productos key={key} reload={reload} goTab={goTab} />}
          {tab === 'categorias' && <Categorias key={key} reload={reload} />}
          {tab === 'ajustes' && <Ajustes key={key} reload={reload} />}
          {tab === 'moldes' && <Moldes key={key} reload={reload} />}
        </div>
      </main>
    </div>
  );
}

export default function Admin() {
  const { admin } = useSession();
  const { loading } = useAsync(loadSession, []);
  if (loading) return null;
  return admin ? <Shell /> : <Login />;
}