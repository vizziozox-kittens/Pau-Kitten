import { useRef, useState } from 'react';
import { createOrder, getSettings, listProducts } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useCart } from '../lib/stores';
import { resolveItems } from '../lib/cart';
import { PAYMENTS, money, payMethods, totals } from '../lib/format';
import { ESTADOS, LADA_MAIN, LADA_REST, fmtPhone, phoneLen } from '../lib/mx';
import { loadSession, useSession } from '../lib/session';
import { Icon } from '../components/Icon';
import { EmptyBox, PageError } from '../components/common';
import { BankBox, PayPanel, WhatsLink } from '../components/PayPanel';

function Done({ order, pay, st }) {
  const ppUser = (st.paypalUser || '').replace(/[^\w.-]/g, '');
  if (order.checkoutUrl) return (
    <div className="panel ok-box"><div className="big"><Icon name="lock" /></div><h1>Llevándote al pago seguro…</h1>
      <p className="muted">Pedido <b className="pink">#{order.number}</b> · Total <b>{money(order.total)}</b></p>
      <p className="muted">Si no se abre en unos segundos, <a className="pink" href={order.checkoutUrl}><b>toca aquí</b></a>.</p></div>
  );
  return (
    <div className="panel ok-box"><div className="big"><Icon name="check" /></div><h1>¡Gracias por tu pedido!</h1>
      <p>Tu número de pedido es <b className="pink">#{order.number}</b> · Total <b>{money(order.total)}</b></p>
      {pay === 'Transferencia bancaria' && (
        <div className="paybox" style={{ textAlign: 'left', maxWidth: '30rem', margin: '12px auto' }}>
          <div className="pb-head"><Icon name="bank" /> <b>Datos para tu transferencia SPEI</b></div>
          <BankBox st={st} amount={order.total} />
          <p className="muted" style={{ margin: '8px 0 0' }}>Envíanos tu comprobante<WhatsLink st={st} /> indicando tu número de pedido <b>#{order.number}</b>.</p>
        </div>)}
      {pay === 'PayPal' && (ppUser
        ? <>
          <p><a className="btn" href={`https://www.paypal.me/${ppUser}/${Number(order.total).toFixed(2)}MXN`} target="_blank" rel="noopener"><Icon name="paypal" /> Pagar con PayPal</a></p>
          <p className="muted">Se abrirá PayPal con el monto de {money(order.total)}. Después envíanos tu comprobante<WhatsLink st={st} /> indicando tu número de pedido.</p>
        </>
        : <p className="muted">Te contactaremos pronto con tu enlace de pago de PayPal.</p>)}
      {pay === 'Contra entrega' && <p className="muted">Pagarás cuando recibas tu pedido.</p>}
      <a className="btn" href="#/inicio">Volver al inicio</a></div>
  );
}

function CheckoutForm({ items, st, user, onDone }) {
  const cart = useCart();
  const methods = payMethods(st), t = totals(items, st);
  const [f, setF] = useState({ name: user?.name || '', addr: '', dep: '', mun: '', lada: '', tel: '', mail: user?.email || '', pay: methods[0].value, terms: false });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const tel = useRef(null);
  const set = k => e => setF(p => ({ ...p, [k]: e.target.value }));

  const onLada = e => {
    const lada = e.target.value, n = phoneLen(lada);
    setF(p => ({ ...p, lada, tel: p.tel.replace(/\D/g, '').slice(0, n) }));
    tel.current && tel.current.focus();
  };
  const onTel = e => { const v = e.target.value.replace(/\D/g, '').slice(0, f.lada ? phoneLen(f.lada) : 10); setF(p => ({ ...p, tel: v })); };

  const submit = async e => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      if (f.tel.length !== phoneLen(f.lada)) throw new Error('Escribe tu teléfono completo a 10 dígitos (LADA + número).');
      const order = await createOrder({
        userId: user?.id || '', payment: f.pay,
        customer: { name: f.name.trim(), address: f.addr.trim(), dept: f.dep, muni: f.mun.trim(), phone: fmtPhone(f.lada, f.tel), email: f.mail.trim() },
        items: items.map(i => i.custom
          ? { custom: true, name: i.name, price: i.price, qty: i.qty, image: i.image, note: i.note, design: i.design || null }
          : { productId: i.productId, name: i.name, qty: i.qty })
      });
      onDone({ order, pay: f.pay }); // se muestra primero la confirmación: al vaciar el carrito no debe renderizarse «carrito vacío»
      cart.clear();
      if (order.checkoutUrl) location.href = order.checkoutUrl;
    } catch (x) { setErr(x.message); setBusy(false); }
  };

  const key = (PAYMENTS.find(p => p.value === f.pay) || PAYMENTS[0]).key;
  return (
    <>
      <h1>Checkout</h1><p className="muted">Completa tus datos para finalizar tu compra</p>
      <form id="co" className="co-grid" onSubmit={submit}>
        <div>
          <div className="panel"><h2>Datos de envío</h2>
            <label className="f" htmlFor="kName">Nombre completo *</label><input type="text" id="kName" required value={f.name} onChange={set('name')} />
            <label className="f" htmlFor="kAddr">Dirección *</label><input type="text" id="kAddr" required placeholder="Dirección completa" value={f.addr} onChange={set('addr')} />
            <div className="row2">
              <div><label className="f" htmlFor="kDep">Estado *</label>
                <select id="kDep" required value={f.dep} onChange={set('dep')}><option value="">Seleccionar</option>{ESTADOS.map(d => <option key={d}>{d}</option>)}</select></div>
              <div><label className="f" htmlFor="kMun">Municipio o alcaldía *</label><input type="text" id="kMun" required placeholder="Municipio o alcaldía" value={f.mun} onChange={set('mun')} /></div>
            </div>
            <label className="f" htmlFor="kTel">Teléfono a 10 dígitos *</label>
            <div className="phone">
              <span className="cc">MX +52</span>
              <select id="kLada" required aria-label="Clave LADA" value={f.lada} onChange={onLada}>
                <option value="" disabled>LADA</option>
                <optgroup label="Principales">{LADA_MAIN.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</optgroup>
                <optgroup label="Otras ciudades">{LADA_REST.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</optgroup>
                <optgroup label="Otra"><option value="otra">Otra clave (la escribo yo)</option></optgroup>
              </select>
              <input type="tel" id="kTel" ref={tel} required inputMode="numeric" autoComplete="tel-national" value={f.tel} onChange={onTel}
                maxLength={f.lada ? phoneLen(f.lada) : undefined}
                placeholder={!f.lada ? 'Elige tu LADA primero' : f.lada === 'otra' ? '10 dígitos, con tu LADA' : `${phoneLen(f.lada)} dígitos`} />
            </div>
            <label className="f" htmlFor="kMail">Correo *</label><input type="email" id="kMail" required value={f.mail} onChange={set('mail')} />
          </div>
          <div className="panel" style={{ marginTop: 14 }}><h2>Método de pago</h2>
            {methods.map(p => (
              <label className="pay" key={p.key}>
                <input type="radio" name="pay" value={p.value} checked={f.pay === p.value} onChange={set('pay')} />
                <span className="pay-ic"><Icon name={p.icon} /></span>
                <span className="pay-tx"><b>{p.name}</b><small>{p.desc}</small></span>
              </label>))}
            <div id="payBox" className="paybox"><PayPanel method={key} st={st} total={t.total} /></div>
          </div>
        </div>
        <div className="panel"><h2>Resumen del pedido</h2>
          {items.map(i => <div className="sum-line" key={i.key}><span>{i.name} ×{i.qty}</span><span>{money(i.price * i.qty)}</span></div>)}
          <div className="sum-line" style={{ borderTop: '2px solid var(--line)', marginTop: 6 }}><span>Subtotal:</span><b>{money(t.subtotal)}</b></div>
          <div className="sum-line"><span>Envío:</span><b>{t.shipping ? money(t.shipping) : '¡Gratis!'}</b></div>
          <div className="sum-line total"><span>Total:</span><span>{money(t.total)}</span></div>
          <label style={{ display: 'flex', gap: 8, fontSize: '.85rem', margin: '10px 0' }}>
            <input type="checkbox" id="kTerms" required style={{ width: 'auto' }} checked={f.terms} onChange={e => setF(p => ({ ...p, terms: e.target.checked }))} />
            <span>He leído y acepto los <a href="#/terminos" target="_blank" rel="noopener" className="pink"><b>términos y condiciones</b></a> y el <a href="#/privacidad" target="_blank" rel="noopener" className="pink"><b>aviso de privacidad</b></a></span>
          </label>
          <div className="err" id="kErr">{err}</div>
          <button className="btn block" id="kBtn" disabled={busy}>Realizar pedido</button>
        </div>
      </form>
    </>
  );
}

export default function Checkout() {
  const cart = useCart(), { user } = useSession(), [done, setDone] = useState(null);
  const { data, error } = useAsync(() => Promise.all([listProducts(), getSettings(), loadSession()]), []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  const [prods, st] = data, items = resolveItems(cart.items, prods);
  if (done) return <Done {...done} st={st} />;
  if (!items.length) return <><h1>Checkout</h1><EmptyBox icon="cart" title="Tu carrito está vacío" text="" link={<a className="btn" href="#/productos">Ver productos</a>} /></>;
  return <CheckoutForm items={items} st={st} user={user} onDone={setDone} />;
}
