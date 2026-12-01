import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import './slideEditor.css';

// Compositor de imágenes (portada, Nosotros, foto de producto): transformación del fondo y capas de imagen superpuestas.
// Interacción: arrastre (traslación), esquinas (escala uniforme), lados (ancho/alto; sy = escala vertical)
// y handle superior (rotación).
// state = { image, fit: { x, y, z, sy?, free? }, layers: [{ src, x, y, w, r, sy? }] } se muta in situ (lo lee quien persiste);
// onChange() notifica cada cambio. Para reiniciar con otro state, el padre cambia la key del componente.
const MAX_LAYERS = 6;
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ICON_UP = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>;

const readImage = (file, max, q) => new Promise((res, rej) => {
  const r = new FileReader(); r.onerror = rej;
  r.onload = () => {
    const im = new Image(); im.onerror = rej;
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const alpha = /png|webp|gif|svg/i.test(file.type); res({ url: alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', q), w: im.width, h: im.height });
    };
    im.src = r.result;
  };
  r.readAsDataURL(file);
});
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

export async function bakeComposition(state, S) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
  if (state.image) {
    const im = await loadImg(state.image), f = state.fit, k = (state.contain ? Math.min : Math.max)(S / im.width, S / im.height), dw = im.width * k, dh = im.height * k;
    g.save(); g.translate(S / 2 + (f.x - 50) / 100 * S, S / 2 + (f.y - 50) / 100 * S); g.scale(f.z, f.z * (f.sy || 1)); g.drawImage(im, -dw / 2, -dh / 2, dw, dh); g.restore();
  }
  for (const l of state.layers) {
    const im = await loadImg(l.src), w = l.w / 100 * S, h = w * im.height / im.width;
    g.save(); g.translate(l.x / 100 * S, l.y / 100 * S); g.rotate((l.r || 0) * Math.PI / 180); g.scale(1, l.sy || 1); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
  }
  return c.toDataURL('image/jpeg', .88);
}

export default function SlideComposer({ state, opt = {}, onChange }) {
  const free = !!opt.free, ZMIN = opt.zmin || .25, ZMAX = opt.zmax || 3, DEF = opt.defFit || { x: 0, y: 50, z: 1 };
  const [, bump] = useReducer(n => n + 1, 0);
  const [sel, setSelState] = useState(() => (opt.autoSel && state.image ? -1 : -2)); // -2 ninguna · -1 fondo · n = capa n
  const [warn, setWarn] = useState({ text: '', cls: '' });
  const selR = useRef(sel), wrap = useRef(null), stage = useRef(null), selBox = useRef(null), layEls = useRef([]), drag = useRef(null);
  const setSel = n => { selR.current = n; setSelState(n); };
  useState(() => { state.fit = Object.assign({}, DEF, state.fit); state.layers = Array.isArray(state.layers) ? state.layers : []; });
  const changed = () => { bump(); if (opt.onChange) opt.onChange(); if (onChange) onChange(); };
  const repaint = () => bump();

  // El fondo admite traslación libre (free); los ajustes con el encuadre antiguo (x, y = posición) se migran en el primer cambio
  const isFree = () => free || !!state.fit.free;
  const toFree = f => { const z = +f.z || 1; return { x: 50 + (1 - z) * ((+f.x || 0) - 50), y: 50 + (1 - z) * ((f.y == null ? 50 : +f.y) - 50), z, sy: 1, free: true }; };
  const ensureFree = () => { if (!isFree()) state.fit = toFree(state.fit); };
  const bgStyle = f => (isFree()
    ? { transform: `translate(${f.x - 50}%,${f.y - 50}%) scale(${f.z},${f.z * (f.sy || 1)})`, transformOrigin: '50% 50%' }
    : { objectPosition: `${f.x}% ${f.y}%`, transform: `scale(${f.z})`, transformOrigin: `${f.x}% ${f.y}%` });
  const lTf = l => `translate(-50%,-50%) rotate(${l.r || 0}deg) scale(1,${l.sy || 1})`;

  // Caja de selección con handles (posicionada a partir de las medidas del canvas)
  const SZ = () => { const r = stage.current.getBoundingClientRect(); return { l: r.left, t: r.top, W: r.width, H: r.height }; };
  const layerAr = i => { const im = layEls.current[i] && layEls.current[i].querySelector('img'); return im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : .75; };
  const geom = () => {
    const { W, H } = SZ(), s = selR.current; if (!W) return null;
    if (s === -1 && state.image) { const f = isFree() ? state.fit : toFree(state.fit); return { cx: W / 2 + (f.x - 50) / 100 * W, cy: H / 2 + (f.y - 50) / 100 * H, w: W * f.z, h: H * f.z * (f.sy || 1), r: 0 }; }
    if (s >= 0 && state.layers[s]) { const l = state.layers[s], w = l.w / 100 * W; return { cx: l.x / 100 * W, cy: l.y / 100 * H, w, h: w * layerAr(s) * (l.sy || 1), r: l.r || 0 }; }
    return null;
  };
  const paintSel = () => {
    const el = selBox.current; if (!el || !stage.current) return;
    const g = geom(); if (!g) { el.hidden = true; return; }
    el.hidden = false; el.classList.toggle('nr', selR.current === -1);
    el.style.cssText = `left:${g.cx}px;top:${g.cy}px;width:${g.w}px;height:${g.h}px;transform:translate(-50%,-50%) rotate(${g.r}deg)`;
  };
  useLayoutEffect(paintSel);
  useEffect(() => { if (!window.ResizeObserver) return; const ro = new ResizeObserver(() => paintSel()); ro.observe(stage.current); return () => ro.disconnect(); }, []); // eslint-disable-line

  useEffect(() => { // wheel → zoom del fondo (listener nativo no pasivo: React registra wheel como pasivo)
    const el = stage.current;
    const h = e => {
      const s = selR.current;
      if (!state.image || s >= 0 || (!free && s !== -1)) return;
      e.preventDefault(); ensureFree(); if (s !== -1) setSel(-1);
      state.fit.z = clamp(state.fit.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), ZMIN, ZMAX); changed();
    };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []); // eslint-disable-line

  // Drag / resize / rotate
  const down = e => {
    const hd = e.target.closest('.hc-hd'), lEl = e.target.closest('.hc-l'), z = SZ(), w = wrap.current;
    if (hd) { const g = geom(); if (!g) return; drag.current = { t: 'hd', d: hd.dataset.d, px: e.clientX, py: e.clientY, g, z, ar: selR.current >= 0 ? layerAr(selR.current) : 0 }; e.preventDefault(); w.setPointerCapture(e.pointerId); return; }
    if (lEl) {
      const i = +lEl.dataset.i; if (selR.current !== i) setSel(i);
      const l = state.layers[i]; drag.current = { t: 'move', i, px: e.clientX, py: e.clientY, x0: l.x, y0: l.y, z };
      e.preventDefault(); w.setPointerCapture(e.pointerId);
    } else if (e.target.closest('.hc-stage')) {
      if (state.image) { if (selR.current !== -1) setSel(-1); drag.current = { t: 'bg', px: e.clientX, py: e.clientY, z }; e.preventDefault(); w.setPointerCapture(e.pointerId); }
      else setSel(-2);
    }
  };
  const move = e => {
    const d = drag.current; if (!d) return;
    const z = d.z, dx = e.clientX - d.px, dy = e.clientY - d.py, s = selR.current;
    if (d.t === 'move') { const l = state.layers[d.i]; l.x = clamp(d.x0 + dx / z.W * 100, -10, 110); l.y = clamp(d.y0 + dy / z.H * 100, -10, 110); }
    else if (d.t === 'bg') {
      if (!d.conv) { ensureFree(); d.x0 = state.fit.x; d.y0 = state.fit.y; d.conv = 1; }
      const f = state.fit; f.x = clamp(d.x0 + dx / z.W * 100, -150, 250); f.y = clamp(d.y0 + dy / z.H * 100, -150, 250);
    } else if (d.t === 'hd') {
      const g = d.g, rad = g.r * Math.PI / 180, c = Math.cos(rad), sn = Math.sin(rad), dir = d.d;
      if (s === -1 && !d.conv) { ensureFree(); d.conv = 1; }
      if (dir === 'rot') {
        if (s < 0) return;
        let a = Math.atan2(e.clientY - (z.t + g.cy), e.clientX - (z.l + g.cx)) * 180 / Math.PI + 90; if (a > 180) a -= 360;
        if (e.shiftKey) a = Math.round(a / 15) * 15; else for (const t of [0, 90, -90, 180, -180]) if (Math.abs(a - t) < 3) a = t;
        state.layers[s].r = Math.round(a * 10) / 10; repaint(); return;
      }
      const ldx = dx * c + dy * sn, ldy = -dx * sn + dy * c; let nw = g.w, nh = g.h;
      if (dir.includes('e')) nw = g.w + ldx; if (dir.includes('w')) nw = g.w - ldx; if (dir.includes('s')) nh = g.h + ldy; if (dir.includes('n')) nh = g.h - ldy;
      const MIN = 14;
      if (dir.length === 2 && !e.shiftKey) { let k = Math.max(nw / g.w, nh / g.h); k = Math.max(k, MIN / Math.min(g.w, g.h)); nw = g.w * k; nh = g.h * k; }
      nw = Math.max(MIN, nw); nh = Math.max(MIN, nh);
      const lsx = dir.includes('e') ? (nw - g.w) / 2 : dir.includes('w') ? -(nw - g.w) / 2 : 0, lsy = dir.includes('s') ? (nh - g.h) / 2 : dir.includes('n') ? -(nh - g.h) / 2 : 0;
      const cx = g.cx + lsx * c - lsy * sn, cy = g.cy + lsx * sn + lsy * c;
      if (s >= 0) { const l = state.layers[s]; l.w = clamp(nw / z.W * 100, 2, 400); l.sy = Math.round(clamp(nh / (l.w / 100 * z.W * d.ar), .05, 20) * 1000) / 1000; l.x = cx / z.W * 100; l.y = cy / z.H * 100; }
      else { const f = state.fit; f.z = clamp(nw / z.W, .05, 8); f.sy = Math.round(clamp(nh / (z.H * f.z), .05, 20) * 1000) / 1000; f.x = 50 + (cx - z.W / 2) / z.W * 100; f.y = 50 + (cy - z.H / 2) / z.H * 100; }
    }
    repaint();
  };
  const end = () => { if (drag.current) { drag.current = null; changed(); } };
  const onKey = e => { const s = selR.current; if (s >= 0 && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); state.layers.splice(s, 1); setSel(-2); changed(); } };

  // Acciones de la capa seleccionada
  const act = a => {
    const s = selR.current, setZ = z => { ensureFree(); state.fit.z = clamp(z, ZMIN, ZMAX); };
    if (a === 'zin') { setZ((state.fit.z || 1) * 1.15); return changed(); }
    if (a === 'zout') { setZ((state.fit.z || 1) / 1.15); return changed(); }
    if (a === 'fitall') {
      const im = stage.current.querySelector('.hc-bgwrap img');
      if (im && im.naturalWidth) { const ar = im.naturalWidth / im.naturalHeight; state.fit = { x: 50, y: 50, z: clamp(Math.min(ar, 1 / ar), ZMIN, ZMAX), sy: 1, free: true }; changed(); }
      return;
    }
    if (a === 'bgreset') state.fit = Object.assign({}, DEF);
    else if (a === 'unstretch' && s === -1) { ensureFree(); state.fit.sy = 1; }
    else if (s >= 0) {
      const L = state.layers, l = L[s];
      if (a === 'del') { L.splice(s, 1); setSel(-2); } else if (a === 'center') { l.x = 50; l.y = 50; }
      else if (a === 'unstretch') l.sy = 1;
      else if (a === 'rot90') { let r = Math.round(((l.r || 0) + 90) % 360); if (r > 180) r -= 360; l.r = r; }
      else if (a === 'norot') l.r = 0;
      else if (a === 'front') { L.splice(s, 1); L.push(l); setSel(L.length - 1); } else if (a === 'back') { L.splice(s, 1); L.unshift(l); setSel(0); }
    }
    changed();
  };
  const say = (text, cls) => setWarn({ text: text || '', cls: cls || '' });
  const onBgFile = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!f.type.startsWith('image/')) return say('Ese archivo no es una imagen. Usa JPG o PNG.');
    if (f.size > 5 * 1048576) return say('Pesa más de 5 MB. Redúcela e inténtalo de nuevo.');
    try {
      const r = await readImage(f, opt.bgMax || 1600, .8); state.image = r.url; state.fit = Object.assign({}, DEF); setSel(-1);
      const mw = opt.minW || 1200;
      say(r.w < mw ? `Tu imagen mide ${r.w}×${r.h} px: es pequeña y puede verse borrosa (recomendado ${opt.recTxt || '1600×530'}).` : `Tamaño correcto (${r.w}×${r.h} px).`, r.w < mw ? 'warn' : 'ok');
      changed();
    } catch { say('No se pudo leer la imagen. Prueba con JPG o PNG.'); }
  };
  const onAddFiles = async e => {
    const fs = [...e.target.files]; e.target.value = '';
    for (const f of fs) {
      if (state.layers.length >= MAX_LAYERS) { say(`Máximo ${MAX_LAYERS} imágenes extra por diapositiva.`); break; }
      if (!f.type.startsWith('image/')) { say('Ese archivo no es una imagen.'); continue; }
      if (f.size > 5 * 1048576) { say('Una imagen pesa más de 5 MB.'); continue; }
      try { const r = await readImage(f, 900, .85), asp = r.w / r.h; state.layers.push({ src: r.url, x: 25 + state.layers.length * 6, y: 50, w: clamp(asp > 1 ? 30 : 18, 8, 60), r: 0 }); setSel(state.layers.length - 1); say(''); }
      catch { say('No se pudo leer la imagen.'); }
    }
    changed();
  };

  const has = !!(state.image || state.layers.length);
  return (
    <>
      <div className={'hc-wrap ' + (opt.contain ? 'ctr' : '')} ref={wrap} style={opt.maxW ? { maxWidth: opt.maxW } : undefined}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <div className={'hc-stage ' + (opt.contain ? 'hc-contain' : '')} ref={stage} tabIndex={0} aria-label="Lienzo" style={opt.aspect ? { aspectRatio: opt.aspect } : undefined} onKeyDown={onKey}>
          <div className="hc-bgwrap">{state.image && <img key={state.image} src={state.image} alt="" draggable={false} onError={e => { e.currentTarget.style.display = 'none'; }} style={bgStyle(state.fit)} />}</div>
          <div className="hc-layers">
            {state.layers.map((l, i) => (
              <div key={i} ref={el => { layEls.current[i] = el; }} className={'hc-l ' + (i === sel ? 'sel' : '')} data-i={i} style={{ left: l.x + '%', top: l.y + '%', width: l.w + '%', transform: lTf(l) }}>
                <img src={l.src} alt="" draggable={false} onLoad={paintSel} />
              </div>))}
          </div>
          {opt.zone !== false && <span className={'ig-zone ' + (opt.zone || 'right')}><i>{opt.zoneTxt || 'Aquí va el texto'}</i></span>}
          <div className="hc-empty" hidden={has}><b>{opt.sizeTxt || '1600 × 530 px'}</b><span>{opt.emptyTxt || 'Sube un fondo o agrega imágenes'}</span></div>
        </div>
        <div className="hc-sel" ref={selBox}>{HANDLES.map(d => <i key={d} className={'hc-hd ' + d} data-d={d} />)}<i className="hc-hd rot" data-d="rot" title="Girar" /></div>
      </div>
      <div className="hc-bar">
        <label className="hc-btn"><input type="file" accept="image/*" className="hc-bgfile" hidden onChange={onBgFile} />{ICON_UP}<span>{opt.bgLabel || 'Imagen de fondo'}</span></label>
        <label className="hc-btn alt"><input type="file" accept="image/*" className="hc-addfile" hidden multiple onChange={onAddFiles} /><b>+</b><span>Agregar imagen</span></label>
        <button type="button" className="hc-btn ghost hc-rmbg" hidden={!state.image} onClick={() => { state.image = ''; state.fit = Object.assign({}, DEF); if (sel === -1) setSel(-2); changed(); }}>{opt.rmLabel || 'Quitar fondo'}</button>
      </div>
      <div className="hc-ctl" hidden={sel === -2}>
        {sel === -1 && <>
          <div className="hc-ct"><b>{opt.bgName || 'Fondo'}</b><span>Arrástrala para moverla. Arrastra una esquina para agrandarla o achicarla y los puntos de los lados para cambiar solo el ancho o el alto.</span></div>
          <div className="hc-a"><button type="button" className="hc-btn ghost" onClick={() => act('zout')}>− Alejar</button><button type="button" className="hc-btn ghost" onClick={() => act('zin')}>+ Acercar</button>
            {free && <button type="button" className="hc-btn ghost" onClick={() => act('fitall')}>Ver foto completa</button>}
            <button type="button" className="hc-btn ghost" onClick={() => act('unstretch')}>Proporción original</button><button type="button" className="hc-btn ghost" onClick={() => act('bgreset')}>Restablecer encuadre</button></div></>}
        {sel >= 0 && <>
          <div className="hc-ct"><b>Imagen {sel + 1}</b><span>Arrástrala para moverla · esquina: agrandar o achicar · puntos de los lados: solo ancho o alto · círculo de arriba: girar</span></div>
          <div className="hc-a">{[['unstretch', 'Proporción original'], ['rot90', 'Girar 90°'], ['norot', 'Sin giro'], ['front', 'Traer al frente'], ['back', 'Enviar atrás'], ['center', 'Centrar']].map(([a, l]) => <button type="button" key={a} className="hc-btn ghost" onClick={() => act(a)}>{l}</button>)}
            <button type="button" className="hc-btn danger" onClick={() => act('del')}>Quitar</button></div></>}
      </div>
      <p className="hc-hint">Toca o haz clic en una imagen para seleccionarla y arrástrala para moverla. Arrastra una <b>esquina</b> para agrandarla o achicarla, los <b>puntos de los lados</b> para cambiar solo el ancho o el alto, y el <b>círculo de arriba</b> para girarla.</p>
      <p className={'hc-warn ig-warn ' + warn.cls}>{warn.text}</p>
    </>
  );
}
