import { useEffect, useState } from 'react';
import { changePassword, mailSend, setPasswordVerified, verifyPassword } from '../../api/client';
import { mailErr, maskMail } from '../../lib/mail';
import Field from '../../components/AuthField';
import Otp from '../../components/Otp';

const LOCK = 'pk-sec-lock', TTL = 180;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const lockLeft = () => { try { return Math.max(0, Math.ceil(((+sessionStorage.getItem(LOCK) || 0) - Date.now()) / 1000)); } catch { return 0; } };
const RULES = { len: v => v.length >= 8, mix: v => /[a-z]/.test(v) && /[A-Z]/.test(v), num: v => /\d/.test(v), sym: v => /[^A-Za-z0-9]/.test(v) };
const RULE_TXT = [['len', '8 caracteres o más'], ['mix', 'Mayúsculas y minúsculas'], ['num', 'Un número'], ['sym', 'Un símbolo (! ? # …)']];
const LEVELS = ['Escribe tu nueva contraseña', 'Muy débil', 'Regular', 'Buena', '¡Fuerte!'];

// Cambio de contraseña en 3 pasos: verificación (contraseña o OTP por correo) → nueva contraseña → confirmación. `ver` ({ pass, ticket }) vive en la página porque lo comparte el formulario del código de recuperación
export default function Security({ user, ver, setVer }) {
  const [step, setStep] = useState(1), [method, setMethod] = useState('pw');
  const [old, setOld] = useState(''), [nw, setNw] = useState(''), [nw2, setNw2] = useState('');
  const [err, setErr] = useState(''), [err2, setErr2] = useState(''), [errM, setErrM] = useState('');
  const [lockCls, setLockCls] = useState(''), [busy, setBusy] = useState(false), [shake, setShake] = useState(false);
  const [mailBusy, setMailBusy] = useState(false), [sent, setSent] = useState(null), [saving, setSaving] = useState(false);
  const [left, setLeft] = useState(TTL), [lockSecs, setLockSecs] = useState(lockLeft);
  const [fails, setFails] = useState(0);

  useEffect(() => { if (lockSecs > 0) { const t = setTimeout(() => setLockSecs(lockLeft()), 1000); return () => clearTimeout(t); } }, [lockSecs]);

  useEffect(() => {
    if (step !== 2) return;
    setLeft(TTL);
    const id = setInterval(() => setLeft(l => l - 1), 1000);
    const f = setTimeout(() => document.getElementById('sfNew')?.focus({ preventScroll: true }), 60);
    return () => { clearInterval(id); clearTimeout(f); };
  }, [step]);
  useEffect(() => { if (step === 2 && left <= 0) reset('La verificación expiró por seguridad. Vuelve a verificar que eres tú.'); /* eslint-disable-next-line */ }, [left, step]);

  const reset = msg => {
    setVer({ pass: '', ticket: '' }); setOld(''); setNw(''); setNw2(''); setLockCls(''); setErr(msg || ''); setErr2(''); setSent(null); setErrM(''); setMethod('pw'); setStep(1);
  };
  const doShake = () => { setShake(false); requestAnimationFrame(() => setShake(true)); };

  const submitPw = async e => {
    e.preventDefault();
    if (lockSecs > 0 || busy) return;
    setErr('');
    if (!old) { setErr('Escribe tu contraseña actual.'); doShake(); return; }
    setBusy(true); setLockCls('chk');
    await sleep(700);
    const ok = await verifyPassword(old);
    setBusy(false);
    if (ok) {
      setVer({ pass: old, ticket: '' }); setFails(0); setLockCls('open');
      await sleep(850); setStep(2);
    } else {
      const n = fails + 1;
      setLockCls('no'); doShake();
      if (n >= 3) { setFails(0); try { sessionStorage.setItem(LOCK, Date.now() + 30000); } catch { } setLockSecs(lockLeft()); }
      else { setFails(n); setErr(`Esa no es tu contraseña. Te ${3 - n === 1 ? 'queda 1 intento' : 'quedan ' + (3 - n) + ' intentos'}.`); }
      setTimeout(() => setLockCls(c => (c === 'no' ? '' : c)), 900);
    }
  };

  const sendMail = async () => {
    setErrM(''); setMailBusy(true);
    try { setSent(await mailSend(user.email, 'change')); } catch (x) { setErrM(mailErr(x)); }
    setMailBusy(false);
  };

  const score = RULE_TXT.filter(([k]) => RULES[k](nw)).length + (nw.length >= 10 ? 1 : 0);
  const lvl = !nw ? 0 : score <= 1 ? 1 : score <= 2 ? 2 : score <= 3 ? 3 : 4;
  const same = !!nw2 && nw === nw2, canSave = RULES.len(nw) && same;

  const save = async e => {
    e.preventDefault(); setErr2('');
    if (!canSave || !(ver.pass || ver.ticket)) return;
    setSaving(true); await sleep(450);
    try {
      if (ver.ticket) await setPasswordVerified(nw, ver.ticket); else await changePassword(ver.pass, nw);
      setVer({ pass: nw, ticket: '' }); setStep(3);
    } catch (x) {
      if (x.code === 'ticket') reset('');
      setErr2(x.code === 'ticket' ? 'La verificación venció. Vuelve a verificar que eres tú.' : (x.code && x.code !== 'server' ? mailErr(x) : x.message));
    }
    setSaving(false);
  };

  const shownErr = lockSecs > 0 ? `Demasiados intentos. Espera ${lockSecs} s para volver a intentar.` : err;
  return (
    <div className={'au-form sf' + (step === 2 && left <= 30 ? ' low' : '')} id="sf" data-step={step} data-m={method}>
      <h3>Cambiar contraseña</h3>
      <ol className="sf-steps" aria-label="Pasos para cambiar la contraseña">
        {['Verifica', 'Nueva', 'Listo'].map((l, k) => <li key={l} className={(k + 1 <= step ? 'on' : '') + (k + 1 === step ? ' now' : '')} data-s={k + 1}><b>{k + 1}</b><span>{l}</span></li>)}
        <i className="sf-bar"><i style={{ width: ((step - 1) / 2 * 100) + '%' }} /></i>
      </ol>

      <div className="sf-pane" data-p="1" hidden={step !== 1}>
        <div className="sf-tabs" role="tablist" aria-label="Cómo verificar que eres tú">
          <button type="button" className={method === 'pw' ? 'on' : ''} data-m="pw" role="tab" onClick={() => setMethod('pw')}>Con mi contraseña</button>
          <button type="button" className={method === 'mail' ? 'on' : ''} data-m="mail" role="tab" onClick={() => setMethod('mail')}>Con código al correo</button>
        </div>
        <div className={'sf-lock' + (lockCls ? ' ' + lockCls : '')} id="sfLock" aria-hidden="true">
          <svg viewBox="0 0 48 48"><g className="sf-sh"><path d="M15 21v-6a9 9 0 0 1 18 0v6" fill="none" /></g><rect x="9" y="21" width="30" height="21" rx="6" /><circle cx="24" cy="30.5" r="3" /><path d="M24 33.5v4" fill="none" /></svg>
          <i className="sf-sp s1" /><i className="sf-sp s2" /><i className="sf-sp s3" />
        </div>
        <p className="sf-t"><b>Primero verifica que eres tú</b>
          <span className="muted" id="sfSub">{method === 'pw' ? 'Escribe tu contraseña actual para desbloquear el cambio.' : 'Confirma que el correo de tu cuenta es tuyo con un código de un solo uso.'}</span></p>
        <form className="sf-m" data-m="pw" hidden={method !== 'pw'} noValidate onSubmit={submitPw}>
          <div className={shake ? 'sf-shake' : undefined} onAnimationEnd={() => setShake(false)}>
            <Field id="sfOld" label="Contraseña actual" type="password" icon="lock" autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} />
          </div>
          <div className="err" id="sfErr" role="alert">{shownErr}</div>
          <button className={'btn au-go' + (busy ? ' busy' : '')} id="sfGo" disabled={busy || lockSecs > 0}>Verificar</button>
        </form>
        <div className="sf-m" data-m="mail" hidden={method !== 'mail'}>
          <div className="sf-mailbox" id="sfMailBox" hidden={!!sent}>
            <p className="muted">Te enviaremos un código de 6 dígitos a <b>{maskMail(user.email)}</b>.</p>
            <div className="err" id="sfErrM" role="alert">{errM}</div>
            <button type="button" className={'btn au-go' + (mailBusy ? ' busy' : '')} id="sfMailGo" disabled={mailBusy} onClick={sendMail}>Enviarme el código</button>
          </div>
          <div id="sfOtp">{sent && <Otp email={user.email} purpose="change" sent={sent} onOk={async t => { setVer({ pass: '', ticket: t }); await sleep(200); setStep(2); }} />}</div>
        </div>
      </div>

      <form className="sf-pane" data-p="2" hidden={step !== 2} noValidate onSubmit={save}>
        <div className="sf-ver"><span className="sf-dot" />Identidad verificada · expira en <b id="sfTime">{fmt(Math.max(left, 0))}</b></div>
        <Field id="sfNew" label="Contraseña nueva" type="password" icon="lock" autoComplete="new-password" placeholder="Mínimo 8 caracteres" value={nw} onChange={e => setNw(e.target.value)} />
        <div className="sf-meter" id="sfMeter" data-l={lvl}>{[0, 1, 2, 3].map(k => <i key={k} className={k < lvl ? 'on' : ''} />)}</div><div className="sf-mt" id="sfMt">{LEVELS[lvl]}</div>
        <ul className="sf-rules" id="sfRules">{RULE_TXT.map(([k, t]) => <li key={k} data-r={k} className={RULES[k](nw) ? 'ok' : ''}>{t}</li>)}</ul>
        <Field id="sfNew2" label="Repite la contraseña nueva" type="password" icon="lock" autoComplete="new-password" value={nw2} onChange={e => setNw2(e.target.value)} />
        <div className={'sf-match' + (!nw2 ? '' : same ? ' ok' : ' bad')} id="sfMatch">{!nw2 ? '' : same ? 'Las contraseñas coinciden' : 'Todavía no coinciden'}</div>
        <div className="err" id="sfErr2" role="alert">{err2}</div>
        <button className={'btn au-go' + (saving ? ' busy' : '')} id="sfSave" disabled={!canSave || saving}>Guardar contraseña</button>
      </form>

      <div className="sf-pane sf-done" data-p="3" hidden={step !== 3}>
        <div className="sf-check"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" /><path d="m15 25 7 7 12-15" /></svg><i className="sf-sp s1" /><i className="sf-sp s2" /><i className="sf-sp s3" /><i className="sf-sp s4" /></div>
        <p className="sf-t"><b>¡Contraseña actualizada!</b><span className="muted">Ya puedes usarla la próxima vez que inicies sesión.</span></p>
        <button className="btn ghost au-go" id="sfAgain" type="button" onClick={() => reset('')}>Listo</button>
      </div>
    </div>
  );
}
