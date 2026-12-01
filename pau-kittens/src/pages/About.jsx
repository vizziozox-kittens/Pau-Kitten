import { useEffect, useRef, useState } from 'react';
import { getSettings } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useDecorReady } from '../lib/scripts';
import { fitStyle, layerStyle } from '../lib/format';
import { CatPh } from '../components/Icon';
import { PageError } from '../components/common';

function Rv({ n = 0, className, children }) {
  const ref = useRef(null), [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { setSeen(true); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }), { threshold: .15 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`${className || ''} ${seen ? 'in' : ''}`} data-rv={n ? String(n) : ''} style={{ '--rv': n * 90 + 'ms' }}>{children}</div>;
}

const Svg = ({ children }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
const HEART = 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z';
const Dh = () => <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.4-9.2C1.1 8.3 3 5 6.2 5c2 0 3.4 1.1 4.2 2.3L12 9l1.6-1.7C14.4 6.1 15.8 5 17.8 5 21 5 22.9 8.3 21.4 11.8 19.5 16.4 12 21 12 21z" /></svg>;
const Dp = () => <svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="5" ry="4.2" /><ellipse cx="5.5" cy="10.5" rx="2" ry="2.7" /><ellipse cx="10" cy="6.2" rx="2" ry="2.8" /><ellipse cx="14.5" cy="6.2" rx="2" ry="2.8" /><ellipse cx="19" cy="10.5" rx="2" ry="2.7" /></svg>;
const Ds = () => <svg viewBox="0 0 24 24"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" /></svg>;
const Deco = ({ kind, cls }) => <i className={`nd ${kind} ${cls}`}>{kind === 'h' ? <Dh /> : kind === 'p' ? <Dp /> : <Ds />}</i>;

function AboutImg({ src, fit, layers, alt, pos }) {
  layers = Array.isArray(layers) ? layers : [];
  if (!src && !layers.length) return <div className="about-img"><span className="about-ph"><CatPh /></span></div>;
  return (
    <div className="about-img"><div className={`about-stage ${pos}`}>
      {src && <img className="about-main" src={src} alt={alt} style={fitStyle(fit || { x: 50, y: 50, z: 1 }, 50)} />}
      {layers.map((l, i) => <img key={i} className="about-l" src={l.src} alt="" style={layerStyle(l)} />)}
    </div></div>
  );
}

export default function About() {
  const ready = useDecorReady();
  const { data: st, error } = useAsync(getSettings, []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!st) return null;
  const S = window.Socials, hasSoc = ready && S && S.clean(st.socials).length > 0;
  return (
    <>
      <h1>Nosotros</h1>
      <p className="muted">Pau &amp; Kittens es un pequeño emprendimiento creado con mucho amor, pasión y creatividad.</p>
      <Rv className="about-top">
        <Deco kind="h" cls="h1" /><Deco kind="h" cls="h2" /><Deco kind="h" cls="h3" /><Deco kind="p" cls="p1" /><Deco kind="s" cls="s1" /><Deco kind="s" cls="s2" />
        <AboutImg src={st.aboutTopImage} fit={st.aboutTopFit} layers={st.aboutTopLayers} alt="Pau & Kittens" pos="top" />
        <Rv className="about-bubble" n={1}><h2>Nuestra historia</h2>
          <p>Todo comenzó con una gran pasión por los gatos y el diseño kawaii.</p>
          <p>Queríamos compartir esa alegría en forma de productos únicos, tiernos y llenos de personalidad. Así nació Pau &amp; Kittens.</p></Rv>
      </Rv>
      <div className="values">
        <Rv className="value" n={1}><div className="ic"><Svg><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></Svg></div><b>Creatividad</b><small className="muted">Diseños originales y exclusivos.</small></Rv>
        <Rv className="value" n={2}><div className="ic"><Svg><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z" /></Svg></div><b>Calidad</b><small className="muted">Materiales resistentes y duraderos.</small></Rv>
        <Rv className="value" n={3}><div className="ic"><Svg><path d={HEART} /></Svg></div><b>Pasión</b><small className="muted">Hecho con mucho amor.</small></Rv>
        <Rv className="value" n={4}><div className="ic"><Svg><path d={HEART} /><path d="M9 11v.01M15 11v.01M9.5 14c.7.8 1.5 1.2 2.5 1.2s1.8-.4 2.5-1.2" /></Svg></div><b>Clientes felices</b><small className="muted">Tu felicidad es nuestra mayor recompensa.</small></Rv>
      </div>
      <Rv className="about-bottom">
        <Deco kind="p" cls="p1" /><Deco kind="p" cls="p2" /><Deco kind="p" cls="p3" /><Deco kind="p" cls="p4" /><Deco kind="h" cls="h1" /><Deco kind="s" cls="s1" /><Deco kind="s" cls="s2" />
        <AboutImg src={st.aboutBottomImage} fit={st.aboutBottomFit} layers={st.aboutBottomLayers} alt="Gracias" pos="bottom" />
        <p className="about-thanks">¡Gracias por ser parte<br />de esta aventura!</p>
      </Rv>
      {hasSoc && <Rv className="about-soc"><h2>Encuéntranos en redes</h2><p className="muted">Síguenos para ver novedades, diseños nuevos y mucho más.</p><div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: S.row(st.socials, 'big') }} /></Rv>}
    </>
  );
}
