import { useEffect, useState } from 'react';
import { login, mailSend, recoverPassword, register, resetPasswordVerified } from '../../api/client';
import { mailErr, passScore, PASS_HINTS } from '../../lib/mail';
import { refreshSession, setUser } from '../../lib/session';
import { Icon, Ico } from '../../components/Icon';
import Field, { UserIcon } from '../../components/AuthField';
import Otp from '../../components/Otp';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const Meter = ({ pass, id }) => <div className="au-meter" id={id} data-s={passScore(pass)} aria-hidden="true"><i /><i /><i /></div>;
const Hint = ({ pass, id }) => <small className="au-hint" id={id}>{PASS_HINTS[passScore(pass)]}</small>;
const Go = ({ busy, children, ...p }) => <button className={'btn block au-go' + (busy ? ' busy' : '')} disabled={busy} {...p}>{children} <Ico n="arrow" /></button>;

function ForgotByMail({ active, go, onRecovery }) {
  const [step, setStep] = useState(1), [mail, setMail] = useState(''), [sent, setSent] = useState(null), [sendId, setSendId] = useState(0);
  const [ticket, setTicket] = useState(''), [p1, setP1] = useState(''), [p2, setP2] = useState('');
  const [err, setErr] = useState(''), [err3, setErr3] = useState(''), [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);

  useEffect(() => { if (step === 3) { const t = setTimeout(() => document.getElementById('fPass')?.focus(), 80); return () => clearTimeout(t); } }, [step]);

  const send = async () => {
    const email = mail.trim().toLowerCase(); setErr('');
    if (!EMAIL_RE.test(email)) { setErr('Escribe un correo válido.'); return; }
    setBusy(true);
    try { // la respuesta es idéntica exista o no la cuenta (evita enumeración)
      const s = await mailSend(email, 'reset');
      setMail(email); setSent(s); setSendId(n => n + 1); setStep(2);
    } catch (e) { setErr(mailErr(e)); }
    setBusy(false);
  };
  const save = async () => {
    setErr3('');
    if (p1.length < 8) { setErr3('La contraseña nueva debe tener mínimo 8 caracteres.'); return; }
    if (p1 !== p2) { setErr3('Las contraseñas no coinciden.'); return; }
    setSaving(true);
    try { const r = await resetPasswordVerified(mail, p1, ticket); onRecovery(r); setUser(r); }
    catch (e) { setErr3(e.code === 'ticket' ? 'La verificación venció. Empieza de nuevo.' : (e.code && e.code !== 'server' ? mailErr(e) : e.message)); if (e.code === 'ticket') setStep(1); setSaving(false); }
  };

  return (
    <div id="ff" className="au-form" hidden={!active}>
      <h1>Recupera tu contraseña</h1>
      <ol className="sf-steps" aria-label="Pasos para recuperar la contraseña">
        {['Correo', 'Código', 'Nueva'].map((l, k) => <li key={l} className={(k + 1 <= step ? 'on' : '') + (k + 1 === step ? ' now' : '')} data-s={k + 1}><b>{k + 1}</b><span>{l}</span></li>)}
        <i className="sf-bar"><i style={{ width: ((step - 1) / 2 * 100) + '%' }} /></i>
      </ol>
      <div className="sf-pane" data-p="1" hidden={step !== 1}>
        <p className="au-sub">Escribe el correo de tu cuenta y te enviaremos un <b>código de verificación</b> de 6 dígitos.</p>
        <Field id="fMail" label="Correo electrónico" type="email" icon="mail" autoComplete="email" placeholder="tucorreo@ejemplo.com" value={mail} onChange={e => setMail(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); send(); } }} />
        <div className="err" id="fErr" role="alert">{err}</div>
        <Go type="button" id="fSend" busy={busy} onClick={send}>Enviarme el código</Go>
      </div>
      <div className="sf-pane" data-p="2" hidden={step !== 2}>
        <div id="fOtp">{sent && <Otp key={sendId} email={mail} purpose="reset" sent={sent} onOk={t => { setTicket(t); setStep(3); }} onBack={() => setStep(1)} />}</div>
      </div>
      <div className="sf-pane" data-p="3" hidden={step !== 3}>
        <div className="sf-ver"><span className="sf-dot" />Correo verificado ✓</div>
        <Field id="fPass" label="Contraseña nueva" type="password" icon="lock" autoComplete="new-password" placeholder="Mínimo 8 caracteres" value={p1} onChange={e => setP1(e.target.value)}
          hint={<><Meter pass={p1} id="fMeter" /><Hint pass={p1} id="fHint" /></>} />
        <Field id="fPass2" label="Repite la contraseña nueva" type="password" icon="lock" autoComplete="new-password" value={p2} onChange={e => setP2(e.target.value)} />
        <div className="err" id="fErr3" role="alert">{err3}</div>
        <Go type="button" id="fSave" busy={saving} onClick={save}>Cambiar contraseña</Go>
      </div>
      <p className="au-alt">¿No te llega el correo? <button type="button" className="au-link" onClick={() => go('forgot2')}>Usar mi código de recuperación</button> · <button type="button" className="au-link" onClick={() => go('login')}>Volver</button></p>
    </div>
  );
}

export default function Auth({ onRecovery }) {
  const [tab, setTab] = useState('login');
  const [f, setF] = useState({ lMail: '', lPass: '', rName: '', rMail: '', rPass: '', fMail2: '', fCode: '', fPassB: '' });
  const [errs, setErrs] = useState({ l: '', r: '', b: '' }), [busy, setBusy] = useState({ l: false, r: false, b: false });
  const set = k => e => setF(p => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    const id = { login: 'lMail', reg: 'rName', forgot: 'fMail', forgot2: 'fMail2' }[tab];
    document.getElementById(id)?.focus({ preventScroll: true });
  }, [tab]);

  const run = async (e, k, fn, invalidMsg) => {
    e.preventDefault();
    const form = e.currentTarget;
    setErrs(p => ({ ...p, [k]: '' }));
    if (!form.checkValidity()) { setErrs(p => ({ ...p, [k]: invalidMsg })); return; }
    setBusy(p => ({ ...p, [k]: true }));
    try { await fn(); }
    catch (x) { setErrs(p => ({ ...p, [k]: x.message || 'No se pudo completar. Inténtalo de nuevo.' })); setBusy(p => ({ ...p, [k]: false })); }
  };
  const invalid = 'Revisa los datos: completa todos los campos con un correo válido (la contraseña, mínimo 8 caracteres).';
  const withCode = r => { if (r.recovery) onRecovery(r); setUser(r); };

  return (
    <div className="auth">
      <aside className="au-side">
        <img className="au-mascot" src="/img/gato-login.png" alt="Gatito de Pau & Kittens" onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = '/img/mascota.svg'; }} />
        <h2>Tu espacio en Pau &amp; Kittens</h2>
        <p>Compra más rápido y sigue tus pedidos desde un solo lugar.</p>
        <ul>
          <li><span><Icon name="box" /></span>Consulta el estado de tus pedidos</li>
          <li><span><Icon name="heart" /></span>Guarda tus favoritos</li>
          <li><span><Icon name="shield" /></span>Tus datos protegidos</li>
        </ul>
      </aside>
      <section className="au-card">
        <div className="au-tabs" role="tablist">
          {[['login', 'Iniciar sesión'], ['reg', 'Crear cuenta']].map(([t, l]) => <button key={t} type="button" role="tab" className={tab === t ? 'on' : ''} aria-selected={tab === t} onClick={() => setTab(t)}>{l}</button>)}
        </div>

        <form id="lf" className="au-form" hidden={tab !== 'login'} noValidate
          onSubmit={e => run(e, 'l', async () => { await login(f.lMail, f.lPass); await refreshSession(); }, invalid)}>
          <h1>Bienvenido de nuevo</h1><p className="au-sub">Ingresa con tu correo para ver tus pedidos.</p>
          <Field id="lMail" label="Correo electrónico" type="email" icon="mail" required autoComplete="email" placeholder="tucorreo@ejemplo.com" value={f.lMail} onChange={set('lMail')} />
          <Field id="lPass" label="Contraseña" type="password" icon="lock" required autoComplete="current-password" placeholder="Tu contraseña" value={f.lPass} onChange={set('lPass')} />
          <div className="au-forgot"><button type="button" className="au-link sm" onClick={() => setTab('forgot')}>¿Olvidaste tu contraseña?</button></div>
          <div className="err" id="lErr" role="alert">{errs.l}</div>
          <Go busy={busy.l}>Entrar</Go>
          <p className="au-alt">¿Aún no tienes cuenta? <button type="button" className="au-link" onClick={() => setTab('reg')}>Crear una cuenta</button></p>
        </form>

        <form id="rf" className="au-form" hidden={tab !== 'reg'} noValidate
          onSubmit={e => run(e, 'r', async () => withCode(await register({ name: f.rName, email: f.rMail, password: f.rPass })), invalid)}>
          <h1>Crea tu cuenta</h1><p className="au-sub">Es gratis y toma menos de un minuto.</p>
          <Field id="rName" label="Nombre" icon={<UserIcon />} required autoComplete="name" placeholder="Tu nombre" value={f.rName} onChange={set('rName')} />
          <Field id="rMail" label="Correo electrónico" type="email" icon="mail" required autoComplete="email" placeholder="tucorreo@ejemplo.com" value={f.rMail} onChange={set('rMail')} />
          <Field id="rPass" label="Contraseña" type="password" icon="lock" required minLength={8} autoComplete="new-password" placeholder="Mínimo 8 caracteres" value={f.rPass} onChange={set('rPass')}
            hint={<><Meter pass={f.rPass} id="rMeter" /><Hint pass={f.rPass} id="rHint" /></>} />
          <div className="err" id="rErr" role="alert">{errs.r}</div>
          <Go busy={busy.r}>Crear mi cuenta</Go>
          <p className="au-alt">¿Ya tienes cuenta? <button type="button" className="au-link" onClick={() => setTab('login')}>Iniciar sesión</button></p>
        </form>

        <ForgotByMail active={tab === 'forgot'} go={setTab} onRecovery={onRecovery} />

        <form id="ff2" className="au-form" hidden={tab !== 'forgot2'} noValidate
          onSubmit={e => run(e, 'b', async () => withCode(await recoverPassword(f.fMail2, f.fCode, f.fPassB)), 'Completa el correo, el código de recuperación y una contraseña nueva de mínimo 8 caracteres.')}>
          <h1>Usa tu código de recuperación</h1><p className="au-sub">Escribe tu correo y el <b>código de recuperación</b> que te dimos al crear tu cuenta (o al generarlo en Mi cuenta).</p>
          <Field id="fMail2" label="Correo electrónico" type="email" icon="mail" required autoComplete="email" placeholder="tucorreo@ejemplo.com" value={f.fMail2} onChange={set('fMail2')} />
          <Field id="fCode" label="Código de recuperación" icon="shield" required autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX" value={f.fCode} onChange={set('fCode')} />
          <Field id="fPassB" label="Contraseña nueva" type="password" icon="lock" required minLength={8} autoComplete="new-password" placeholder="Mínimo 8 caracteres" value={f.fPassB} onChange={set('fPassB')} />
          <div className="err" id="fErrB" role="alert">{errs.b}</div>
          <Go busy={busy.b}>Cambiar contraseña</Go>
          <p className="au-alt"><button type="button" className="au-link" onClick={() => setTab('forgot')}>Mejor recibir un código por correo</button> · <button type="button" className="au-link" onClick={() => setTab('login')}>Volver</button></p>
        </form>

        <p className="au-foot">Al continuar aceptas nuestros <a href="#/terminos">términos y condiciones</a> y el <a href="#/privacidad">aviso de privacidad</a>.</p>
      </section>
    </div>
  );
}
