import { useState } from 'react';
import { logout, myOrders, newRecoveryCode, newRecoveryCodeVerified } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { fmtDate, money } from '../lib/format';
import { loadSession, setHasRecovery, setUser, useSession } from '../lib/session';
import { Icon } from '../components/Icon';
import { EmptyBox, PageError } from '../components/common';
import Field from '../components/AuthField';
import Auth from './account/Auth';
import Recovery from './account/Recovery';
import Security from './account/Security';

function Orders() {
  const { data: orders, error } = useAsync(myOrders, []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!orders) return null;
  if (!orders.length) return <EmptyBox icon="box" title="Aún no tienes pedidos" text="Cuando compres, aparecerán aquí." link={<a className="btn" href="#/productos">Ver productos</a>} />;
  return orders.map(o => (
    <details className="order" key={o.id || o.number}>
      <summary><span>#{o.number}</span><span>{fmtDate(o.date)}</span><span className={'st ' + String(o.status).replace(/\s+/g, '-')}>{o.status}</span><span className="pink">{money(o.total)}</span></summary>
      <div style={{ marginTop: 8 }}>
        {o.items.map((i, k) => <div className="sum-line" key={k}><span>{i.name} ×{i.qty}</span><span>{money(i.price * i.qty)}</span></div>)}
        <div className="sum-line"><span>Envío</span><span>{money(o.shipping)}</span></div>
        <small className="muted">Pago: {o.payment} · Entrega: {o.customer.address}, {o.customer.muni}, {o.customer.dept}</small>
      </div>
    </details>));
}

function AccountView({ user, hasRecovery, onRecovery }) {
  const [ver, setVer] = useState({ pass: '', ticket: '' }), [pw, setPw] = useState(''), [err, setErr] = useState('');
  const verified = !!(ver.pass || ver.ticket);

  const makeCode = async e => {
    e.preventDefault(); setErr('');
    try {
      let code;
      if (ver.ticket) code = await newRecoveryCodeVerified(ver.ticket);
      else { const p = ver.pass || pw; if (!p) { setErr('Escribe tu contraseña para continuar.'); return; } code = await newRecoveryCode(p); }
      setHasRecovery(true);
      onRecovery({ name: user.name, email: user.email, recovery: code }, 'Tu nuevo código de recuperación');
    } catch (x) { setErr(x.code === 'ticket' ? 'La verificación venció. Vuelve a verificar que eres tú.' : x.message); }
  };

  return (
    <>
      <h1>Mi cuenta</h1>
      <p className="muted">Hola, <b>{user.name}</b> · {user.email}</p>
      <div className="sec-head"><h2>Mis pedidos</h2><button className="btn ghost sm" id="out" onClick={() => { logout(); setUser(null); }}>Cerrar sesión</button></div>
      <Orders />
      <div className="panel acc-sec"><h2><Icon name="shield" /> Seguridad</h2>
        <div className="acc-grid">
          <Security user={user} ver={ver} setVer={setVer} />
          <form id="rcf" className={'au-form' + (verified ? ' rc-ver' : '')} noValidate onSubmit={makeCode}><h3>Código de recuperación</h3>
            <p className="muted">{hasRecovery ? 'Ya tienes un código. Si lo perdiste, genera uno nuevo (el anterior dejará de servir).' : 'Aún no tienes uno. Genéralo y guárdalo para poder recuperar tu contraseña si la olvidas.'}</p>
            <div className="rc-note"><Icon name="shield" />Identidad ya verificada ✓</div>
            <Field id="rcPass" label="Confirma con tu contraseña" type="password" icon="lock" autoComplete="current-password" required value={pw} onChange={e => setPw(e.target.value)} />
            <div className="err" id="rcErr" role="alert">{err}</div>
            <button className="btn ghost au-go">{hasRecovery ? 'Generar código nuevo' : 'Generar mi código'}</button></form>
        </div></div>
    </>
  );
}

export default function Account() {
  const { user, hasRecovery } = useSession();
  const { loading } = useAsync(loadSession, []);
  const [recovery, setRecovery] = useState(null);
  if (recovery) return <Recovery res={recovery.res} intro={recovery.intro} onContinue={() => setRecovery(null)} />;
  if (loading) return null;
  return user
    ? <AccountView user={user} hasRecovery={hasRecovery} onRecovery={(res, intro) => setRecovery({ res, intro })} />
    : <Auth onRecovery={res => setRecovery({ res })} />;
}
