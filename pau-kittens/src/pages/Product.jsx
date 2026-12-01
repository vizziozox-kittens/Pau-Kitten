import { useRef, useState } from 'react';
import { getProduct, getSettings, listCategories, listProducts } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useFavs } from '../lib/stores';
import { genKind, money, payMethods } from '../lib/format';
import { addToCart } from '../lib/cart';
import { navigate } from '../lib/router';
import { Icon, Ico, CatPh } from '../components/Icon';
import { EmptyBox, PageError, ProductSkeleton, SecHead } from '../components/common';
import ProductCard from '../components/ProductCard';
import Product3D from '../components/Product3D';

export default function Product({ id }) {
  const favs = useFavs();
  const { data, error } = useAsync(() => Promise.all([getProduct(id), listCategories(), listProducts(), getSettings()]), [id]);
  const [pic, setPic] = useState(0), [m3i, setM3i] = useState(-1), [qty, setQty] = useState(1), [thumbs, setThumbs] = useState([]);
  const zoom = useRef(null), img = useRef(null), lens = useRef(null);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return <ProductSkeleton />;
  const [p, cats, prods, st] = data;
  if (!p || !p.active) return <EmptyBox icon="sad" title="Producto no encontrado" text="Puede que ya no esté disponible." link={<a className="btn" href="#/productos">Ver productos</a>} />;

  const cat = cats.find(c => c.id === p.category);
  const pics = [p.image, ...(p.images || [])].filter(Boolean);
  const gk = genKind(p, cat && cat.name);
  const m3 = [...(p.models || []).filter(x => x && x.id), ...(gk ? [{ gen: { kind: gk }, name: gk === 'sticker' ? 'Sticker 3D' : 'Pin 3D' }] : [])];
  const feats = p.features || [];
  const others = prods.filter(x => x.active && x.id !== p.id);
  const related = [...others.filter(x => x.category === p.category), ...others.filter(x => x.category !== p.category)].slice(0, 4);
  const q = Math.min(p.stock, Math.max(1, qty || 1));
  const ship = st.freeFrom > 0 ? <>Envío {money(st.shipping)} · <b>gratis</b> en compras desde {money(st.freeFrom)}</> : <>Envío {money(st.shipping)}</>;
  const Z = 2.8;
  const move = e => {
    const z = zoom.current, zi = img.current, ln = lens.current; if (!z || !zi || !ln) return;
    const r = z.getBoundingClientRect(), nw = zi.naturalWidth, nh = zi.naturalHeight; if (!nw) return;
    const s = Math.min(r.width / nw, r.height / nh), dw = nw * s, dh = nh * s, ox = (r.width - dw) / 2, oy = (r.height - dh) / 2;
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < ox || x > ox + dw || y < oy || y > oy + dh) { ln.style.display = 'none'; return; }
    ln.style.display = 'block';
    const L = ln.offsetWidth;
    if (ln.dataset.src !== zi.src) { ln.style.backgroundImage = `url("${zi.src}")`; ln.dataset.src = zi.src; }
    ln.style.backgroundSize = `${dw * Z}px ${dh * Z}px`;
    ln.style.backgroundPosition = `${L / 2 - (x - ox) * Z}px ${L / 2 - (y - oy) * Z}px`;
    ln.style.left = (x - L / 2) + 'px'; ln.style.top = (y - L / 2) + 'px';
    z.classList.add('on');
  };
  const leave = () => { if (lens.current) lens.current.style.display = 'none'; zoom.current && zoom.current.classList.remove('on'); };
  const showPic = i => { setM3i(-1); setPic(i); };
  const buy = async go => { const ok = await addToCart(p.id, q); if (ok && go) navigate('/carrito'); };
  const stockTxt = p.stock === 0 ? <span className="stock out">Agotado</span> : p.stock <= 3 ? <span className="stock low">¡Solo quedan {p.stock}!</span> : <span className="stock ok"><Icon name="check" /> En stock</span>;
  const multiline = (s = '') => s.split('\n').flatMap((l, i) => (i ? [<br key={'b' + i} />, l] : [l]));

  return (
    <>
      <nav className="crumbs"><a href="#/inicio">Inicio</a> › <a href="#/productos">Productos</a> ›{' '}
        {cat && <><a href="#/productos">{cat.name}</a> › </>}<span>{p.name}</span></nav>
      <section className="pd">
        <div className="pd-gal">
          {(pics.length > 1 || m3.length > 0) && (
            <div className="pd-thumbs">
              {pics.map((src, i) => <button key={i} type="button" className={`pd-th ${i === pic && m3i < 0 ? 'on' : ''}`} onMouseEnter={() => showPic(i)} onClick={() => showPic(i)} aria-label={`Foto ${i + 1}`}><img src={src} alt="" /></button>)}
              {m3.map((x, i) => (
                <button key={'m' + i} type="button" className={`pd-th pd-th3 ${m3i === i ? 'on' : ''}`} onClick={() => setM3i(i)} aria-label={`Modelo 3D: ${x.name}`} title={x.name}>
                  {thumbs[i] ? <><img src={thumbs[i]} alt="" /><b className="b3">3D</b></> : <><Icon name="box" /><b>3D</b><small>{x.name}</small></>}
                </button>))}
            </div>)}
          {m3.length > 0 && <Product3D models={m3} active={m3i} p={p} catName={cat && cat.name} onThumbs={setThumbs} />}
          <div className="zoom" id="zoom" ref={zoom} hidden={m3i >= 0} onMouseMove={move} onMouseLeave={leave}>
            {pics.length
              ? <><img id="zImg" ref={img} src={pics[Math.min(pic, pics.length - 1)]} alt={p.name} /><div className="lens" id="lens" ref={lens} /><span className="zoom-hint"><Icon name="search" /> Pasa el cursor para ampliar</span></>
              : <span className="emoji"><CatPh /></span>}
          </div>
        </div>
        <div className="pd-info">
          <div className="pd-top">{cat ? <a className="chip-link" href="#/productos">{cat.name}</a> : <span />}
            <button className={`heart pd-heart ${favs.has(p.id) ? 'on' : ''}`} onClick={() => favs.toggle(p.id)} title="Favorito"><Ico n="heart" /></button></div>
          <h1>{p.name}</h1>
          {p.desc && <p className="muted">{p.desc}</p>}
          <div className="pd-price">{money(p.price)} <small>MXN</small></div>
          {stockTxt}
          {p.stock > 0
            ? <div className="pd-buy">
              <div className="stepper"><button type="button" onClick={() => setQty(q - 1)} aria-label="Menos">−</button><input type="number" id="pdQty" min="1" max={p.stock} value={q} onChange={e => setQty(parseInt(e.target.value) || 1)} /><button type="button" onClick={() => setQty(q + 1)} aria-label="Más">+</button></div>
              <button className="btn" onClick={() => buy(false)}><Icon name="cart" /> Agregar al carrito</button>
              <button className="btn blue" onClick={() => buy(true)}><Icon name="bolt" /> Comprar ahora</button></div>
            : <div className="pd-buy"><button className="btn" disabled>Agotado</button></div>}
          <a className="btn ghost block pd-custom" href={'#/personalizar?prod=' + encodeURIComponent(p.id)}><Icon name="p_custom" /> Personalizar este producto con mi diseño</a>
          <ul className="pd-perks">
            <li><Icon name="truck" /> <span>{ship}</span></li>
            <li><Icon name="shield" /> <span>Pagos 100% seguros y protegidos</span></li>
            <li><Icon name="card" /> <span>Paga con {payMethods(st).map(m => m.short).join(', ')}</span></li>
          </ul>
        </div>
      </section>
      <section className="panel pd-sec">
        <h2>Descripción del producto</h2>
        <p>{multiline(p.details || p.desc || 'Producto hecho con amor por Pau & Kittens.')}</p>
        {feats.length > 0 && <><h3>Características</h3><ul className="pd-feats">{feats.map((f, i) => <li key={i}>{f}</li>)}</ul></>}
        <h3>Detalles</h3>
        <table className="pd-table"><tbody>
          <tr><th>Producto</th><td>{p.name}</td></tr>
          {cat && <tr><th>Categoría</th><td>{cat.name}</td></tr>}
          <tr><th>Disponibilidad</th><td>{p.stock > 0 ? `${p.stock} unidad(es) disponibles` : 'Agotado'}</td></tr>
          <tr><th>Precio</th><td>{money(p.price)} MXN</td></tr>
        </tbody></table>
      </section>
      {related.length > 0 && <section className="sec-panel"><SecHead title="También te puede gustar" sub="Más favoritos de la comunidad" /><div className="grid">{related.map(x => <ProductCard key={x.id} p={x} />)}</div></section>}
    </>
  );
}