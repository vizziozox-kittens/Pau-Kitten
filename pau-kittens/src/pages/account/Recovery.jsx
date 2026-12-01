import { useRef, useState } from 'react';
import { Ico } from '../../components/Icon';

export default function Recovery({ res, intro, onContinue }) {
  const code = res.recovery, codeEl = useRef(null);
  const [saved, setSaved] = useState(false), [copyLbl, setCopyLbl] = useState('Copiar código'), [cat, setCat] = useState(true);

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopyLbl('¡Copiado!'); }
    catch { const r = document.createRange(); r.selectNodeContents(codeEl.current); const s = getSelection(); s.removeAllRanges(); s.addRange(r); setCopyLbl('Selecciónalo y copia'); }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`Pau & Kittens — código de recuperación\nCuenta: ${res.email || ''}\nCódigo: ${code}\n\nGuárdalo en un lugar seguro. Sirve una sola vez.\n`], { type: 'text/plain' }));
    a.download = 'pau-kittens-codigo-recuperacion.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <div className="auth rc-wrap"><section className="au-card rc-card">
      {cat && <img className="rc-cat" src="/img/gato-login.png" alt="" onError={() => setCat(false)} />}
      <h1>{intro || '¡Todo listo, ' + (res.name || '').split(' ')[0] + '!'}</h1>
      <p className="au-sub">Guarda este <b>código de recuperación</b>. Si algún día olvidas tu contraseña, lo necesitarás junto con tu correo para poner una nueva. <b>Solo se muestra ahora</b> y sirve una sola vez.</p>
      <div className="rc-code" id="rcCode" ref={codeEl} aria-live="polite">{code}</div>
      <div className="rc-actions"><button type="button" className="btn ghost" onClick={copy}>{copyLbl}</button><button type="button" className="btn ghost" onClick={download}>Descargar .txt</button></div>
      <label className="rc-ok"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} /> Ya guardé mi código en un lugar seguro</label>
      <button type="button" className="btn block au-go" disabled={!saved} onClick={onContinue}>Continuar <Ico n="arrow" /></button>
    </section></div>
  );
}
