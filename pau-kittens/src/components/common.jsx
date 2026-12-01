import { Icon, Ico, CatPh } from './Icon';
import { useDecorReady } from '../lib/scripts';

export function SecHead({ title, sub, link, className = '', ...rest }) {
  const ready = useDecorReady();
  return (
    <div className={className ? `sec-head ${className}` : 'sec-head'} {...rest}>
      {ready && window.PKCats
        ? <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: window.PKCats.btn(title) }} />
        : <span className="sec-ic"><CatPh /></span>}
      <div className="sec-tt"><h2>{title}</h2>{sub && <p className="sec-sub">{sub}</p>}</div>
      {link}
    </div>
  );
}

export const EmptyBox = ({ icon, title, text, link }) => (
  <div className="empty"><div className="big"><Icon name={icon} /></div><h2>{title}</h2><p>{text}</p>{link}</div>
);

export const SeeAll = ({ onClick }) => <a className="sec-link" href="#/productos" onClick={onClick}>Ver todas <Ico n="arrow" /></a>;

export const PageError = ({ onRetry }) => (
  <div className="route-err"><h2>No pudimos cargar esta página</h2><p className="muted">Revisa tu conexión a internet e inténtalo de nuevo.</p><button type="button" className="btn" onClick={onRetry}>Reintentar</button></div>
);

// ---- Estados de carga ----
export const SkCard = () => (
  <article className="card sk-card" aria-hidden="true">
    <div className="card-media"><div className="card-img sk" /></div>
    <div className="card-body"><span className="sk sk-l w70" /><span className="sk sk-l w90" /><span className="sk sk-l w40" /></div>
  </article>
);
export const GridSkeleton = ({ n = 6 }) => (
  <div className="grid" role="status" aria-busy="true" aria-label="Cargando productos">{Array.from({ length: n }, (_, i) => <SkCard key={i} />)}</div>
);
export const ProductsSkeleton = () => (
  <>
    <h1>Productos</h1>
    <p className="muted">Descubre todos nuestros productos y encuentra el diseño perfecto para ti</p>
    <section className="sec-panel">
      <div className="sk-chips" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <span key={i} className="sk" />)}</div>
      <GridSkeleton n={12} />
    </section>
  </>
);
export const HomeSkeleton = () => (
  <>
    <div className="sk sk-hero" role="status" aria-busy="true" aria-label="Cargando" />
    <section className="sec-panel"><GridSkeleton n={6} /></section>
  </>
);
export const ProductSkeleton = () => (
  <div className="sk-pd" role="status" aria-busy="true" aria-label="Cargando producto">
    <span className="sk sk-sq" />
    <div className="sk-info"><span className="sk sk-l w70" /><span className="sk sk-l w40" /><span className="sk sk-l w90" /><span className="sk sk-l w90" /><span className="sk sk-l w70" /><span className="sk sk-btn" /></div>
  </div>
);
// Capa con spinner sobre un visor 3D (el contenedor debe tener position: relative)
export const V3Loading = ({ show, text = 'Cargando modelo 3D…' }) => (
  <div className="v3-load" hidden={!show} role="status" aria-live="polite"><span className="v3-spin" aria-hidden="true" /><span>{text}</span></div>
);