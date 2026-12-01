import { useEffect, useRef, useState } from 'react';
import { listProducts } from '../api/client';
import { filters, useFilters } from '../lib/stores';
import { navigate } from '../lib/router';
import { money } from '../lib/format';

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const MAX = 6;

function score(p, terms) {
  const name = norm(p.name), rest = norm((p.desc || '') + ' ' + (p.category || ''));
  let s = 0;
  for (const t of terms) {
    const i = name.indexOf(t);
    if (i === 0) s += 100; else if (i > 0 && name.charAt(i - 1) === ' ') s += 70; else if (i > 0) s += 40;
    else if (rest.indexOf(t) >= 0) s += 15; else return 0;
  }
  return s + (p.featured ? 3 : 0);
}
function Marked({ name, terms }) {
  const n = norm(name);
  if (n.length !== name.length) return name;
  const hit = new Array(name.length + 1).fill(false);
  terms.forEach(t => { let i = n.indexOf(t); while (i >= 0 && t) { for (let k = i; k < i + t.length; k++) hit[k] = true; i = n.indexOf(t, i + t.length); } });
  const out = []; let buf = '', on = false;
  const flush = () => { if (buf) out.push(on ? <b key={out.length}>{buf}</b> : buf); buf = ''; };
  for (let k = 0; k < name.length; k++) { if (hit[k] !== on) { flush(); on = hit[k]; } buf += name[k]; }
  flush();
  return out;
}

export default function SearchBox() {
  const { q: storeQ } = useFilters();
  const [text, setText] = useState(storeQ);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [cur, setCur] = useState(-1);
  const form = useRef(null), timer = useRef(0), latest = useRef('');

  useEffect(() => { setText(storeQ); }, [storeQ]);
  useEffect(() => {
    const close = e => { if (form.current && !form.current.contains(e.target)) setOpen(false); };
    const hash = () => setOpen(false);
    document.addEventListener('click', close); window.addEventListener('hashchange', hash);
    return () => { document.removeEventListener('click', close); window.removeEventListener('hashchange', hash); clearTimeout(timer.current); };
  }, []);

  const search = value => {
    latest.current = value;
    const q = value.trim();
    if (!q) { setOpen(false); return; }
    const terms = norm(q).split(/\s+/).filter(Boolean);
    listProducts().then(all => {
      if (latest.current.trim() !== q) return;
      setItems(all.filter(p => p.active).map(p => ({ p, s: score(p, terms) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, MAX).map(x => x.p));
      setCur(-1); setOpen(true);
    }).catch(() => { });
  };
  const terms = norm(text.trim()).split(/\s+/).filter(Boolean);
  const submit = e => {
    e && e.preventDefault();
    setOpen(false);
    filters.set({ q: text.trim(), cat: '', sub: '', fav: false });
    if (location.hash.split('?')[0] === '#/productos') return; else navigate('/productos');
  };
  const onKey = e => {
    if (!open) { if (e.key === 'ArrowDown' && text.trim()) search(text); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setCur(c => (c + 1) % Math.max(items.length, 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCur(c => (c < 0 ? -1 : (c - 1 + items.length) % items.length)); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Enter' && cur >= 0 && items[cur]) { e.preventDefault(); setOpen(false); navigate('/producto?id=' + encodeURIComponent(items[cur].id)); }
  };

  return (
    <form id="searchForm" className="search" ref={form} onSubmit={submit}>
      <svg className="si" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
      <input id="q" placeholder="Buscar productos..." autoComplete="off" value={text}
        role="combobox" aria-expanded={open} aria-controls="qSug" aria-autocomplete="list" aria-activedescendant={cur >= 0 ? 'qs' + cur : undefined}
        onChange={e => { setText(e.target.value); clearTimeout(timer.current); const v = e.target.value; timer.current = setTimeout(() => search(v), 70); }}
        onFocus={() => text.trim() && search(text)} onKeyDown={onKey} />
      {text && <button type="button" className="q-clear" aria-label="Borrar búsqueda" onClick={() => { setText(''); setOpen(false); document.getElementById('q').focus(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>}
      <button type="submit" className="go" aria-label="Buscar"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
      <div className="q-sug" id="qSug" role="listbox" hidden={!open} onMouseDown={e => e.preventDefault()}>
        <button type="button" className="q-all" onClick={submit}>Ver todos los resultados</button>
        {items.length
          ? items.map((p, i) => (
            <a key={p.id} className={`q-it ${i === cur ? 'on' : ''}`} role="option" id={'qs' + i} aria-selected={i === cur} href={'#/producto?id=' + encodeURIComponent(p.id)} onMouseMove={() => i !== cur && setCur(i)}>
              <span className="q-th">{p.image ? <img src={p.image} alt="" loading="lazy" /> : <img className="cat-ph" src="/img/gato-vacio.png" alt="" aria-hidden="true" draggable="false" />}</span>
              <span className="q-nm"><Marked name={p.name} terms={terms} /></span>
              <span className="q-pr">{money(p.price)}</span>
            </a>))
          : <div className="q-none">No encontramos «{text.trim()}». Prueba con otra palabra.</div>}
      </div>
    </form>
  );
}
