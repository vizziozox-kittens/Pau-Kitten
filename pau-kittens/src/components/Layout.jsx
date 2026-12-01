import { memo, useEffect, useRef } from 'react';
import { useAsync } from '../lib/useAsync';
import { getSettings } from '../api/client';
import { filters, pending, useCart, useFavs, usePending } from '../lib/stores';
import { loadDecor, useDecorReady } from '../lib/scripts';
import SearchBox from './SearchBox';

const NAV = [
  ['inicio', 'Inicio', <><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></>],
  ['productos', 'Productos', <><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" /></>],
  ['personalizar', 'Personalizados', <path d="m12 3.5 2.6 5.3 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8L12 3.5z" />],
  ['nosotros', 'Nosotros', <path d="M20.8 5a5.2 5.2 0 0 0-7.4 0L12 6.4 10.6 5A5.2 5.2 0 0 0 3.2 12.4L12 21l8.8-8.6A5.2 5.2 0 0 0 20.8 5z" />],
  ['contacto', 'Contacto', <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></>]
];

// Estos nodos los manipulan logo-fx.js y mascot.js: React los renderiza una vez y no los reconcilia
const Logo = memo(() => <a className="logo" href="#/inicio"><img src="/img/logo.svg" alt="Pau & Kittens" /></a>);
const Mascot = memo(() => <div className="mascot"><img src="/img/mascota.png" alt="" onError={e => { e.currentTarget.onerror = () => e.currentTarget.remove(); e.currentTarget.src = '/img/mascota.svg'; }} /></div>);

let booted = false;
async function settleFirstPaint() {
  // El splash se mantiene hasta que carguen la fuente y la primera imagen grande (timeout 1.5 s)
  const waits = [];
  if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
  const img = document.querySelector('#view .hero img, #view .pd img, #view img');
  if (img && !img.complete) waits.push(new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }));
  await Promise.race([Promise.all(waits), new Promise(r => setTimeout(r, 1500))]);
}

export default function Layout({ name, children }) {
  const busy = usePending();
  const cart = useCart(), favs = useFavs();
  const settings = useAsync(getSettings, []).data;
  const decor = useDecorReady();
  const splashGone = useRef(false), topbar = useRef(null), seen = useRef(false);

  // Los scripts de animación se cargan tras montar el layout porque consultan el DOM
  useEffect(() => { if (!booted) { booted = true; pending.dec(); loadDecor(); } }, []);

  useEffect(() => {
    if (busy || splashGone.current) return;
    splashGone.current = true;
    settleFirstPaint().then(() => window.__splashHide && window.__splashHide());
  }, [busy]);

  useEffect(() => {
    const b = topbar.current; if (!b || !splashGone.current) return;
    if (busy) { b.className = ''; void b.offsetWidth; b.className = 'on'; seen.current = true; }
    else if (seen.current) { b.className = 'done'; setTimeout(() => { if (b.className === 'done') b.className = ''; }, 600); }
  }, [busy]);

  useEffect(() => { window.scrollTo(0, 0); }, [name]);

  const socHtml = decor && window.Socials && settings ? window.Socials.row(settings.socials, '') : '';
  const goFav = () => { filters.set({ fav: true, cat: '', sub: '', q: '' }); };

  return (
    <>
      <div id="topbar" ref={topbar} />
      <a className="skip-link" href="#/inicio" onClick={e => { e.preventDefault(); document.getElementById('view').focus(); }}>Saltar al contenido</a>
      <div className="shell">
        <aside className="side">
          <Logo />
          <div className="side-card">
            <nav id="nav">
              {NAV.map(([r, label, paths]) => (
                <a key={r} href={'#/' + r} data-r={r} className={name === r || (name === 'producto' && r === 'productos') ? 'on' : ''}>
                  <svg className="ni" viewBox="0 0 24 24">{paths}</svg><span className="nl">{label}</span>
                </a>))}
            </nav>
            <div className="love">
              <b>Hecho con amor <svg className="mini-heart" viewBox="0 0 24 24"><path d="M20.8 5a5.2 5.2 0 0 0-7.4 0L12 6.4 10.6 5A5.2 5.2 0 0 0 3.2 12.4L12 21l8.8-8.6A5.2 5.2 0 0 0 20.8 5z" /></svg></b>
              <p>Cada producto está diseñado para llevar un poco de felicidad a tu día.</p>
              <Mascot />
            </div>
          </div>
          <a className="tiny" href="#/terminos">Términos y condiciones</a>
          <a className="tiny" href="#/privacidad">Aviso de privacidad</a>
          <div className="side-soc" data-soc="" hidden={!socHtml} dangerouslySetInnerHTML={{ __html: socHtml }} />
        </aside>

        <div className="content">
          <header className="top">
            <SearchBox />
            <button type="button" className="theme-toggle tt" data-theme-toggle role="switch" aria-checked="false" title="Modo claro / oscuro" aria-label="Cambiar entre modo claro y modo oscuro">
              <span className="tt-track" aria-hidden="true"><span className="tt-knob">
                <svg className="tt-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" /></svg>
                <svg className="tt-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" /></svg>
              </span></span>
            </button>
            <a className="icon" href="#/cuenta" title="Mi cuenta" aria-label="Mi cuenta"><svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" /></svg></a>
            <a className="icon" id="favBtn" href="#/productos" onClick={goFav} title="Favoritos" aria-label="Favoritos"><svg viewBox="0 0 24 24"><path d="M20.8 5a5.2 5.2 0 0 0-7.4 0L12 6.4 10.6 5A5.2 5.2 0 0 0 3.2 12.4L12 21l8.8-8.6A5.2 5.2 0 0 0 20.8 5z" /></svg><b className="badge" id="favCount">{favs.ids.length}</b></a>
            <a className="icon" href="#/carrito" title="Carrito" aria-label="Carrito"><svg viewBox="0 0 24 24"><path d="M3 4h2.6l2.2 11h10.5l2-8H7" /><circle cx="9.5" cy="19.5" r="1.4" /><circle cx="17" cy="19.5" r="1.4" /></svg><b className="badge" id="cartCount">{cart.count}</b></a>
          </header>

          <main id="view" tabIndex={-1} className={busy && splashGone.current ? 'is-loading' : undefined}>{children}</main>

          <footer className="foot">© {new Date().getFullYear()} Pau &amp; Kittens · Hecho con amor en México · <a href="#/terminos">Términos</a> · <a href="#/privacidad">Privacidad</a> · <a href="/admin.html">Admin</a></footer>
        </div>
      </div>
    </>
  );
}
