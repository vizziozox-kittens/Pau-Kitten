import { useEffect, useState } from 'react';
import { getSettings, listCategories, listProducts } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { filters } from '../lib/stores';
import { fitStyle, fixSlide, layerStyle, pluralDis, safeColor } from '../lib/format';
import { useDecorReady } from '../lib/scripts';
import { Icon, Ico, CatPh } from '../components/Icon';
import { EmptyBox, HomeSkeleton, PageError, SecHead, SeeAll } from '../components/common';
import ProductCard from '../components/ProductCard';
import { IC_STR } from '../lib/icons';

const HERO_MS = 5000;
const DEFAULT_SLIDES = [
  { image: 'img/hero.png', title: 'Expresa lo que te hace', highlight: 'único', description: 'Personaliza tus productos favoritos y haz que cada detalle cuente contigo.' },
  { image: '', title: 'Diseña algo', highlight: 'especial', description: 'Convierte tus ideas favoritas en productos únicos.' },
  { image: '', title: 'Hecho con', highlight: 'amor', description: 'Detalles bonitos para ti y tus michis.' }
];

function Hero({ slides }) {
  const [cur, setCur] = useState(0), [paused, setPaused] = useState(false);
  useEffect(() => {
    if (slides.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => { if (!paused && !document.hidden) setCur(c => (c + 1) % slides.length); }, HERO_MS);
    return () => clearInterval(t);
  }, [slides.length, paused]);
  return (
    <section className="hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {slides.map((s, i) => (
        <div key={i} className={`hero-slide ${i === cur ? 'active' : ''}`} aria-hidden={i !== cur}>
          <div className="hero-art">
            {s.image
              ? <img src={s.image.startsWith('img/') ? '/' + s.image : s.image} alt="" loading={i ? 'lazy' : undefined} onError={e => { e.currentTarget.style.display = 'none'; }} style={fitStyle(s.fit, 0)} />
              : !(s.layers && s.layers.length) && <div className="hero-placeholder"><CatPh /></div>}
            {(s.layers || []).map((l, k) => <img key={k} className="hero-l" src={l.src} alt="" style={layerStyle(l)} />)}
          </div>
          <div className="hero-copy">
            <h1 style={{ color: safeColor(s.titleColor) }}>{s.title || ''}{s.highlight && <> <em style={{ color: safeColor(s.highlightColor) }}>{s.highlight}</em></>}</h1>
            <p className="hero-sub" style={{ color: safeColor(s.descColor) }}>{s.description || ''}</p>
            <a className="btn" href="#/productos">Ver productos <Ico n="arrow" /></a>
          </div>
        </div>
      ))}
      <div className="hero-carousel-controls" aria-label="Cambiar imagen del inicio">
        {slides.map((_, i) => <button key={i} type="button" className={`hero-dot ${i === cur ? 'active' : ''}`} onClick={() => setCur(i)} aria-label={`Mostrar imagen ${i + 1}`} title={`Mostrar imagen ${i + 1}`} />)}
      </div>
    </section>
  );
}

function Benefits() {
  const ready = useDecorReady();
  const I = (ready && window.PKBI) || IC_STR;
  const Bi = ({ n }) => <span className="bi" dangerouslySetInnerHTML={{ __html: I[n] }} />;
  return (
    <section className="benefits">
      <div className="benefit" tabIndex={0}><Bi n="truck" /><div className="b-strong">Envíos a todo<br />México <svg className="mx-flag" viewBox="0 0 22 16" aria-label="México"><rect width="7.4" height="16" fill="#1f9d55" /><rect x="7.3" width="7.4" height="16" fill="#fff" /><rect x="14.6" width="7.4" height="16" fill="#e23b4e" /><circle cx="11" cy="8" r="1.7" fill="#b8863b" /></svg></div></div>
      <div className="benefit" tabIndex={0}><Bi n="shield" /><div>Pagos 100% seguros<br />y protegidos</div></div>
      <div className="benefit" tabIndex={0}><Bi n="seal" /><div>Productos de<br />alta calidad</div></div>
      <div className="benefit" tabIndex={0}><Bi n="heart" /><div>Hecho con amor<br />por Pau Kittens</div></div>
    </section>
  );
}

export default function Home() {
  const { data, error } = useAsync(() => Promise.all([listCategories(), listProducts(), getSettings()]), []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return <HomeSkeleton />;
  const [cats, prods, settings] = data;
  const slides = (Array.isArray(settings.homeSlides) && settings.homeSlides.length ? settings.homeSlides : DEFAULT_SLIDES).map(fixSlide);
  const active = prods.filter(p => p.active);
  const featured = active.filter(p => p.featured && p.stock > 0).slice(0, 6);
  const shown = featured.length ? featured : active.slice(0, 6);
  const allProducts = () => filters.set({ cat: '', sub: '', q: '', fav: false });
  return (
    <>
      <Hero slides={slides} />
      <Benefits />
      <SecHead title="Categorías" link={<SeeAll onClick={allProducts} />} />
      <div className="cats">
        {cats.map(c => {
          const n = active.filter(p => p.category === c.id).length;
          return (
            <a key={c.id} className="cat" href="#/productos" onClick={() => filters.set({ cat: c.id, sub: '', q: '', fav: false })}>
              <div className="ic">{c.image ? <img src={c.image} alt="" /> : <Icon name="tag" />}</div>
              <div className="cat-name"><b>{c.name}</b><span className="go"><Ico n="arrow" /></span></div>
              <small>{n ? pluralDis(n) : 'Próximamente'}</small>
            </a>);
        })}
      </div>
      <section className="sec-panel">
        <SecHead title="Productos destacados" sub="Los favoritos de la comunidad" link={<SeeAll onClick={allProducts} />} />
        <div className="grid">
          {shown.length ? shown.map(p => <ProductCard key={p.id} p={p} />) : <EmptyBox icon="paw" title="Pronto habrá productos" text="El administrador aún no ha agregado productos." />}
        </div>
      </section>
    </>
  );
}