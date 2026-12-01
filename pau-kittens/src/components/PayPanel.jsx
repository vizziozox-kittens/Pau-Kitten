import { Icon } from './Icon';
import { money } from '../lib/format';
import { toast } from '../lib/toast';

const copy = text => { try { navigator.clipboard?.writeText(text); } catch { } toast('Copiado'); };

export function BankBox({ st, amount }) {
  const b = st.bank || {};
  if (!b.name && !b.clabe && !b.holder) return <p className="muted">Al confirmar tu pedido te enviaremos los datos bancarios por correo o WhatsApp.</p>;
  const Row = ({ k, v, copyText }) => v ? (
    <div><dt>{k}</dt><dd>{v}{copyText && <> <button type="button" className="btn ghost sm" onClick={() => copy(copyText)}>Copiar</button></>}</dd></div>
  ) : null;
  return (
    <dl className="bank">
      <Row k="Banco" v={b.name} />
      <Row k="Tarjeta" v={(b.clabe || '').replace(/(\d{4})(?=\d)/g, '$1 ')} copyText={b.clabe} />
      <Row k="Titular" v={b.holder} />
      {amount != null && <Row k="Monto" v={money(amount)} />}
    </dl>
  );
}

export const waNumber = st => (st.whatsapp || '').replace(/\D/g, '');
export const WhatsLink = ({ st }) => { const wa = waNumber(st); return wa ? <> por <a className="pink" href={`https://wa.me/${wa}`} target="_blank" rel="noopener"><b>WhatsApp</b></a></> : null; };

export function PayPanel({ method, st, total }) {
  if (method === 'transfer') return (
    <>
      <div className="pb-head"><Icon name="bank" /> <b>Pagarás por transferencia SPEI</b></div>
      <BankBox st={st} amount={total} />
      <ol className="pb-steps"><li>Confirma tu pedido.</li><li>Transfiere {money(total)} a la cuenta indicada.</li><li>Envíanos tu comprobante con tu número de pedido.</li></ol>
    </>
  );
  if (method === 'card') return (
    <>
      <div className="pb-head"><Icon name="card" /> <b>Pagarás con tarjeta de forma segura</b> <span className="brands">Visa · Mastercard · Amex</span></div>
      <ol className="pb-steps"><li>Confirma tu pedido.</li><li>Te llevaremos a la página segura de pago de Stripe para escribir los datos de tu tarjeta.</li><li>Al terminar regresas aquí y recibes tu confirmación por correo.</li></ol>
      <p className="pb-note"><Icon name="lock" /> Nunca vemos ni guardamos el número de tu tarjeta: lo recibe directamente Stripe, con cifrado.</p>
    </>
  );
  if (method === 'paypal') return (
    <>
      <div className="pb-head"><Icon name="paypal" /> <b>Pagarás con PayPal</b></div>
      <p className="muted" style={{ margin: '6px 0' }}>Al confirmar tu pedido te mostraremos el botón para pagar <b>{money(total)}</b> en PayPal, con tu cuenta o con tarjeta.</p>
      <ol className="pb-steps"><li>Confirma tu pedido.</li><li>Toca “Pagar con PayPal” y completa el pago.</li><li>Envíanos tu comprobante con tu número de pedido.</li></ol>
    </>
  );
  return (
    <>
      <div className="pb-head"><Icon name="cash" /> <b>Pagas al recibir</b></div>
      <p className="muted" style={{ margin: '6px 0' }}>Ten listo <b>{money(total)}</b> en efectivo cuando llegue tu pedido. Te contactaremos para coordinar la entrega.</p>
    </>
  );
}
