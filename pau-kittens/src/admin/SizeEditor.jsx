import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { viewerLib } from '../lib/scripts';
import { IMG_MAX_MB } from './imgSpecs';
import './sizeEditor.css';

// Editor de encuadre de imagen (categorías y subcategorías).
// Arrastre: traslación. Esquinas: escala proporcional. Lados: solo ancho o solo alto
// (Shift en una esquina permite deformar). Wheel: zoom. Lo visible en el cuadro es lo que se rasteriza (bake).
// API por ref: { hasImage(), setSrc(url), say(texto, 'bad' | 'warn' | 'ok'), bake() }
const MINP = 6, MAXP = 500;
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const dims = f => new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { res([i.naturalWidth, i.naturalHeight]); URL.revokeObjectURL(u); }; i.onerror = rej; i.src = u; });
// fit = contenida en el cuadro · fill = cubre el cuadro (puede recortar)
const placed = (s, mode) => {
  const ar = s.nw / s.nh, n = { ...s };
  if ((mode === 'fit') === (ar >= 1)) { n.w = 100; n.h = 100 / ar; } else { n.h = 100; n.w = 100 * ar; }
  n.x = (100 - n.w) / 2; n.y = (100 - n.h) / 2; return n;
};

export default function SizeEditor({ S = 600, minW = 300, ref }) {
  const [st, setSt] = useState({ src: '', nw: 0, nh: 0, x: 0, y: 0, w: 100, h: 100 });
  const [msg, setMsg] = useState({ text: '', cls: '' });
  const cur = useRef(st), ce = useRef(null), stage = useRef(null), drag = useRef(null);
  const update = n => { cur.current = n; setSt(n); };
  const say = (text, cls) => setMsg({ text: text || '', cls: cls || '' });
  const setSrc = async src => { const i = await loadImg(src); update(placed({ ...cur.current, src, nw: i.naturalWidth, nh: i.naturalHeight }, 'fit')); };
  const bake = async () => {
    const s = cur.current, i = await loadImg(s.src), c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); g.imageSmoothingQuality = 'high';
    g.drawImage(i, s.x / 100 * S, s.y / 100 * S, s.w / 100 * S, s.h / 100 * S);
    return c.toDataURL('image/jpeg', 0.9);
  };
  useImperativeHandle(ref, () => ({ hasImage: () => !!cur.current.src, setSrc, say, bake }), []); // eslint-disable-line

  useEffect(() => { // wheel → zoom (listener nativo no pasivo: React registra wheel como pasivo)
    const el = ce.current;
    const h = e => {
      const s = cur.current; if (!s.src) return; e.preventDefault();
      const f = e.deltaY < 0 ? 1.06 : 1 / 1.06, w = s.w * f, hh = s.h * f;
      if (w < MINP || hh < MINP || w > MAXP || hh > MAXP) return;
      update({ ...s, x: s.x + (s.w - w) / 2, y: s.y + (s.h - hh) / 2, w, h: hh });
    };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []);

  const onFile = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; say('');
    if (!f.type.startsWith('image/')) return say('Ese archivo no es una imagen. Usa JPG o PNG.', 'bad');
    if (f.size > IMG_MAX_MB * 1048576) return say(`Pesa ${(f.size / 1048576).toFixed(1)} MB y el máximo es ${IMG_MAX_MB} MB. Redúcela e inténtalo de nuevo.`, 'bad');
    try {
      const [url, d] = await Promise.all([viewerLib().Util.fileToDataURL(f, 1400, 0.9), dims(f)]);
      await setSrc(url);
      say(d[0] < minW ? `Tu imagen mide ${d[0]}×${d[1]} px: es pequeña y puede verse borrosa (recomendado ${S}×${S}).` : `Tamaño correcto (${d[0]}×${d[1]} px).`, d[0] < minW ? 'warn' : 'ok');
    } catch { say('No se pudo leer la imagen. Prueba con JPG o PNG.', 'bad'); }
  };

  // Move / resize con pointer events
  const down = e => {
    const s = cur.current; if (!s.src) return;
    const hd = e.target.closest('.ce-h'), r = stage.current.getBoundingClientRect();
    drag.current = { dir: hd ? hd.dataset.h : 'move', px: e.clientX, py: e.clientY, W: r.width, H: r.height, x: s.x / 100 * r.width, y: s.y / 100 * r.height, w: s.w / 100 * r.width, h: s.h / 100 * r.height };
    e.preventDefault(); ce.current.setPointerCapture(e.pointerId);
  };
  const move = e => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.px, dy = e.clientY - d.py, min = d.W * MINP / 100, max = d.W * MAXP / 100;
    let x = d.x, y = d.y, w = d.w, h = d.h;
    if (d.dir === 'move') { x += dx; y += dy; }
    else if (d.dir.length === 2 && !e.shiftKey) {
      const sx = d.dir.includes('w') ? -1 : 1, sy = d.dir.includes('n') ? -1 : 1;
      let k = Math.max((d.w + sx * dx) / d.w, (d.h + sy * dy) / d.h);
      k = Math.min(Math.max(k, min / Math.min(d.w, d.h)), max / Math.max(d.w, d.h));
      w = d.w * k; h = d.h * k; if (sx < 0) x = d.x + d.w - w; if (sy < 0) y = d.y + d.h - h;
    } else {
      const c = v => Math.min(max, Math.max(min, v));
      if (d.dir.includes('e')) w = c(d.w + dx);
      if (d.dir.includes('w')) { w = c(d.w - dx); x = d.x + d.w - w; }
      if (d.dir.includes('s')) h = c(d.h + dy);
      if (d.dir.includes('n')) { h = c(d.h - dy); y = d.y + d.h - h; }
    }
    update({ ...cur.current, x: x / d.W * 100, y: y / d.H * 100, w: w / d.W * 100, h: h / d.H * 100 });
  };
  const end = () => { drag.current = null; };

  const has = !!st.src, pos = { left: st.x + '%', top: st.y + '%', width: st.w + '%', height: st.h + '%' };
  return (
    <>
      <div className={'ce' + (has ? ' has' : '')} ref={ce} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <div className="ce-stage" ref={stage}>
          <img className="ce-img" alt="" draggable={false} hidden={!has} src={st.src || undefined} style={has ? pos : undefined} />
          <div className="ce-empty" hidden={has}><b>{S} × {S} px</b><span>Elige una imagen para empezar</span></div>
        </div>
        <div className="ce-box" hidden={!has} style={has ? pos : undefined}>{['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(h => <span key={h} className={'ce-h ' + h} data-h={h} />)}</div>
      </div>
      <p className="ce-cap">Cuadro final · {S} × {S} px</p>
      <div className="ce-bar">
        <label className="btn sm" style={{ cursor: 'pointer' }}><input type="file" accept="image/*" hidden onChange={onFile} /><span>Elegir imagen</span></label>
        <button type="button" className="btn sm ghost" hidden={!has} onClick={() => update(placed(cur.current, 'fit'))}>Ver completa</button>
        <button type="button" className="btn sm ghost" hidden={!has} onClick={() => update(placed(cur.current, 'fill'))}>Llenar cuadro</button>
        <button type="button" className="btn sm danger" hidden={!has} onClick={() => { update({ ...cur.current, src: '' }); say(''); }}>Quitar</button>
      </div>
      <p className="muted ce-tip">Arrastra la imagen para moverla. Arrastra una <b>esquina</b> para agrandar o achicar sin deformar, y los puntos de los <b>lados</b> para cambiar solo el ancho o el alto. La rueda del mouse hace zoom. <b>Lo que ves dentro del cuadro es exactamente lo que se guarda.</b></p>
      <p className={'ig-warn ' + msg.cls}>{msg.text}</p>
    </>
  );
}
