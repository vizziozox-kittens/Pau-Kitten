import { useState } from 'react';
import { getSession, getSettings, sendMessage } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useDecorReady } from '../lib/scripts';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import { PageError } from '../components/common';

export default function Contact() {
  const ready = useDecorReady();
  const { data, error } = useAsync(() => Promise.all([getSettings(), getSession().catch(() => ({}))]), []);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState(null);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  const [st, session] = data, user = session.user || {};
  const form = f || { name: user.name || '', email: user.email || '', text: '' };
  const set = k => e => setF({ ...form, [k]: e.target.value });
  const S = window.Socials, hasSoc = ready && S && S.clean(st.socials).length > 0;
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    try {
      await sendMessage({ name: form.name.trim(), email: form.email.trim(), text: form.text.trim() });
      setF({ name: '', email: '', text: '' }); toast('¡Mensaje enviado! Te responderemos pronto');
    } catch (err) { toast(err.message); } finally { setBusy(false); }
  };
  return (
    <>
      <h1>Contacto</h1>
      <p className="muted">¿Tienes duda, pregunta o sugerencia? ¡Nos encantaría saber de ti!</p>
      <div className="contact-grid">
        <form className="panel" onSubmit={submit}>
          <h2><Icon name="mail" /> Envíanos un mensaje</h2>
          <label className="f">Nombre *</label><input type="text" required value={form.name} onChange={set('name')} placeholder="Tu nombre" />
          <label className="f">Correo electrónico *</label><input type="email" required value={form.email} onChange={set('email')} placeholder="tuemail@correo.com" />
          <label className="f">Mensaje *</label><textarea required value={form.text} onChange={set('text')} placeholder="Escribe tu mensaje aquí..." />
          <button className="btn block" style={{ marginTop: 12 }} disabled={busy}>Enviar mensaje</button>
        </form>
        <div className="panel">
          <h2>Información de contacto</h2>
          <div className="info-line"><span className="ic"><Icon name="mail" /></span><div><b>Correo electrónico</b><br />{st.email}</div></div>
          <div className="info-line"><span className="ic"><Icon name="phone" /></span><div><b>WhatsApp</b><br />{st.whatsapp}</div></div>
          <div className="info-line"><span className="ic"><Icon name="clock" /></span><div><b>Horario de atención</b><br />{st.hours1}<br />{st.hours2}</div></div>
          {hasSoc && <><h3 className="soc-h">Síguenos en redes</h3><div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: S.cards(st.socials) }} /></>}
        </div>
      </div>
    </>
  );
}
