import { useEffect, useState } from 'react';
import { payRetry, payStatus } from '../api/client';
import { money } from '../lib/format';
import { pending } from '../lib/stores';
import { useRoute } from '../lib/router';
import { Icon } from '../components/Icon';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const Box = ({ icon, children }) => <div className="panel ok-box">{icon && <div className="big"><Icon name={icon} /></div>}{children}</div>;

function Unpaid({ j, o, t, onPaid }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const retry = async () => {
    setBusy(true); setErr('');
    try {
      const r = await payRetry(o, t);
      if (r.paid) return onPaid(j);
      location.href = r.checkoutUrl;
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Box icon="card"><h1>Tu pago aún no se completa</h1>
      <p>Pedido <b className="pink">#{j.number}</b> · Total <b>{money(j.total)}</b></p>
      <p className="muted">Tu pedido está reservado un tiempo corto. Puedes terminar de pagar ahora.</p>
      <div className="err" id="pErr">{err}</div>
      <button className="btn" id="pBtn" disabled={busy} onClick={retry}>Pagar con tarjeta</button></Box>
  );
}

// Retorno de Stripe (#/pedido?o=…&t=…&r=ok|cancel): confirma el pago o permite reintentar
export default function Order() {
  const { params } = useRoute();
  const o = params.get('o') || '', t = params.get('t') || '', back = params.get('r');
  const [view, setView] = useState({ kind: 'loading' });

  useEffect(() => {
    let alive = true, counted = true;
    pending.inc();
    const settle = () => { if (counted) { counted = false; pending.dec(); } };
    const show = v => { if (alive) setView(v); };
    (async () => {
      try {
        let j = await payStatus(o, t);
        if (!alive) return;
        if (j.paid) return show({ kind: 'paid', j });
        if (j.cancelled) return show({ kind: 'cancelled' });
        if (back === 'ok') { // El cobro ya se hizo pero el webhook puede tardar: se reintenta la consulta
          show({ kind: 'confirming' }); settle();
          for (let n = 0; n < 12 && !j.paid; n++) {
            await sleep(2500); if (!alive) return;
            j = await payStatus(o, t); if (j.cancelled) return show({ kind: 'cancelled' });
          }
          if (j.paid) return show({ kind: 'paid', j });
        }
        show({ kind: 'unpaid', j });
      } catch (e) { show({ kind: 'missing', message: e.message }); }
      finally { settle(); }
    })();
    return () => { alive = false; settle(); };
  }, [o, t, back]);

  switch (view.kind) {
    case 'paid': return (
      <Box icon="check"><h1>¡Pago recibido!</h1>
        <p>Tu pedido <b className="pink">#{view.j.number}</b> está confirmado · Total <b>{money(view.j.total)}</b></p>
        <p className="muted">Te enviamos la confirmación por correo. ¡Gracias por tu compra!</p>
        <a className="btn" href="#/inicio">Volver al inicio</a></Box>);
    case 'cancelled': return (
      <Box icon="close"><h1>Pedido cancelado</h1>
        <p className="muted">Este pedido se canceló porque el pago no se completó. Puedes hacer un pedido nuevo cuando quieras.</p>
        <a className="btn" href="#/productos">Ver productos</a></Box>);
    case 'confirming': return (
      <Box icon="clock"><h1>Confirmando tu pago…</h1><p className="muted">Esto toma unos segundos, no cierres esta página.</p></Box>);
    case 'unpaid': return <Unpaid j={view.j} o={o} t={t} onPaid={j => setView({ kind: 'paid', j })} />;
    case 'missing': return (
      <Box><h1>No encontramos tu pedido</h1><p className="muted">{view.message}</p><a className="btn" href="#/inicio">Volver al inicio</a></Box>);
    default: return null;
  }
}
