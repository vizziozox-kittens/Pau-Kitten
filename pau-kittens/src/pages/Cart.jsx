import { getSettings, listProducts } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useCart } from '../lib/stores';
import { money, totals } from '../lib/format';
import { toast } from '../lib/toast';
import { resolveItems } from '../lib/cart';
import { Icon, CatPh } from '../components/Icon';
import { EmptyBox, PageError } from '../components/common';

export default function Cart() {
  const cart = useCart();
  const { data, error } = useAsync(() => Promise.all([listProducts(), getSettings()]), []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  const [prods, st] = data;
  const items = resolveItems(cart.items, prods);
  if (!items.length) return <><h1>Carrito de compras</h1><EmptyBox icon="cart" title="Tu carrito está vacío" text="Agrega algo bonito para empezar." link={<a className="btn" href="#/productos">Ver productos</a>} /></>;

  const t = totals(items, st);
  const change = (key, delta) => {
    const it = cart.items.find(x => x.key === key); if (!it) return;
    const max = (items.find(x => x.key === key) || {}).stock, n = it.qty + delta;
    if (max !== undefined && n > max) return toast(`Solo hay ${max} disponible(s)`);
    cart.set(cart.items.map(x => (x.key === key ? { ...x, qty: Math.max(1, n) } : x)));
  };
  return (
    <>
      <h1>Carrito de compras</h1><p className="muted">Revisa tus productos y completa tu pedido</p>
      <div className="cart-grid">
        <div className="panel" style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th>Subtotal</th><th></th></tr></thead>
            <tbody>
              {items.map(i => (
                <tr key={i.key}>
                  <td><div className="pcell"><div className="thumb">{i.image ? <img src={i.image} alt="" /> : <CatPh />}</div><div>{i.name}{i.note && <><br /><small className="muted">{i.note.slice(0, 50)}</small></>}</div></div></td>
                  <td>{money(i.price)}</td>
                  <td><span className="qty"><button onClick={() => change(i.key, -1)}>−</button><b>{i.qty}</b><button onClick={() => change(i.key, 1)}>+</button></span></td>
                  <td>{money(i.price * i.qty)}</td>
                  <td><button className="x" onClick={() => cart.set(cart.items.filter(x => x.key !== i.key))} title="Quitar"><Icon name="trash" /></button></td>
                </tr>))}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <div className="sum-line"><span>Subtotal:</span><b>{money(t.subtotal)}</b></div>
          <div className="sum-line"><span>Envío:</span><b>{t.shipping ? money(t.shipping) : '¡Gratis!'}</b></div>
          {st.freeFrom > 0 && t.shipping > 0 && <small className="muted">Envío gratis desde {money(st.freeFrom)}</small>}
          <div className="sum-line total"><span>Total:</span><span>{money(t.total)}</span></div>
          <a className="btn block" href="#/checkout" style={{ marginTop: 10 }}>Finalizar compra</a>
          <a className="btn ghost block" href="#/productos" style={{ marginTop: 8 }}>Continuar comprando</a>
        </div>
      </div>
    </>
  );
}
