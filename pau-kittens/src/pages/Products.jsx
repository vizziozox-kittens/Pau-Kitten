import { listCategories, listProducts } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { filters, useFavs, useFilters } from '../lib/stores';
import { pluralDis } from '../lib/format';
import { Icon, Ico } from '../components/Icon';
import { EmptyBox, PageError, ProductsSkeleton } from '../components/common';
import ProductCard from '../components/ProductCard';

export default function Products() {
  const f = useFilters(), favs = useFavs();
  const { data, error } = useAsync(() => Promise.all([listCategories(), listProducts()]), []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return <ProductsSkeleton />;
  const [cats, prods] = data;
  const all = prods.filter(p => p.active);

  const curCat = cats.find(c => c.id === f.cat), subsOf = (!f.fav && curCat && curCat.subs) || [];
  let sub = f.sub;
  if (sub !== '__none' && !subsOf.some(s => s.id === sub)) sub = '';
  if (sub === '__none' && !subsOf.length) sub = '';
  const isLoose = p => !subsOf.some(s => s.id === p.sub);
  const list = all.filter(p =>
    (!f.cat || p.category === f.cat) &&
    (!sub || (sub === '__none' ? isLoose(p) : p.sub === sub)) &&
    (!f.fav || favs.has(p.id)) &&
    (!f.q || (p.name + ' ' + p.desc).toLowerCase().includes(f.q.toLowerCase())));
  if (f.sort === 'asc') list.sort((a, b) => a.price - b.price);
  else if (f.sort === 'desc') list.sort((a, b) => b.price - a.price);
  else if (f.sort === 'new') list.sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  else list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

  const pick = (cat, fav) => filters.set({ fav, cat: fav ? '' : cat, sub: '', q: '' });
  const showSubs = subsOf.length && !sub && !f.q && !f.fav;
  const subName = sub === '__none' ? 'Otros' : ((subsOf.find(s => s.id === sub) || {}).name || '');
  const chip = (on, onClick, label, key) => <button key={key} className={`chip ${on ? 'on' : ''}`} onClick={onClick}>{label}</button>;
  const subCard = (id, name, l, own) => {
    const im = own || (l.find(p => p.image) || {}).image;
    return (
      <a key={id} className="cat" href="#/productos" onClick={e => { e.preventDefault(); filters.set({ sub: id }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
        <div className="ic">{im ? <img src={im} alt="" /> : <Icon name="tag" />}</div>
        <div className="cat-name"><b>{name}</b><span className="go"><Ico n="arrow" /></span></div>
        <small>{l.length ? pluralDis(l.length) : 'Próximamente'}</small>
      </a>);
  };
  const loose = list.filter(isLoose);

  return (
    <>
      <h1>Productos</h1>
      <p className="muted">Descubre todos nuestros productos y encuentra el diseño perfecto para ti</p>
      <section className="sec-panel">
        <div className="toolbar">
          <div className="chips" id="chips">
            {chip(!f.fav && !f.cat, () => pick('', false), 'Todos', 'all')}
            {cats.map(c => chip(!f.fav && f.cat === c.id, () => pick(c.id, false), c.name, c.id))}
            {chip(f.fav, () => pick('', true), <><Icon name="heart" /> Favoritos</>, 'fav')}
          </div>
          <div className="chips" id="subChips" style={{ marginTop: '.5rem' }}>
            {subsOf.length > 0 && sub && <><button className="chip" onClick={() => filters.set({ sub: '' })}>‹ {curCat.name}</button> <b style={{ marginLeft: '.4rem', fontSize: '1.05rem' }}>{subName}</b></>}
          </div>
          <label className="sort">Ordenar por:
            <select id="sort" value={f.sort} onChange={e => filters.set({ sort: e.target.value })}>
              <option value="pop">Más populares</option><option value="new">Más nuevos</option>
              <option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option>
            </select>
          </label>
        </div>
        <div id="grid" className="grid">
          {showSubs
            ? <div className="cats" style={{ gridColumn: '1/-1' }}>
              {subsOf.map(s => subCard(s.id, s.name, list.filter(p => p.sub === s.id), s.image))}
              {loose.length > 0 && subCard('__none', 'Otros', loose)}
            </div>
            : list.length
              ? list.map(p => <ProductCard key={p.id} p={p} />)
              : <div style={{ gridColumn: '1/-1' }}><EmptyBox icon="search" title="Sin resultados" text={f.fav ? 'Aún no tienes favoritos. Toca el corazón en un producto.' : 'Prueba con otra búsqueda o categoría.'} /></div>}
        </div>
      </section>
    </>
  );
}