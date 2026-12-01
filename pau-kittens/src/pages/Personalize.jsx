import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { getBaseMods, getModelOrder, getSettings, listCategories, listMolds, listProducts } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { navigate, useRoute } from '../lib/router';
import { loadViewer3d, viewerLib } from '../lib/scripts';
import { addToCartRaw } from '../lib/stores';
import { prepImage } from '../lib/image';
import { money } from '../lib/format';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import { PageError, SecHead, V3Loading } from '../components/common';
import { Range, Slider } from '../components/Slider';
import Upload from '../components/Upload';

const SWATCH = ['#ffffff', '#ffc2dc', '#a8d4ff', '#c9b6ff', '#b8ecd2', '#fff2a8', '#2b2f3a'];
const STEPS = [['Elige el producto', 'Elige entre pines, termos, tazas, pósters y más.'], ['Mira cómo queda', 'El modelo 3D es igual al producto real.'], ['Crea tu diseño', 'Sube imágenes, escribe textos y acomódalos.'], ['Confirma tu pedido', 'Nos encargamos de hacerlo realidad.']];
const plural = n => `sticker${n === 1 ? '' : 's'}`;

// Catálogo de productos personalizables
async function loadCatalog(wantId) {
  await loadViewer3d();
  const { Viewer3D } = viewerLib();
  const [cats, prods, st, allMolds, bm, order] = await Promise.all([listCategories(), listProducts(), getSettings(), listMolds(), getBaseMods(), getModelOrder()]);
  const molds = allMolds.filter(m => m.active !== false);
  await Viewer3D.registerMolds(molds, { lazy: true });
  let PL = Viewer3D.products(molds, true)
    .filter(p => p.mold || ((bm[p.id] || {}).active !== false && !(bm[p.id] || {}).deleted))
    .map(p => { const o = p.mold ? {} : bm[p.id] || {}; return { ...p, name: (o.name || '').trim() || p.name, info: (o.info || '').trim() || p.info, price: o.price > 0 ? Number(o.price) : p.price, src: (!p.mold && o.photo) ? o.photo : p.src }; });
  if (!PL.length) PL = Viewer3D.products([], true);
  // orden definido en Admin → Moldes 3D; lo no listado va al final
  PL = PL.map((p, i) => [p, order.indexOf(p.id) < 0 ? 1e6 + i : order.indexOf(p.id)]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
  // Si se llega desde un producto (#/personalizar?prod=ID): se preselecciona su modelo 3D y se toma su nombre y precio
  const target = wantId ? prods.find(x => x.id === wantId && x.active) : null;
  let tKind = null;
  if (target) {
    const tc = cats.find(c => c.id === target.category), nm = String(target.name || '').trim().toLowerCase();
    const k = Viewer3D.kindOf(target.name) || Viewer3D.kindOf(tc && tc.name);
    const hit = PL.find(x => String(x.name || '').trim().toLowerCase() === nm) || (k && (PL.find(x => x.id === k) || PL.find(x => x.ik === k))) || PL[0];
    tKind = hit && hit.id;
  }
  return { cats, prods, st, PL, target, tKind };
}

function paintEditor(v, cv) {
  const ctx = cv.getContext('2d');
  const W = Math.round(cv.clientWidth * (devicePixelRatio || 1)) || 600, H = Math.max(40, Math.round(W / v.ratio));
  const tmp = document.createElement('canvas'); v.drawDecal(tmp, W); cv.width = W; cv.height = H;
  const col = v.baseColor; ctx.fillStyle = `rgb(${col.map(c => Math.round(c * 255)).join(',')})`; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(tmp, 0, 0);
  if (v.clip === 'circle') { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.min(W, H) / 2 - 1, 0, Math.PI * 2, true); ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fill('evenodd'); ctx.restore(); }
  ctx.strokeStyle = 'rgba(255,95,162,.7)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(1, 1, W - 2, H - 2);
  if (v.wrap) {
    ctx.beginPath(); ctx.moveTo(W / 4, 0); ctx.lineTo(W / 4, H); ctx.moveTo(W * .75, 0); ctx.lineTo(W * .75, H); ctx.strokeStyle = 'rgba(61,143,232,.45)'; ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle = 'rgba(61,143,232,.8)'; ctx.font = `800 ${Math.max(11, W / 45)}px Nunito, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('FRENTE', W / 2, H - 8); ctx.fillText('atrás', W / 8, H - 8); ctx.fillText('atrás', W * .875, H - 8);
  }
  ctx.setLineDash([]);
}

const foldProps = toggle => ({
  role: 'button', tabIndex: 0,
  onClick: e => { if (!e.target.closest('button, input, a')) toggle(); },
  onKeyDown: e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); toggle(); } }
});

function Designer({ PL, target, tKind, cats, prods, st }) {
  const { Viewer3D } = viewerLib();
  const v3 = useRef(null), cvRef = useRef(null), edRef = useRef(null), drag = useRef(null);
  const [rev, bump] = useReducer(n => n + 1, 0); // el visor mantiene estado propio: cada cambio fuerza un re-render
  const [kind, setKind] = useState(tKind || PL[0].id);
  const [noGL, setNoGL] = useState(false), [image, setImage] = useState(''), [load3d, setLoad3d] = useState(true);
  const [qty, setQty] = useState('1'), [note, setNote] = useState(''), [err, setErr] = useState('');
  const [bg, setBg] = useState({ on: false, color: '#ffffff' }), [cmDraft, setCmDraft] = useState(null);
  const [phone] = useState(() => matchMedia('(max-width: 700px)').matches);
  const [fold, setFold] = useState({ how: phone, design: false, opts: phone, pick: phone, xtra: phone, dockMin: false, autoMin: false });
  const toggle = k => () => setFold(f => ({ ...f, [k]: !f[k] }));
  const dock = (f, open) => (open && !f.dockMin ? { ...f, dockMin: true, autoMin: true } : !open && f.autoMin ? { ...f, dockMin: false, autoMin: false } : f);
  const togglePick = () => setFold(f => { const n = { ...f, pick: !f.pick }; return phone ? dock(n, !n.pick) : n; });

  useEffect(() => {
    let v = null;
    try { v = Viewer3D.create(cvRef.current); } catch (e) { console.warn('3D no disponible', e); setNoGL(true); }
    v3.current = v; bump();
    addEventListener('resize', bump);
    return () => { removeEventListener('resize', bump); try { v && v.destroy(true); } catch { } v3.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let dead = false; setLoad3d(true);
    (async () => {
      try { await Viewer3D.ensure(kind); } catch (e) { console.warn(e); toast('No se pudo cargar este modelo 3D en este navegador.'); }
      if (dead) return;
      const v = v3.current;
      if (v) { v.setKind(kind); if (v.noBg) { setBg(b => ({ ...b, on: false })); v.setBg(false); } }
      setLoad3d(false); bump();
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  useLayoutEffect(() => { const v = v3.current, cv = edRef.current; if (v && cv && v.hasDesign) paintEditor(v, cv); }, [rev]);
  useEffect(() => { // wheel → escala de la capa (listener nativo no pasivo: React registra wheel como pasivo)
    const cv = edRef.current;
    const h = e => { const v = v3.current; if (!v || !v.get() || v.mode === 'pattern') return; e.preventDefault(); v.set({ s: v.get().s * Math.exp(-e.deltaY * .0015) }); bump(); };
    cv.addEventListener('wheel', h, { passive: false });
    return () => cv.removeEventListener('wheel', h);
  }, []);

  const v = v3.current;
  const prod = PL.find(p => p.id === kind) || PL[0];

  // Precio base: el del molde; si no, el del producto más barato de la categoría homónima; si no, el precio base global
  const basePrice = pid => {
    if (target && pid === tKind) return target.price;
    const p = PL.find(x => x.id === pid) || {}; if (p.price > 0) return p.price;
    const k = Viewer3D.kindOf(p.name || pid), ids = cats.filter(c => k && Viewer3D.kindOf(c.id + ' ' + c.name) === k).map(c => c.id);
    const ps = prods.filter(x => x.active && ids.includes(x.category)).map(x => x.price);
    return ps.length ? Math.min(...ps) : st.customBase;
  };
  const stickerUnit = Number(st.stickerPrice) > 0 ? Number(st.stickerPrice) : 5;
  const sheet = v && v.sheet ? v.sheetInfo : null;

  // Acciones sobre el visor (todas disparan re-render)
  const afterOpt = () => { if (v3.current && v3.current.noBg) { setBg(b => ({ ...b, on: false })); v3.current.setBg(false); } bump(); };
  const setOpt = (id, val) => { v.setOpt(id, val); afterOpt(); };
  const edSet = p => { v.set(p); bump(); };
  const pickKind = id => {
    if (phone) setFold(f => dock({ ...f, pick: true }, false));
    if (id !== kind) setKind(id);
  };
  const layerAct = (i, a) => {
    if (a === 'up') { v.select(i); v.move(1); } else if (a === 'dn') { v.select(i); v.move(-1); }
    else if (a === 'dup') v.duplicate(i); else if (a === 'del') v.remove(i); else v.select(i);
    bump();
  };
  const onFile = async e => {
    const input = e.target, f = input.files[0]; if (!f) return;
    setErr('');
    if (!f.type.startsWith('image/')) { setErr('Elige una imagen JPG o PNG.'); return; }
    if (f.size > 8 * 1048576) { setErr('La imagen pesa más de 8 MB; elige una más ligera.'); return; }
    try {
      if (v) { await v.addImage(await prepImage(f)); bump(); }
      else setImage(await viewerLib().Util.fileToDataURL(f, 800));
    } catch { setErr('No se pudo leer la imagen.'); }
    input.value = '';
  };
  const addText = () => { v.addText('Tu texto'); bump(); setTimeout(() => { const t = document.getElementById('pzText'); if (t) { t.focus(); t.select(); } }, 0); };
  const submit = e => {
    e.preventDefault(); setErr('');
    const item = { key: 'c' + Date.now(), custom: true, name: `Personalizado: ${target && kind === tKind ? target.name : prod.name}`, price: basePrice(kind), qty: Math.max(1, parseInt(qty) || 1), note: note.trim() };
    if (v) {
      if (!v.hasDesign) { setErr('Agrega una imagen o un texto a tu diseño primero.'); return; }
      item.image = v.snapshot(420); item.design = v.getDesign();
      const sh = item.design.sheet;
      if (sh) { sh.unit = stickerUnit; item.price = sh.count * stickerUnit; item.name += ` · Hoja ${sh.label} · ${sh.count} ${plural(sh.count)}`; }
    } else {
      if (!image) { setErr('Sube la imagen de tu diseño primero.'); return; }
      item.image = image;
    }
    addToCartRaw(item);
    toast('Diseño agregado al carrito');
    navigate('/carrito');
  };

  // Editor 2D: arrastre de la capa activa y handles
  const op = useRef(null);
  const grip = e => {
    const b = v && v.box && v.box(); if (!b) return null;
    const r = edRef.current.getBoundingClientRect(), w = b.w * r.width, h = b.h * r.height, cx = r.left + (.5 + b.x) * r.width, cy = r.top + (.5 + b.y) * r.height;
    const c = Math.cos(b.r), s = Math.sin(b.r), at = (lx, ly) => [cx + lx * c - ly * s, cy + lx * s + ly * c], tol = Math.max(14, r.width * b.hs * 1.4);
    const near = ([x, y]) => Math.hypot(e.clientX - x, e.clientY - y) <= tol;
    if (near(at(0, -h / 2 - r.width * b.rot))) return { mode: 'rot', cx, cy };
    if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([sx, sy]) => near(at(sx * w / 2, sy * h / 2)))) return { mode: 'scale', cx, cy };
    return null;
  };
  const down = e => {
    if (!v || v.mode === 'pattern') return;
    const cv = edRef.current, r = cv.getBoundingClientRect(), g = grip(e);
    cv.setPointerCapture(e.pointerId);
    if (g) {
      const t = v.get();
      op.current = { ...g, d0: Math.max(8, Math.hypot(e.clientX - g.cx, e.clientY - g.cy)), a0: Math.atan2(e.clientY - g.cy, e.clientX - g.cx), s0: t.s, r0: t.r || 0 };
      return;
    }
    const i = v.hit((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (i >= 0 && i !== v.active) { v.select(i); bump(); }
    op.current = { mode: 'move' }; drag.current = [e.clientX, e.clientY];
  };
  const move = e => {
    const o = op.current, cv = edRef.current;
    if (!o) { if (v && v.mode !== 'pattern' && cv) { const g = grip(e); cv.style.cursor = g ? (g.mode === 'rot' ? 'grab' : 'nwse-resize') : 'move'; } return; }
    if (!v || !v.get()) return;
    if (o.mode === 'scale') { edSet({ s: o.s0 * Math.hypot(e.clientX - o.cx, e.clientY - o.cy) / o.d0 }); return; }
    if (o.mode === 'rot') {
      let r = o.r0 + Math.atan2(e.clientY - o.cy, e.clientX - o.cx) - o.a0;
      if (e.shiftKey) r = Math.round(r / (Math.PI / 12)) * (Math.PI / 12);
      edSet({ r }); return;
    }
    if (!drag.current) return;
    const rc = cv.getBoundingClientRect(), t = v.get();
    edSet({ x: t.x + (e.clientX - drag.current[0]) / rc.width, y: t.y + (e.clientY - drag.current[1]) / rc.height }); drag.current = [e.clientX, e.clientY];
  };
  const up = () => { op.current = null; drag.current = null; };

  // Render
  const sch = v ? v.schema() : [], firstColor = (sch.find(o => o.t === 'color') || {}).id;
  const L = v ? v.get() : null, has = !!(v && v.hasDesign), txt = !!L && L.type === 'text';
  const can = !!(v && v.canPattern), pat = can && v.mode === 'pattern', p = v ? v.pat : null;
  const cm = v && v.sheet && L ? v.layerCm() : null;
  const sMax = L ? (v.maxS ? Math.round(v.maxS * 100) : Math.max(600, Math.ceil(v.coverS() * 125 / 50) * 50, Math.round(L.s * 100))) : 600;
  const hint = !v ? '' : v.mode === 'pattern' ? 'Así se repite tu patrón. Sube más imágenes para alternarlas y ajusta tamaño y separación.'
    : v.wrap ? 'Es la superficie desenrollada: lo que sale por un lado entra por el otro.'
    : v.sheet ? 'Esta es tu hoja: cada imagen se troquela con su borde blanco. Agrega más con «Agregar imagen», toca una y arrástrala o cambia su tamaño.'
    : v.cut ? 'El borde del producto sigue la silueta de tu dibujo. Toca una capa y arrástrala.'
    : 'Solo se imprime dentro de la zona marcada. Toca una capa y arrástrala.';
  const pickShut = fold.pick;

  return (
    <>
      <h1>Diseña algo <span className="pink">único</span></h1>
      <p className="muted pz-intro">Elige uno de nuestros productos y pon tus imágenes y textos en la zona de impresión, tal como los hacemos. ¡Tú decides el diseño!</p>
      {target && <p className="pz-for"><b>Personalizando:</b> {target.name} · {money(target.price)} MXN <a href={'#/producto?id=' + target.id}>Ver producto</a></p>}
      <SecHead title="¿Cómo funciona?" sub="" className={'pz-fold-h' + (fold.how ? ' shut' : '')} {...foldProps(toggle('how'))} />
      <div className={'steps' + (fold.how ? ' closed' : '')}>
        {STEPS.map(([b, t], k) => <div className="step" key={b}><span className="n">{k + 1}</span><b>{b}</b>{t}</div>)}
      </div>

      <div className="pz">
        <form id="cf" className={'panel' + (pickShut ? ' pick-closed' : '')} onSubmit={submit}>
          <label className={'f pz-pick-h' + (pickShut ? ' shut' : '')} aria-expanded={!pickShut} {...foldProps(togglePick)}>
            Producto a personalizar<span className="pz-cur" id="pzCur">{prod.name}</span><span className="pz-chg">Cambiar</span>
          </label>
          <div className="pz-prods" id="pzProds" role="radiogroup" aria-label="Producto a personalizar">
            {PL.map(x => (
              <button type="button" key={x.id} className={'pz-p' + (x.id === kind ? ' on' : '')} role="radio" aria-checked={x.id === kind} data-k={x.id} onClick={() => pickKind(x.id)}>
                <span className="pz-pi"><Icon name={'p_' + (x.ik || 'custom')} /></span><span className="pz-pn">{x.name}</span><i className="pz-ck"><Icon name="check" /></i>
              </button>))}
          </div>
          <p className="muted pz-info" id="pzInfo">{prod.info}</p>

          <div className={'pz-box' + (fold.design ? ' closed' : '')}>
            <div className="pz-box-h" {...foldProps(toggle('design'))}><b><span className="pz-n">1</span> Tu diseño</b></div>
            <div className="pz-mode" id="pzMode" role="radiogroup" aria-label="Estilo del diseño" hidden={!can}>
              {[['full', 'expand', 'Modelo completo', 'Tu imagen cubre todo el producto'], ['pattern', 'grid', 'Individual · patrón', 'Sube varias y se repiten']].map(([m, ic, b, s]) => {
                const on = m === (pat ? 'pattern' : 'full');
                return <button type="button" key={m} role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => { v.setMode(m); bump(); }}><Icon name={ic} /><span><b>{b}</b><small>{s}</small></span></button>;
              })}
            </div>
            <div className="pz-pat" id="pzPat" hidden={!pat}>
              {p && <>
                <Slider id="pzPS" label="Tamaño" min={8} max={120} value={Math.round(p.size * 100)} text={Math.round(p.size * 100) + '%'} onChange={val => { v.setPat({ size: val / 100 }); bump(); }} />
                <Slider id="pzPG" label="Separación" min={0} max={50} value={Math.round(p.gap * 100)} text={Math.round(p.gap * 100) + '%'} onChange={val => { v.setPat({ gap: val / 100 }); bump(); }} />
                <label className="pz-chk"><input type="checkbox" id="pzPT" checked={!!p.stagger} onChange={e => { v.setPat({ stagger: e.target.checked }); bump(); }} /> Alternar filas</label>
              </>}
            </div>
            <div className="pz-add">
              <Upload id="cFile" label="Agregar imagen" hint="JPG o PNG · puedes agregar varias" onChange={onFile} />
              <button type="button" className="btn ghost" id="pzAddText" hidden={noGL} onClick={addText}><Icon name="type" /> Agregar texto</button>
            </div>
            <img id="cPrev" className="preview" alt="Vista previa" src={image || undefined} hidden={!image} style={image ? { display: 'block' } : undefined} />
            <div className="pz-bg" id="pzBgRow" hidden={!v || v.noBg}>
              <label><input type="checkbox" id="pzBgOn" checked={bg.on} onChange={e => { setBg(b => ({ ...b, on: e.target.checked })); v.setBg(e.target.checked, bg.color); bump(); }} /> Fondo de color en el diseño</label>
              <input type="color" id="pzBgC" value={bg.color} aria-label="Color de fondo del diseño" onChange={e => { setBg({ on: true, color: e.target.value }); v.setBg(true, e.target.value); bump(); }} />
            </div>
            <div className="pz-layers" id="pzLayers">
              {has && v.layers().slice().reverse().map(l => (
                <div key={l.i} className={'pz-l' + (l.active ? ' on' : '')} data-i={l.i} onClick={() => layerAct(l.i)}>
                  <span className="pz-ln"><Icon name={l.type === 'img' ? 'image' : 'type'} /> {l.label}</span>
                  <span className="pz-la">
                    {[['up', 'up', 'Subir capa'], ['dn', 'down', 'Bajar capa'], ['dup', 'copy', 'Duplicar'], ['del', 'trash', 'Quitar']].map(([a, ic, t]) =>
                      <button type="button" key={a} title={t} onClick={e => { e.stopPropagation(); layerAct(l.i, a); }}><Icon name={ic} /></button>)}
                  </span>
                </div>))}
            </div>
            <div className="pz-ed" id="pzEd" hidden={!has}>
              <div className="pz-ed-h"><b>Acomoda tu diseño</b><span className="muted" id="pzEdHint">{hint}</span></div>
              <div className="pz-ed-wrap">
                <canvas id="pzEdCv" ref={edRef} aria-label="Zona de diseño: arrastra para mover; las esquinas cambian el tamaño y la bolita de arriba gira" style={{ touchAction: 'none', cursor: 'move', aspectRatio: has ? v.ratio : undefined }}
                  onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
              </div>
              <div id="pzAct" className={pat ? 'pat' : undefined} hidden={!L}>
                {L && <>
                  <div className="pz-txt" id="pzTxt" hidden={!txt}>
                    <textarea id="pzText" rows={2} placeholder="Escribe tu texto..." value={txt && L.text !== ' ' ? L.text : ''} onChange={e => edSet({ text: e.target.value || ' ' })} />
                    <div className="pz-txt-row">
                      <select id="pzFont" aria-label="Letra" value={txt ? L.font : ''} onChange={e => edSet({ font: e.target.value })}>{Viewer3D.FONTS.map(f => <option key={f[0]} value={f[0]}>{f[1]}</option>)}</select>
                      <input type="color" id="pzTc" aria-label="Color del texto" value={txt ? L.color : '#ff5fa2'} onChange={e => edSet({ color: e.target.value })} />
                      <label><input type="checkbox" id="pzBold" checked={txt && !!L.bold} onChange={e => edSet({ bold: e.target.checked })} /> Negrita</label>
                      <label><input type="checkbox" id="pzOut" checked={txt && !!L.outline} onChange={e => edSet({ outline: e.target.checked })} /> Borde blanco</label>
                    </div>
                  </div>
                  <Slider id="pzS" label="Tamaño" min={3} max={sMax} value={Math.round(L.s * 100)} text={Math.round(L.s * 100) + '%'} onChange={val => edSet({ s: val / 100 })} />
                  <div className="pz-r" id="pzCmRow" hidden={!cm}>
                    <span>Ancho real</span>{' '}
                    <input type="number" id="pzCm" min="0.5" step="0.1" inputMode="decimal" style={{ width: '5.5rem' }} aria-label="Ancho del sticker en centímetros" value={cmDraft ?? (cm ? cm[0] : '')} max={cm ? v.sheetInfo.cm[0] : undefined}
                      onChange={e => { setCmDraft(e.target.value); const n = parseFloat(e.target.value); if (n > 0) { v.setWidthCm(n); bump(); } }} onBlur={() => setCmDraft(null)} />{' '}
                    <span>cm</span>{' '}<small className="muted" id="pzCmInfo">{cm ? `× ${cm[1]} cm de alto` : ''}</small>
                  </div>
                  <Slider id="pzR" label="Giro" min={-180} max={180} value={Math.round(L.r * 180 / Math.PI)} text={Math.round(L.r * 180 / Math.PI) + '°'} onChange={val => edSet({ r: val * Math.PI / 180 })} />
                  <Slider id="pzA" label="Opacidad" min={5} max={100} value={Math.round(L.a * 100)} text={Math.round(L.a * 100) + '%'} onChange={val => edSet({ a: val / 100 })} />
                  <div className="pz-tools">
                    <button type="button" className="btn ghost sm" id="pzCover" hidden={txt || v.sheet} title="Llena toda la zona sin deformar la imagen (puede recortar los bordes)" onClick={() => { v.cover(); bump(); }}><Icon name="expand" /> Cubrir todo</button>
                    <button type="button" className="btn ghost sm" id="pzStretch" hidden={txt || v.sheet} title="Estira la imagen para llenar exactamente toda la zona" onClick={() => { v.stretch(); bump(); }}><Icon name="stretch" /> Estirar</button>
                    <button type="button" className="btn ghost sm" id="pzFit" onClick={() => { v.fit(); bump(); }}><Icon name="frame" /> Ajustar completa</button>
                    <button type="button" className="btn ghost sm" id="pzCenter" onClick={() => { v.center(); bump(); }}><Icon name="target" /> Centrar</button>
                    <button type="button" className="btn ghost sm" id="pzFlip" onClick={() => edSet({ flip: !L.flip })}><Icon name="mirror" /> Espejo</button>
                  </div>
                </>}
              </div>
            </div>
          </div>

          <div className={'pz-box' + (fold.opts ? ' closed' : '')} id="pzOptBox" hidden={noGL || !sch.length}>
            <div className="pz-box-h" {...foldProps(toggle('opts'))}><b><span className="pz-n">2</span> Opciones del producto</b>
              <button type="button" className="btn ghost sm" id="pzOptReset" onClick={() => { v.resetOpts(); afterOpt(); }}><Icon name="undo" /> Restablecer</button></div>
            <div className="pz-opts" id="pzOpts">
              {sch.map(o => {
                if (o.t === 'range') return (
                  <label className="pz-o" key={o.id} htmlFor={'pzo-' + o.id}><span>{o.label} <output>{o.text}</output></span>
                    <Range id={'pzo-' + o.id} min={o.min} max={o.max} step={o.step} value={o.value} onChange={val => setOpt(o.id, val)} /></label>);
                if (o.t === 'color') return (
                  <div className="pz-o" key={o.id}><span>{o.label}</span>
                    <div className="pz-oc"><input type="color" value={o.value} aria-label={o.label} onChange={e => setOpt(o.id, e.target.value)} />
                      {o.id === firstColor && SWATCH.map(c => <button type="button" key={c} className="sw" style={{ background: c }} aria-label={`Color ${c}`} onClick={() => setOpt(o.id, c)} />)}</div></div>);
                if (o.t === 'bool') return <label className="pz-o pz-ob" key={o.id}><input type="checkbox" checked={!!o.value} onChange={e => setOpt(o.id, e.target.checked)} /> {o.label}</label>;
                return (
                  <label className="pz-o" key={o.id}><span>{o.label}</span>
                    <select value={o.value} onChange={e => setOpt(o.id, e.target.value)}>{o.sel.map(s => <option key={s[0]} value={s[0]}>{s[1]}</option>)}</select></label>);
              })}
            </div>
          </div>

          <div className={'pz-xtra' + (fold.xtra ? ' closed' : '')} id="pzXtra">
            <label className={'f' + (fold.xtra ? ' shut' : '')} aria-expanded={!fold.xtra} {...foldProps(toggle('xtra'))}>Indicaciones extra (opcional)</label>
            <textarea id="cNote" placeholder="Cuéntanos cualquier detalle que quieras que cuidemos..." value={note} onChange={e => setNote(e.target.value)} />
          </div>
          <div className="row2">
            <div><label className="f" htmlFor="cQty">Cantidad</label><input type="number" id="cQty" min="1" max="50" value={qty} onChange={e => setQty(e.target.value)} /></div>
            <div><label className="f" id="cPriceL">{sheet ? 'Precio de la hoja' : 'Precio base c/u'}</label>
              <div className="price" id="cPrice" style={{ paddingTop: 6 }}>{money(sheet ? sheet.count * stickerUnit : basePrice(kind))}</div>
              <small className="muted" id="cPriceD">{sheet ? `${sheet.count} ${plural(sheet.count)} × ${money(stickerUnit)} c/u · Hoja ${sheet.label}` : ''}</small></div>
          </div>
          <p className="muted">El precio final se confirma al revisar tu diseño.</p>
          <div className="err" id="cErr">{err}</div>
          <button className="btn block" type="submit">Crear mi diseño</button>
        </form>

        <aside className={'panel pz-3d' + (fold.dockMin ? ' min' : '')}>
          <div className="pz-3d-h"><h2>Vista previa en 3D</h2>
            <button type="button" className="btn ghost sm pz-3d-t" id="pz3dT" aria-expanded={!fold.dockMin} onClick={() => setFold(f => ({ ...f, autoMin: false, dockMin: !f.dockMin }))}>{fold.dockMin ? 'Mostrar' : 'Ocultar'}</button></div>
          <div className="pz-stage"><canvas id="pz3d" ref={cvRef} hidden={noGL} aria-label="Modelo 3D de tu producto" /><V3Loading show={load3d && !noGL} /><div className="pz-nogl" id="pzNo" hidden={!noGL}>Tu navegador no pudo abrir el visor 3D. Aun así tu diseño se guardará bien</div></div>
          <p className="muted pz-hint">Arrastra para girar · rueda o pellizco para acercar · doble clic para volver</p>
          <div className="pz-ref" id="pzRefBox"><img id="pzRef" src={prod.src} alt={prod.name} /><span>Producto real de referencia</span></div>
          <div className="pz-tools" id="pzCam" hidden={noGL}>
            <button type="button" className="btn ghost sm" id="pzAuto" onClick={() => { v.setAuto(!v.auto); bump(); }}><Icon name="spin" /><span>Giro<span className="pz-x"> automático</span>: {v && v.auto ? 'sí' : 'no'}</span></button>
            <button type="button" className="btn ghost sm" id="pzReset" onClick={() => v.reset()}><Icon name="undo" /> De frente</button>
            <button type="button" className="btn ghost sm" id="pzBack" onClick={() => { v.view('back'); bump(); }}><Icon name="flip3d" /> Ver atrás</button>
          </div>
          <p className="muted pz-note">Es una referencia: el acabado final puede variar un poco.</p>
        </aside>
      </div>
    </>
  );
}

export default function Personalize() {
  const { params } = useRoute();
  const wantId = params.get('prod') || '';
  const { data, error } = useAsync(() => loadCatalog(wantId), [wantId]);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  return <Designer key={wantId} {...data} />;
}