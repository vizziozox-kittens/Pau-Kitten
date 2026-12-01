import { useEffect, useRef, useState } from 'react';
import { saveProduct } from '../api/client';
import { viewerLib } from '../lib/scripts';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import Upload from '../components/Upload';
import Modal from './Modal';
import SlideComposer, { bakeComposition } from './SlideComposer';
import { adminLib } from './lib';
import { IMG_MAX_MB, IMG_SPECS } from './imgSpecs';

const BADGES = ['', 'Nuevo', 'Popular', 'Bestseller', 'Top ventas'];
const CARD_PRESETS = [['', 'Tamaño original'], ['5x5', '5 × 5 cm'], ['6x6', '6 × 6 cm'], ['7x7', '7 × 7 cm'], ['8x8', '8 × 8 cm'], ['10x10', '10 × 10 cm'], ['5x7', '5 × 7 cm'], ['6x9', '6 × 9 cm'], ['7x10', '7 × 10 cm'], ['custom', 'Personalizado…']];
const kRound = v => Math.round(Math.min(30, Math.max(2, v)) * 10) / 10;
const loadDims = f => new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { res([i.naturalWidth, i.naturalHeight]); URL.revokeObjectURL(u); }; i.onerror = rej; i.src = u; });

function ImageGuide({ spec, src, warn }) {
  const sp = IMG_SPECS[spec];
  return (
    <div className="ig" data-spec={spec}>
      <div className="ig-frame" style={{ aspectRatio: `${sp.w}/${sp.h}`, maxWidth: sp.w / sp.h <= 1.4 ? '15rem' : '100%' }}>
        {src ? <img src={src} alt="Vista previa" /> : <span className="ig-ph"><b>{sp.w} × {sp.h} px</b>Aquí se verá tu imagen</span>}
      </div>
      <p className="ig-info"><b>{sp.name}:</b> {sp.w}×{sp.h} px recomendado (mín. {sp.minW} px de ancho) · máx. {IMG_MAX_MB} MB · JPG o PNG</p>
      <p className="ig-tip">Foto cuadrada. Lo que ves dentro del cuadro es exactamente lo que se guarda.</p>
      <p className={'ig-warn ' + (warn.cls || '')}>{warn.text}</p>
    </div>
  );
}

function AdjustModal({ src, title, onApply, onClose }) {
  const state = useRef({ image: src || '', fit: { x: 50, y: 50, z: 1 }, layers: [], contain: true }).current;
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), S = 1000;
  const ok = async () => {
    setBusy(true); setErr('');
    try { await onApply(await bakeComposition(state, S)); onClose(); } catch (x) { setErr('No se pudo aplicar: ' + (x.message || 'intenta de nuevo')); setBusy(false); }
  };
  return (
    <Modal onClose={onClose}>
      <h2>{title}</h2><p className="muted" style={{ margin: '.2rem 0 .8rem' }}>Arrastra para mover; usa las esquinas para agrandar o achicar y los puntos de los lados para cambiar solo el ancho o el alto. También puedes agregar más imágenes encima. Al aplicar, todo se guarda como una sola foto.</p>
      <SlideComposer state={state} opt={{ contain: true, free: true, zmin: .25, zmax: 3, aspect: '1 / 1', maxW: '26rem', zone: false, defFit: { x: 50, y: 50, z: 1 }, sizeTxt: S + ' × ' + S + ' px', emptyTxt: 'Sube una foto o agrega imágenes', bgLabel: 'Cambiar foto', bgName: 'Foto', rmLabel: 'Quitar foto', minW: 600, bgMax: S, recTxt: S + '×' + S }} />
      <p className="ig-warn bad">{err}</p>
      <div className="acts" style={{ display: 'flex', gap: '.5rem', justifyContent: 'flex-end', marginTop: '.8rem' }}>
        <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button><button type="button" className="btn" disabled={busy} onClick={ok}>Aplicar</button></div>
    </Modal>
  );
}

export default function ProductForm({ product, cats, defCat, defSub, onClose, onSaved }) {
  const { Viewer3D, Gen3D, DB, Util } = viewerLib(), isNew = !product;
  const fixedCat = isNew && defCat ? cats.find(c => c.id === defCat) : null;
  const p0 = useRef(product || { name: '', desc: '', price: '', stock: 10, category: defCat != null && defCat !== '' ? defCat : (cats[0]?.id || ''), sub: defSub || '', emoji: '🐱', image: '', images: [], details: '', features: [], featured: false, active: true }).current;
  const [f, setF] = useState({ name: p0.name, desc: p0.desc, price: p0.price, stock: p0.stock, category: p0.category, sub: p0.sub || '', details: p0.details || '', features: (p0.features || []).join('\n'), badge: p0.badge || '', featured: !!p0.featured, active: !!p0.active });
  const set = k => e => setF(p => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const [image, setImage] = useState(p0.image), [extras, setExtras] = useState([...(p0.images || [])]), [models, setModels] = useState([...(p0.models || [])]);
  const [err, setErr] = useState(''), [warn, setWarn] = useState({ text: '', cls: '' }), [adjust, setAdjust] = useState(null), [busy, setBusy] = useState(false);
  const addedM = useRef(new Set()), removedM = useRef(new Set()), saved = useRef(false);

  // Foto principal (se hornea lo que muestra el editor)
  const comp = useRef({ image: p0.image || '', fit: undefined, layers: [], contain: true }).current;
  const [compKey, setCompKey] = useState(0), bakeT = useRef(0);
  const onPhoto = async e => {
    const input = e.target, file = input.files[0]; if (!file) return;
    const say = (text, cls) => setWarn({ text, cls: cls || '' }); say('');
    const sp = IMG_SPECS.product;
    if (!file.type.startsWith('image/')) { say('Ese archivo no es una imagen. Usa JPG o PNG.', 'bad'); input.value = ''; return; }
    if (file.size > IMG_MAX_MB * 1048576) { say(`Pesa ${(file.size / 1048576).toFixed(1)} MB y el máximo es ${IMG_MAX_MB} MB. Redúcela e inténtala de nuevo.`, 'bad'); input.value = ''; return; }
    try {
      const [url, dim] = await Promise.all([Util.fileToDataURL(file, 1000, 0.8), loadDims(file)]);
      const m = [];
      if (dim[0] < sp.minW) m.push(`Tu imagen mide ${dim[0]}×${dim[1]} px: es pequeña y puede verse borrosa (recomendado ${sp.w}×${sp.h}).`);
      if (Math.abs((dim[0] / dim[1]) / (sp.w / sp.h) - 1) > 0.15) m.push(`ℹ Su proporción es distinta (${dim[0]}×${dim[1]}): se recortará como ves en el marco.`);
      say(m.length ? m.join(' ') : `Tamaño correcto (${dim[0]}×${dim[1]} px).`, m.length ? 'warn' : 'ok');
      setImage(url); comp.image = url; comp.fit = undefined; comp.layers = []; setCompKey(k => k + 1);
    } catch { say('No se pudo leer la imagen. Prueba con JPG o PNG.', 'bad'); input.value = ''; }
  };
  const onComp = () => { clearTimeout(bakeT.current); bakeT.current = setTimeout(async () => { try { setImage((comp.image || comp.layers.length) ? await bakeComposition(comp, 1000) : ''); } catch { } }, 350); };
  const noImg = () => { setImage(''); setWarn({ text: '', cls: '' }); comp.image = ''; comp.fit = undefined; comp.layers = []; setCompKey(k => k + 1); };
  useEffect(() => () => clearTimeout(bakeT.current), []);

  // Fotos adicionales
  const onMore = async e => {
    const input = e.target, files = [...input.files].slice(0, 3 - extras.length), add = [];
    try {
      for (const file of files) {
        if (file.size > IMG_MAX_MB * 1048576 || !file.type.startsWith('image/')) { setErr(`“${file.name}” no sirve: usa JPG o PNG de máximo ${IMG_MAX_MB} MB.`); continue; }
        add.push(await Util.fileToDataURL(file, 1000));
      }
    } catch { setErr('No se pudo leer una de las imágenes.'); }
    input.value = ''; setExtras(a => [...a, ...add].slice(0, 3));
  };

  // Modelos 3D (.glb) del producto
  const onGlb = async e => {
    const input = e.target, { GLB } = adminLib(), add = [];
    for (const file of [...input.files].slice(0, 6 - models.length)) {
      try {
        if (!/\.glb$/i.test(file.name)) throw new Error('solo se aceptan archivos .glb');
        const buf = await file.arrayBuffer(); await GLB.parse(buf.slice(0));
        const id = 'pm' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); await DB.putModelFile(id, buf); addedM.current.add(id);
        add.push({ id, name: file.name.replace(/\.glb$/i, '').replace(/[_-]+/g, ' ').trim() || 'Modelo 3D', size: file.size });
      } catch (x) { setErr(`“${file.name}” no sirve: ${x.message}`); }
    }
    input.value = ''; setModels(a => [...a, ...add].slice(0, 6));
  };
  const editModel = x => adminLib().ModelEditor.open({ id: '', name: x.name, glb: { id: x.id, name: x.name, size: x.size }, print: x.print, p: x.p, active: true }, null,
    { product: { model: x, image, onApply: cfg => setModels(a => a.map(m => (m.id === x.id ? { ...m, name: cfg.name, print: cfg.print || undefined, p: cfg.p, design: cfg.design || undefined } : m))) } });
  const rmModel = x => { setModels(a => a.filter(m => m.id !== x.id)); if (addedM.current.has(x.id)) { addedM.current.delete(x.id); DB.deleteModelFile(x.id); } else removedM.current.add(x.id); };

  // Modelo 3D automático (pin / sticker)
  const g0 = p0.gen3d;
  const catKind = (cid = f.category, nm = f.name) => { const c = cats.find(x => x.id === cid); return Gen3D.kindFor(c && c.name, nm); };
  const gInit = c => ({
    kind: c.kind || 'pin', shape: c.shape || 'auto', metal: c.metal || 'blanco',
    borde: String([.02, .04, .08].reduce((a, b) => Math.abs(b - (c.borde || .04)) < Math.abs(a - (c.borde || .04)) ? b : a)),
    cardW: c.tarW > 0 && c.tarH > 0 ? c.tarW : '', cardH: c.tarW > 0 && c.tarH > 0 ? c.tarH : '', tam: String(Math.round((c.tam > 0 ? c.tam : 1) * 100))
  });
  const [g, setG] = useState(() => (g0 ? { on: !g0.off, ...gInit(g0.off ? { kind: catKind() || 'pin' } : g0) } : (() => { const k = catKind(); return { on: !!k, ...gInit({ kind: k || 'pin' }) }; })()));
  const gTouched = useRef(!!g0), cv = useRef(null), genV = useRef(null), [gMsg, setGMsg] = useState('');
  const setGv = patch => { gTouched.current = true; setG(p => ({ ...p, ...patch })); };
  const gCfg = () => {
    const w = parseFloat(g.cardW), h = parseFloat(g.cardH), tam = Math.round(Math.min(250, Math.max(30, +g.tam || 100))) / 100;
    return { kind: g.kind, shape: g.shape, metal: g.metal, borde: +g.borde, ...(g.kind === 'pin' ? { ...(w > 0 && h > 0 ? { tarW: kRound(w), tarH: kRound(h) } : {}), ...(tam !== 1 ? { tam } : {}) } : {}) };
  };
  const wv = parseFloat(g.cardW), hv = parseFloat(g.cardH), presetKey = wv > 0 && hv > 0 ? `${wv}x${hv}` : '';
  const preset = CARD_PRESETS.some(o => o[0] === presetKey) ? presetKey : (presetKey ? 'custom' : '');
  const onPreset = v => { if (v === '') setGv({ cardW: '', cardH: '' }); else if (v !== 'custom') { const [w, h] = v.split('x'); setGv({ cardW: w, cardH: h }); } else setGv(!g.cardW ? { cardW: 7, cardH: 7 } : {}); };
  // Si el modelo no se editó manualmente, cambiar categoría o nombre lo activa de forma automática (pin / sticker)
  const gAuto = (cid, nm) => { if (gTouched.current) return; const k = catKind(cid, nm); setG(p => ({ ...p, on: !!k, ...(k ? { kind: k } : {}) })); };

  useEffect(() => { // preview 3D: debounce de 250 ms
    const t = setTimeout(async () => {
      setGMsg('');
      if (!g.on) return;
      if (!image) { setGMsg('Sube la foto principal para ver el modelo 3D.'); return; }
      try {
        if (!genV.current) genV.current = Viewer3D.create(cv.current);
        if (!genV.current) throw new Error('3D no disponible');
        await Gen3D.apply(genV.current, gCfg(), image); genV.current.setAuto(true);
      } catch (x) { setGMsg('No se pudo generar la vista previa del modelo 3D en este navegador.'); console.warn(x); }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, image]);
  useEffect(() => () => { try { genV.current && genV.current.destroy(); } catch { } }, []);

  const subs = (cats.find(c => c.id === f.category) || {}).subs || [], subOk = subs.some(s => s.id === f.sub) ? f.sub : '';
  const close = () => { if (!saved.current) addedM.current.forEach(id => { try { DB.deleteModelFile(id); } catch { } }); onClose(); }; // al cerrar sin guardar se eliminan los archivos subidos (evita huérfanos)

  const submit = async e => {
    e.preventDefault();
    if (!image) { setErr('Sube una foto del producto.'); return; }
    setBusy(true);
    try {
      await saveProduct({
        id: p0.id, name: f.name, desc: f.desc, price: f.price, stock: f.stock, category: f.category, sub: subs.length ? subOk : '', emoji: p0.emoji || '🐱', image, images: extras,
        details: f.details, features: f.features, featured: f.featured, badge: f.badge, active: f.active, models,
        gen3d: g.on ? gCfg() : (catKind() ? { off: true } : undefined)
      });
      for (const id of removedM.current) { try { await DB.deleteModelFile(id); } catch { } }
      addedM.current.clear(); saved.current = true;
      toast(isNew ? 'Producto agregado' : 'Cambios guardados'); onClose(); onSaved();
    } catch (x) { setErr(x.message); setBusy(false); }
  };

  return (
    <Modal onClose={close}>
      <h2>{isNew ? 'Nuevo producto' : 'Editar producto'}</h2>
      <form id="pf" onSubmit={submit}>
        <label className="f" htmlFor="fName">Nombre *</label><input type="text" id="fName" required value={f.name} onChange={set('name')} onBlur={() => gAuto(f.category, f.name)} />
        <label className="f" htmlFor="fDesc">Descripción corta</label><input type="text" id="fDesc" value={f.desc} onChange={set('desc')} />
        <div className="row2">
          <div><label className="f" htmlFor="fPrice">Precio (MXN) *</label><input type="number" id="fPrice" min="0" step="0.01" required value={f.price} onChange={set('price')} /></div>
          <div><label className="f" htmlFor="fStock">Stock *</label><input type="number" id="fStock" min="0" step="1" required value={f.stock} onChange={set('stock')} /></div>
        </div>
        {fixedCat ? <p className="muted" style={{ margin: '.6rem 0 0' }}>Se agregará en la categoría <b>{fixedCat.name}</b>.</p> : <label className="f" htmlFor="fCat">Categoría</label>}
        <select id="fCat" hidden={!!fixedCat} value={f.category} onChange={e => { setF(p => ({ ...p, category: e.target.value, sub: '' })); gAuto(e.target.value, f.name); }}>
          <option value="">Sin categoría</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <div id="fSubBox" hidden={!subs.length}><label className="f" htmlFor="fSub">Subcategoría <small className="muted">(opcional)</small></label>
          <select id="fSub" value={subOk} onChange={set('sub')}><option value="">Sin subcategoría</option>{subs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>

        <label className="f">Foto principal *</label>
        <Upload id="fFile" label="Elegir foto principal" hint="o arrástrala aquí · mejor si es cuadrada" onChange={onPhoto} />
        <div id="fComp"><SlideComposer key={compKey} state={comp} onChange={onComp} opt={{ contain: true, free: true, zmin: .25, zmax: 3, autoSel: true, aspect: '1 / 1', maxW: '24rem', zone: false, defFit: { x: 50, y: 50, z: 1 }, sizeTxt: '1000 × 1000 px', emptyTxt: 'Elige una foto arriba o agrega imágenes', bgLabel: 'Cambiar foto', bgName: 'Foto', rmLabel: 'Quitar foto', minW: 600, bgMax: 1000, recTxt: '1000×1000' }} /></div>
        <ImageGuide spec="product" src={image} warn={warn} />
        <div className="acts" style={{ marginTop: 6, display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>{image && <button type="button" className="btn ghost sm" onClick={noImg}>Quitar foto</button>}</div>

        <label className="f">Fotos adicionales (hasta 3) — aparecen en la galería con lupa</label>
        {extras.length < 3 && <Upload id="fMore" label="Agregar más fotos" hint="Puedes elegir varias a la vez" multiple onChange={onMore} />}
        <div className="ex-list" id="fExtras">{extras.map((s, i) => (
          <div className="ex-th" key={i}><img src={s} alt="" /><button type="button" title="Quitar" onClick={() => setExtras(a => a.filter((_, k) => k !== i))}>×</button>
            <button type="button" className="ex-adj" title="Ajustar" onClick={() => setAdjust({ i })}>Ajustar</button></div>))}</div>

        <label className="f">Modelos 3D (.glb) — hasta 6; el cliente los gira en la página del producto</label>
        {models.length < 6 && <Upload id="fGlb" label="Subir modelos 3D (.glb)" hint="Puedes elegir varios a la vez" accept=".glb,model/gltf-binary" multiple onChange={onGlb} />}
        <div className="ex-list" id="fModels">{models.map(x => (
          <span className="chip-gone" key={x.id}><Icon name="box" /> <b>{x.name}</b> <small className="muted">{x.size ? Math.round(x.size / 1024) + ' KB' : ''}</small>{x.design && <> <span className="chip-st ok">con imagen</span></>}
            {' '}<button type="button" className="btn sm blue" onClick={() => editModel(x)}>Editar modelo</button> <button type="button" className="btn sm danger" onClick={() => rmModel(x)}>Quitar</button></span>))}</div>

        <label className="f">Modelo 3D automático (pines y stickers) — se genera solo con la foto principal</label>
        <div className="panel" id="fGen" style={{ padding: '.8rem 1rem' }}>
          <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" id="gOn" style={{ width: '1.1rem', height: '1.1rem' }} checked={g.on} onChange={e => setGv({ on: e.target.checked })} /> <b>Mostrar el modelo 3D generado en la página del producto</b></label>
          <div id="gBody" style={{ marginTop: '.7rem', display: g.on ? '' : 'none' }}>
            <div className="row2">
              <div><label className="f" htmlFor="gKind">Tipo de producto</label><select id="gKind" value={g.kind} onChange={e => setGv({ kind: e.target.value })}><option value="pin">Pin (con grosor y cierre)</option><option value="sticker">Sticker (vinil con borde blanco)</option></select></div>
              <div><label className="f" htmlFor="gShape">Forma</label><select id="gShape" value={g.shape} onChange={e => setGv({ shape: e.target.value })}><option value="auto">Automática (quita el fondo de la foto)</option><option value="redondo">Redonda</option><option value="cuadrado">Cuadrada con esquinas redondeadas</option></select></div>
            </div>
            <div className="row2" id="gPin" style={{ display: g.kind === 'pin' ? '' : 'none' }}>
              <div><label className="f" htmlFor="gMetal">Color del borde</label><select id="gMetal" value={g.metal} onChange={e => setGv({ metal: e.target.value })}><option value="blanco">Blanco (acrílico)</option><option value="plata">Plateado</option><option value="oro">Dorado</option><option value="negro">Negro</option></select></div>
              <div><label className="f" htmlFor="gBorde">Grosor del contorno</label><select id="gBorde" value={g.borde} onChange={e => setGv({ borde: e.target.value })}><option value="0.02">Fino</option><option value="0.04">Normal</option><option value="0.08">Grueso</option></select></div>
            </div>
            <div id="gCard" style={{ display: g.kind === 'pin' ? '' : 'none' }}>
              <label className="f" htmlFor="gTam">Tamaño del pin (escala aproximada) — <b id="gTamTxt">{g.tam}%</b></label>
              <input type="range" id="gTam" min="30" max="250" step="5" value={g.tam} aria-label="Tamaño del pin" style={{ width: '100%' }} onChange={e => setGv({ tam: e.target.value })} />
              <p className="muted" style={{ margin: '.2rem 0 .7rem', fontSize: '.8rem' }}>100% ≈ 3 cm de ancho. Súbelo para que el pin se vea más grande dentro de la tarjeta, o bájalo para verlo más pequeño.</p>
              <label className="f" htmlFor="gCardPre">Tamaño de la tarjeta de presentación (cm)</label>
              <div style={{ display: 'flex', gap: '.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <select id="gCardPre" style={{ flex: '1 1 11rem', minWidth: 0 }} value={preset} onChange={e => onPreset(e.target.value)}>{CARD_PRESETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <input type="number" id="gCardW" min="2" max="30" step="0.5" placeholder="Ancho" aria-label="Ancho de la tarjeta en cm" style={{ flex: '0 1 5.5rem', minWidth: 0 }} value={g.cardW} onChange={e => setGv({ cardW: e.target.value })} />
                <b>×</b>
                <input type="number" id="gCardH" min="2" max="30" step="0.5" placeholder="Alto" aria-label="Alto de la tarjeta en cm" style={{ flex: '0 1 5.5rem', minWidth: 0 }} value={g.cardH} onChange={e => setGv({ cardH: e.target.value })} />
                <span className="muted">cm</span>
              </div>
              <p className="muted" style={{ margin: '.35rem 0 0', fontSize: '.8rem' }}>Elige una medida (5 × 5, 7 × 10…) o escribe ancho y alto. Déjalo vacío para el tamaño original. El pin mide unos 3 cm de ancho; el arte de la tarjeta se acomoda sin deformarse.</p>
            </div>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '.7rem' }}>
              <canvas id="gCv" ref={cv} style={{ width: 200, height: 200, borderRadius: 12, background: '#fff3f8', touchAction: 'none' }} />
              <p className="muted" style={{ flex: '1 1 12rem', margin: 0, fontSize: '.82rem' }}>Vista previa (arrástrala para girarla). Con «Automática», si el fondo de la foto no es liso se usa la forma cuadrada con esquinas redondeadas. Para que siga exactamente el dibujo, usa una foto con fondo liso o PNG sin fondo.</p>
            </div>
            <p className="ig-warn bad" id="gMsg">{gMsg}</p>
          </div>
        </div>

        <label className="f" htmlFor="fDetails">Descripción detallada</label><textarea id="fDetails" rows={4} placeholder="Cuenta todo sobre el producto: material, medidas, usos..." value={f.details} onChange={set('details')} />
        <label className="f" htmlFor="fFeats">Características (una por línea)</label><textarea id="fFeats" rows={4} placeholder={'Acero inoxidable\nCapacidad de 500 ml\nDiseño exclusivo'} value={f.features} onChange={set('features')} />
        <label className="f" htmlFor="fBadge">Etiqueta de la tarjeta</label>
        <select id="fBadge" value={f.badge} onChange={set('badge')}>{BADGES.map(b => <option key={b} value={b}>{b || 'Automática (Nuevo / Últimas)'}</option>)}</select>
        <div className="checks">
          <label><input type="checkbox" id="fFeat" checked={f.featured} onChange={set('featured')} /> <Icon name="star" /> Destacado en inicio</label>
          <label><input type="checkbox" id="fAct" checked={f.active} onChange={set('active')} /> Visible en la tienda</label>
        </div>
        <div className="err" id="fErr">{err}</div>
        <button className="btn block" disabled={busy}>{isNew ? 'Agregar producto' : 'Guardar cambios'}</button>
      </form>
      {adjust && <AdjustModal src={extras[adjust.i]} title="Ajustar foto adicional" onClose={() => setAdjust(null)} onApply={u => setExtras(a => a.map((s, k) => (k === adjust.i ? u : s)))} />}
    </Modal>
  );
}
