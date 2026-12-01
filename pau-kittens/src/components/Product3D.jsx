import { useEffect, useRef, useState } from 'react';
import { loadViewer3d } from '../lib/scripts';
import { Icon } from './Icon';
import { V3Loading } from './common';

// Visor 3D de producto (.glb subidos y pin/sticker generado a partir de la foto) sobre viewer3d.js (WebGL), cargado de forma diferida
async function applyModel(view, x, p, catName) {
  const { Viewer3D, Gen3D } = window.__v3 || {};
  if (x.gen) { await Gen3D.apply(view, Gen3D.config(p, catName), p.image); return; }
  const key = 'pm' + x.id;
  await Viewer3D.registerMolds([{ id: key, type: 'glb', name: x.name, glb: { id: x.id, size: x.size }, print: x.print || null, p: x.p }], { strict: true });
  view.setPlain(!x.design); view.setKind('m_' + key); view.reset();
  if (x.design) await view.setDesign({ ...x.design, kind: 'm_' + key });
}
// Los globales legacy (const en db.js y viewer3d.js) se resuelven tras cargar los scripts
const grab = () => { window.__v3 = { Viewer3D: Viewer3D, Gen3D: Gen3D }; };

export default function Product3D({ models, active, p, catName, onThumbs }) {
  const canvas = useRef(null), view = useRef(null);
  const [auto, setAuto] = useState(true), [card, setCard] = useState(true), [hasCard, setHasCard] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(true);

  useEffect(() => {
    let dead = false, tv = null, holder = null;
    const run = async () => {
      try {
        await loadViewer3d(); grab(); if (dead) return;
        holder = document.createElement('div'); holder.style.cssText = 'position:fixed;left:-9999px;top:0;width:240px;height:240px;pointer-events:none';
        const cv = document.createElement('canvas'); cv.style.cssText = 'width:240px;height:240px'; holder.appendChild(cv); document.body.appendChild(holder);
        tv = Viewer3D.create(cv); tv.setPlain(true); tv.setAuto(false);
        const out = [];
        for (let i = 0; i < models.length && !dead; i++) {
          try { await applyModel(tv, models[i], p, catName); await new Promise(r => setTimeout(r, 350)); out[i] = tv.snapshot(160); onThumbs([...out]); } catch { }
        }
      } catch (e) { console.warn('Miniaturas 3D', e); }
      finally { try { tv && tv.destroy(); } catch { } holder && holder.remove(); }
    };
    const idle = window.requestIdleCallback ? requestIdleCallback(run, { timeout: 2500 }) : setTimeout(run, 600);
    return () => { dead = true; window.requestIdleCallback ? cancelIdleCallback(idle) : clearTimeout(idle); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);

  useEffect(() => {
    if (active < 0) return;
    let dead = false; setMsg(''); setBusy(true);
    (async () => {
      try {
        await loadViewer3d(); grab(); if (dead) return;
        if (!view.current) { view.current = Viewer3D.create(canvas.current); view.current.setPlain(true); view.current.setAuto(true); }
        const v = view.current, x = models[active];
        await applyModel(v, x, p, catName);
        if (dead) return;
        v.setAuto(true); setAuto(true);
        setHasCard(!!(x.gen && x.gen.kind === 'pin' && v.schema().some(o => o.id === 'tarjeta')));
        setCard(true); setBusy(false);
      } catch (err) { console.warn('Modelo 3D', err); if (!dead) { setMsg('Este modelo 3D no está disponible en este navegador.'); setBusy(false); } }
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, p.id]);
  useEffect(() => () => { try { view.current && view.current.destroy(); } catch { } view.current = null; }, []);

  return (
    <div className="pd-3d" id="pd3d" hidden={active < 0}>
      <canvas id="pd3dc" ref={canvas} />
      <V3Loading show={busy && !msg && active >= 0} />
      {active >= 0 && models[active] && <span className="pd-3dname"><b>3D</b> {models[active].name}</span>}
      <div className="pd-3dbar">
        <button type="button" className={auto ? 'on' : ''} aria-pressed={auto} onClick={() => { const v = view.current; if (!v) return; v.setAuto(!v.auto); setAuto(v.auto); }}><Icon name="spin" /> Giro automático</button>
        <button type="button" onClick={() => { const v = view.current; if (!v) return; v.reset(); v.setAuto(false); setAuto(false); }}><Icon name="undo" /> Vista frontal</button>
        <button type="button" className={card ? 'on' : ''} aria-pressed={card} hidden={!hasCard} onClick={() => { const v = view.current; if (!v) return; v.setOpt('tarjeta', !card); setCard(!card); }}><Icon name="image" /> <span>{card ? 'Con tarjeta' : 'Sin tarjeta'}</span></button>
      </div>
      <span className="zoom-hint">Arrastra para girar · rueda para acercar</span>
      <p className="pd-3dmsg" id="pd3dm" hidden={!msg}>{msg}</p>
    </div>
  );
}