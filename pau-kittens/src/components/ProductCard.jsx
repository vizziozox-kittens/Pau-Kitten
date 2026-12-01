import { Ico, CatPh } from './Icon';
import { money, badgeOf, badgeClass } from '../lib/format';
import { useFavs } from '../lib/stores';
import { addToCart } from '../lib/cart';

export default function ProductCard({ p }) {
  const favs = useFavs();
  const tag = badgeOf(p), href = '#/producto?id=' + encodeURIComponent(p.id);
  return (
    <article className="card">
      <div className="card-media">
        <a className="card-img" href={href} aria-label={`Ver ${p.name}`}>{p.image ? <img src={p.image} alt={p.name} loading="lazy" /> : <span className="emoji"><CatPh /></span>}</a>
        {tag && <span className={`tag ${badgeClass(tag)}`}>{tag}</span>}
        {p.stock > 0
          ? <button className="cart-mini" onClick={() => addToCart(p.id)} title="Agregar al carrito" aria-label="Agregar al carrito"><Ico n="cart" /></button>
          : <span className="soldout">Agotado</span>}
      </div>
      <div className="card-body">
        <h3><a href={href}>{p.name}</a></h3>
        <p className="muted">{p.desc}</p>
        <div className="card-foot">
          <div className="price">{money(p.price)} <small>MXN</small></div>
          <button className={`heart ${favs.has(p.id) ? 'on' : ''}`} onClick={() => favs.toggle(p.id)} title="Favorito" aria-label="Favorito"><Ico n="heart" /></button>
        </div>
      </div>
    </article>
  );
}
