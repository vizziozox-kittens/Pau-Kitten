import { useEffect, useRef, useState } from 'react';
import { mailCheck, mailSend } from '../api/client';
import { mailErr, maskMail } from '../lib/mail';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const mm = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

// Entrada de OTP de 6 dígitos con reenvío (cooldown) y expiración.
// Props: email, purpose ('reset' | 'change'), sent (respuesta de mailSend), onOk(ticket), onBack (opcional)
export default function Otp({ email, purpose, sent, onOk, onBack }) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [exp, setExp] = useState(sent.expiresIn || 600), [wait, setWait] = useState(sent.resendIn || 60);
  const [status, setStatus] = useState(''), [err, setErr] = useState(null), [shake, setShake] = useState(false), [busy, setBusy] = useState(false);
  const busyRef = useRef(false), refs = useRef([]);

  useEffect(() => {
    const id = setInterval(() => { setExp(e => Math.max(0, e - 1)); setWait(w => Math.max(0, w - 1)); }, 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { const t = setTimeout(() => refs.current[0] && refs.current[0].focus({ preventScroll: true }), 80); return () => clearTimeout(t); }, []);

  const lock = v => { busyRef.current = v; setBusy(v); };
  const clear = () => { setDigits(['', '', '', '', '', '']); refs.current[0] && refs.current[0].focus(); };
  const doShake = () => { setShake(false); requestAnimationFrame(() => setShake(true)); };

  const verify = async code => {
    if (busyRef.current) return;
    lock(true); setErr(null); setStatus('chk');
    await sleep(450);
    try {
      const r = await mailCheck(email, purpose, code);
      setStatus('ok'); await sleep(750); onOk(r.ticket);
    } catch (e) {
      setStatus(''); lock(false); doShake();
      setErr(e.code === 'bad' ? `Código incorrecto. Te ${e.data.left === 1 ? 'queda 1 intento' : 'quedan ' + e.data.left + ' intentos'}.`
        : e.code === 'locked' ? 'Demasiados intentos. Pide un código nuevo.'
        : e.code === 'expired' ? 'El código venció o ya no es válido. Pide uno nuevo.' : mailErr(e));
      if (e.code === 'locked' || e.code === 'expired') setExp(0);
      clear();
    }
  };

  const fill = (i, raw) => {
    const v = String(raw).replace(/\D/g, ''), next = [...digits];
    if (v.length > 1) v.slice(0, 6 - i).split('').forEach((ch, k) => { next[i + k] = ch; }); else next[i] = v;
    setDigits(next);
    const nxt = next.findIndex(x => !x);
    refs.current[nxt < 0 ? 5 : nxt].focus();
    if (next.every(Boolean)) verify(next.join(''));
  };
  const onKey = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) { e.preventDefault(); setDigits(d => d.map((x, k) => (k === i - 1 ? '' : x))); refs.current[i - 1].focus(); }
    else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1].focus();
    else if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1].focus();
  };
  const onPaste = e => { const v = (e.clipboardData.getData('text') || '').replace(/\D/g, ''); if (v.length > 1) { e.preventDefault(); fill(0, v); } };

  const resend = async () => {
    if (wait > 0 || busyRef.current) return;
    lock(true); setErr(null);
    try {
      const s = await mailSend(email, purpose);
      setExp(s.expiresIn || 600); setWait(s.resendIn || 60); setStatus(''); setErr({ ok: 'Te enviamos un código nuevo ✓' }); clear();
    } catch (e) { setErr(mailErr(e)); if (e.code === 'wait') setWait((e.data && e.data.retryAfter) || 30); }
    lock(false);
  };

  return (
    <div className="otp">
      <div className="otp-mail" aria-hidden="true"><svg viewBox="0 0 48 48"><rect x="6" y="11" width="36" height="26" rx="6" /><path d="m8 15 16 12 16-12" fill="none" /></svg><i className="sf-sp s1" /><i className="sf-sp s2" /><i className="sf-sp s3" /></div>
      <p className="otp-info">Te enviamos un código de 6 dígitos a<br /><b>{maskMail(email)}</b></p>
      {sent.mode === 'console' && <p className="otp-dev">Modo pruebas: el servidor aún no tiene correo configurado, así que el código aparece en su consola.</p>}
      <div className={'otp-boxes' + (status ? ' ' + status : '') + (shake ? ' sf-shake' : '')} role="group" aria-label="Código de verificación de 6 dígitos" onAnimationEnd={() => setShake(false)} onPaste={onPaste}>
        {digits.map((d, i) => (
          <input key={i} ref={el => { refs.current[i] = el; }} className={d ? 'on' : ''} inputMode="numeric" pattern="[0-9]*" maxLength={1}
            autoComplete={i ? 'off' : 'one-time-code'} aria-label={`Dígito ${i + 1}`} value={d}
            onChange={e => fill(i, e.target.value)} onKeyDown={e => onKey(i, e)} onFocus={e => e.target.select()} />))}
      </div>
      <div className="err otp-err" role="alert">{err && (typeof err === 'string' ? err : <span className="ok-msg">{err.ok}</span>)}</div>
      <div className="otp-meta">
        <span className="otp-exp">{exp > 0 ? <>El código vence en <b>{mm(exp)}</b></> : <b className="bad">El código venció</b>}</span>
        <button type="button" className="au-link sm otp-resend" disabled={wait > 0 || busy} onClick={resend}>{wait > 0 ? `Reenviar en ${wait} s` : 'Reenviar código'}</button>
      </div>
      <p className="otp-hint muted">¿No llega? Revisa tu carpeta de spam.</p>
      {onBack && <button type="button" className="au-link sm otp-back" onClick={onBack}>Usar otro correo</button>}
    </div>
  );
}
