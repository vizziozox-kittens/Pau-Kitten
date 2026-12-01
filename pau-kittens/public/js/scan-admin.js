'use strict';
// Molde 3D a partir de varias fotos (Admin > Moldes 3D > «Escanear con varias fotos»).
// Se suben N fotos del mismo producto girando sobre su eje (la primera es el frente), se quita el fondo,
// se marca la zona de impresión y multiview.js talla el modelo. Se guarda como molde type:'vistas' (DB.saveMold).
const ScanEditor = (() => {
  const q = (s, r = document) => r.querySelector(s);
  const { cv, autoMask, bbox, loadImage, fileURL, clamp } = MoldEditor.tools;
  const MAXP = 420;

  function open(mold, onSaved) {
    const esc = Util.esc;
    const S = { step: 1, id: '', name: '', info: '', price: '', active: true, raw: [], shots: [], cut: { tol: 46, holes: false, largest: true }, zone: null, zoneTouched: false,
      p: { proj: 'cyl', open: false, gloss: .6 }, dir: 0, v: null, urls: null };
    const m = openModal(`<h2>${Util.ic('camera')} Molde 3D con varias fotos</h2>
      <div class="me-steps" id="meSteps"></div>
      <div class="me-body"><div class="me-left"><div class="me-stage" id="meStageBox"><canvas id="meCv"></canvas></div><div class="me-3d" id="me3dBox" hidden><canvas id="me3d"></canvas><div class="pz-tools"><button type="button" class="btn ghost sm" id="meAuto">⟳ Giro: sí</button><button type="button" class="btn ghost sm" id="meFront">De frente</button><button type="button" class="btn ghost sm" id="meBack">Ver atrás</button></div></div></div>
      <div class="me-right" id="meCtl"></div></div>
      <div class="me-foot"><button type="button" class="btn ghost" id="meBackBtn">← Atrás</button><span class="muted" id="meMsg"></span><button type="button" class="btn" id="meNext">Siguiente →</button></div>`, () => { if (S.v) { try { S.v.destroy(); } catch { } } });
    m.el.classList.add('me-modal');
    const stage = q('#meCv', m.el), sx = stage.getContext('2d'), ctl = q('#meCtl', m.el), msg = t => { q('#meMsg', m.el).textContent = t || ''; };
    const names = ['Fotos', 'Recorte', 'Zona de impresión', 'Modelo 3D'];

    // Datos
    const init = async () => {
      if (!mold) return;
      Object.assign(S, { id: mold.id, name: mold.name, info: mold.info || '', price: mold.price || '', active: mold.active !== false, zone: { ...mold.zone }, zoneTouched: true, p: { proj: 'cyl', open: false, gloss: .6, ...mold.p }, dir: mold.dir || 0 });
      const loaded = await Promise.all((mold.shots || []).map(async s => { const [ph, mk] = await Promise.all([loadImage(s.photo), loadImage(s.mask)]); const a = cv(ph.naturalWidth, ph.naturalHeight), b = cv(ph.naturalWidth, ph.naturalHeight);
        a.getContext('2d').drawImage(ph, 0, 0); b.getContext('2d').drawImage(mk, 0, 0, b.width, b.height); return { photo: a, mask: b }; }));
      S.shots = loaded; S.raw = loaded.map(s => s.photo); S.urls = (mold.shots || []).map(s => ({ photo: s.photo, mask: s.mask }));
    };
    // todas las fotos al mismo tamaño que la primera (el 3D las compara píxel a píxel)
    const fit = (img, W, H) => { const c = cv(W, H), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(W / w, H / h); x.drawImage(img, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); return c; };
    const addFiles = async files => {
      for (const f of files) { if (!f.type.startsWith('image/')) continue;
        const im = await loadImage(await fileURL(f));
        if (!S.raw.length) { const k = Math.min(1, MAXP / Math.max(im.naturalWidth, im.naturalHeight)); S.raw.push(fit(im, Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k))); }
        else S.raw.push(fit(im, S.raw[0].width, S.raw[0].height)); }
      S.shots = []; S.urls = null; S.zoneTouched = false;
    };
    const runCut = () => { S.shots = S.raw.map(p => ({ photo: p, mask: autoMask(p, S.cut) })); S.urls = null; defaultZone(); };
    const defaultZone = () => {
      if (S.zoneTouched || !S.shots.length) return; const mk = S.shots[0].mask, b = bbox(mk), W = mk.width, H = mk.height, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      S.zone = S.p.proj === 'planar' ? { x: (b.x0 + bw * .08) / W, y: (b.y0 + bh * .08) / H, w: bw * .84 / W, h: bh * .84 / H } : { x: (b.x0 + bw * .1) / W, y: (b.y0 + bh * .2) / H, w: bw * .8 / W, h: bh * .62 / H };
    };

    // Escenario
    const masked = i => { const s = S.shots[i], t = cv(s.photo.width, s.photo.height), x = t.getContext('2d'); x.drawImage(s.photo, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(s.mask, 0, 0); return t; };
    const draw = () => {
      if (S.step === 1 || S.step === 2) {
        const arr = S.step === 1 ? S.raw : S.shots.map((_, i) => masked(i)), n = arr.length;
        if (!n) { stage.width = 560; stage.height = 340; sx.fillStyle = 'rgba(125,140,179,.12)'; sx.fillRect(0, 0, 560, 340); sx.fillStyle = '#7d8cb3'; sx.font = '700 18px Nunito, sans-serif'; sx.textAlign = 'center'; sx.fillText('Sube las fotos del producto →', 280, 175); return; }
        const cols = Math.min(4, n), rows = Math.ceil(n / cols), cw = 180, ch = Math.round(cw * arr[0].height / arr[0].width);
        stage.width = cols * cw; stage.height = rows * ch; sx.clearRect(0, 0, stage.width, stage.height);
        arr.forEach((c, i) => { const x = (i % cols) * cw, y = Math.floor(i / cols) * ch; sx.drawImage(c, x + 2, y + 2, cw - 4, ch - 4); sx.fillStyle = '#ff5fa2'; sx.fillRect(x + 4, y + 4, 22, 18); sx.fillStyle = '#fff'; sx.font = '800 12px Nunito, sans-serif'; sx.textAlign = 'center'; sx.fillText(i + 1, x + 15, y + 17); });
        return;
      }
      if (S.step === 3 && S.shots.length) {
        const mk = S.shots[0].mask, W = mk.width, H = mk.height; stage.width = W; stage.height = H; sx.globalAlpha = .12; sx.drawImage(S.shots[0].photo, 0, 0); sx.globalAlpha = 1; sx.drawImage(masked(0), 0, 0);
        const z = S.zone, x = z.x * W, y = z.y * H, w = z.w * W, h = z.h * H;
        sx.fillStyle = 'rgba(20,30,60,.38)'; sx.fillRect(0, 0, W, y); sx.fillRect(0, y + h, W, H - y - h); sx.fillRect(0, y, x, h); sx.fillRect(x + w, y, W - x - w, h);
        sx.strokeStyle = '#ff5fa2'; sx.lineWidth = Math.max(2, W / 200); sx.setLineDash([10, 6]); sx.strokeRect(x, y, w, h); sx.setLineDash([]);
        [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([a, b]) => { sx.fillStyle = '#ff5fa2'; sx.fillRect(a - 8, b - 8, 16, 16); sx.strokeStyle = '#fff'; sx.lineWidth = 2; sx.strokeRect(a - 8, b - 8, 16, 16); });
        sx.fillStyle = '#fff'; sx.font = `800 ${Math.max(12, W / 30)}px Nunito, sans-serif`; sx.textAlign = 'center'; sx.fillText('Aquí se imprime el diseño', x + w / 2, y + h / 2);
      }
    };

    // Paneles
    const fld = (id, label, val, type = 'text', extra = '') => `<label class="f">${label}</label><input type="${type}" id="${id}" value="${esc(val)}" ${extra}>`;
    const panels = {
      1: () => `<p class="muted"><b>Cómo tomar las fotos:</b> pon el producto sobre una superficie lisa y fondo de un solo color que contraste. Con la cámara fija (a la altura del producto, misma distancia), toma <b>entre 8 y 16 fotos</b> girándolo siempre el mismo ángulo (por ejemplo 360° ÷ 12 = 30°). Sube las fotos <b>en orden</b>; la primera es el frente.</p>
        ${fld('meName', 'Nombre del producto', S.name, 'text', 'placeholder="Ej. Termo 20 oz"')}
        ${Util.upload('meFiles', S.raw.length ? 'Agregar más fotos' : 'Subir las fotos del producto', 'Selecciona todas a la vez, en orden · mínimo 3', { multiple: true, icon: Util.ic('camera') })}
        <p class="muted" id="meCount">${S.raw.length ? `${S.raw.length} foto(s) cargada(s).` : ''} ${S.raw.length && S.raw.length < 3 ? 'Faltan fotos (mínimo 3).' : ''}</p>
        ${S.raw.length ? '<button type="button" class="btn ghost sm" id="meClear">Empezar de nuevo con otras fotos</button>' : ''}
        <label class="f">Cómo se imprime el diseño</label><select id="meProj"><option value="cyl" ${S.p.proj === 'cyl' ? 'selected' : ''}>Curvo, solo al frente (taza, vaso)</option><option value="wrap" ${S.p.proj === 'wrap' ? 'selected' : ''}>Curvo, toda la vuelta (termo)</option><option value="planar" ${S.p.proj === 'planar' ? 'selected' : ''}>Plano (póster, tote, caja)</option></select>
        <label class="me-ck"><input type="checkbox" id="meOpen" ${S.p.open ? 'checked' : ''}> Boca abierta (taza, vaso: se ve el interior)</label>`,
      2: () => `<p class="muted">Se quita el fondo de cada foto automáticamente. Si alguna queda mal, cambia la tolerancia o vuelve a tomarla con un fondo más liso.</p>
        <label class="f">Tolerancia del fondo <output id="meTolV">${S.cut.tol}</output></label><input type="range" id="meTol" min="8" max="140" value="${S.cut.tol}">
        <label class="me-ck"><input type="checkbox" id="meHoles" ${S.cut.holes ? 'checked' : ''}> Quitar también huecos interiores del color del fondo (asas)</label>
        <label class="me-ck"><input type="checkbox" id="meLarge" ${S.cut.largest ? 'checked' : ''}> Quedarme solo con el objeto más grande</label>
        <button type="button" class="btn ghost sm" id="meRecut">Recalcular recorte</button>
        <p class="muted">Importante: el producto debe verse completo y en el mismo lugar en todas las fotos.</p>`,
      3: () => `<p class="muted">En la foto 1 (frente), arrastra el rectángulo rosa: es la <b>zona de impresión</b> donde el cliente pondrá su diseño.</p>
        <div class="pz-tools"><button type="button" class="btn ghost sm" id="meZAll">Todo el producto</button><button type="button" class="btn ghost sm" id="meZMid">Centrado</button></div>`,
      4: () => `${fld('meName', 'Nombre del producto', S.name, 'text')}
        ${fld('meInfo', 'Descripción corta (la ve el cliente)', S.info, 'text', 'maxlength="140"')}
        <div class="row2">${fld('mePrice', 'Precio base (MXN)', S.price, 'number', 'min="0" placeholder="vacío = automático"')}<label class="me-ck" style="align-self:end"><input type="checkbox" id="meActive" ${S.active ? 'checked' : ''}> Visible en la tienda</label></div>
        <div class="me-adj"><b>Ajustes del modelo</b>
          <label class="f">Brillo <output id="meGlV">${Math.round(S.p.gloss * 100)}%</output></label><input type="range" id="meGloss" min="0" max="100" value="${Math.round(S.p.gloss * 100)}">
          <label class="f">Sentido de giro de las fotos</label><select id="meDir"><option value="0" ${!S.dir ? 'selected' : ''}>Detectar solo</option><option value="1" ${S.dir === 1 ? 'selected' : ''}>Horario</option><option value="-1" ${S.dir === -1 ? 'selected' : ''}>Antihorario</option></select></div>
        ${Util.upload('meTest', 'Probar con una imagen', 'Solo es una prueba, no se guarda')}
        <button type="button" class="btn block" id="meSave">${Util.ic('save')} Guardar molde</button>`
    };
    const paint = () => {
      q('#meSteps', m.el).innerHTML = names.map((n, i) => `<button type="button" class="${S.step === i + 1 ? 'on' : ''} ${i + 1 < S.step ? 'done' : ''}" data-s="${i + 1}"><b>${i + 1}</b> ${n}</button>`).join('');
      ctl.innerHTML = panels[S.step]();
      q('#meStageBox', m.el).hidden = S.step === 4; q('#me3dBox', m.el).hidden = S.step !== 4;
      q('#meBackBtn', m.el).style.visibility = S.step === 1 ? 'hidden' : 'visible'; q('#meNext', m.el).style.display = S.step === 4 ? 'none' : '';
      stage.style.cursor = S.step === 3 ? 'move' : 'default'; draw();
    };

    // Navegación
    const go = async to => {
      if (to > 1 && S.step === 1) { if (S.raw.length < 3) { msg('Sube al menos 3 fotos del producto.'); return; } if (!S.name.trim() && to === 4) { msg('Escribe el nombre del producto.'); return; } }
      if (to > S.step && !S.shots.length) { msg('Quitando el fondo…'); await new Promise(r => setTimeout(r, 30)); runCut(); msg(''); }
      S.step = to; paint(); if (to === 4) await start3d();
    };
    m.el.addEventListener('click', e => {
      const s = e.target.closest('[data-s]'); if (s) { go(+s.dataset.s); return; }
      if (e.target.id === 'meNext') go(Math.min(4, S.step + 1)); if (e.target.id === 'meBackBtn') go(Math.max(1, S.step - 1));
      switch (e.target.id) {
        case 'meClear': S.raw = []; S.shots = []; S.urls = null; paint(); break;
        case 'meRecut': runCut(); draw(); break;
        case 'meZAll': { const b = bbox(S.shots[0].mask), W = S.shots[0].mask.width, H = S.shots[0].mask.height; S.zone = { x: b.x0 / W, y: b.y0 / H, w: (b.x1 - b.x0) / W, h: (b.y1 - b.y0) / H }; S.zoneTouched = true; draw(); break; }
        case 'meZMid': S.zoneTouched = false; defaultZone(); draw(); break;
        case 'meSave': save(); break;
        case 'meAuto': if (S.v) { S.v.setAuto(!S.v.auto); e.target.textContent = '⟳ Giro: ' + (S.v.auto ? 'sí' : 'no'); } break;
        case 'meFront': if (S.v) S.v.reset(); break;
        case 'meBack': if (S.v) { S.v.view('back'); q('#meAuto', m.el).textContent = '⟳ Giro: no'; } break;
      }
    });
    const refresh3d = (() => { let tm; return () => { clearTimeout(tm); tm = setTimeout(sync3d, 150); }; })();
    m.el.addEventListener('input', e => {
      const t = e.target, id = t.id;
      if (id === 'meName') S.name = t.value; else if (id === 'meInfo') S.info = t.value; else if (id === 'mePrice') S.price = t.value;
      else if (id === 'meTol') { S.cut.tol = +t.value; q('#meTolV', m.el).textContent = t.value; clearTimeout(S.tolT); S.tolT = setTimeout(() => { runCut(); draw(); }, 200); }
      else if (id === 'meGloss') { S.p.gloss = t.value / 100; q('#meGlV', m.el).textContent = t.value + '%'; refresh3d(); }
    });
    m.el.addEventListener('change', async e => {
      const t = e.target, id = t.id;
      if (id === 'meFiles') { msg('Leyendo fotos…'); try { await addFiles([...t.files]); msg(''); paint(); } catch { msg('No se pudo leer alguna foto.'); } t.value = ''; }
      else if (id === 'meProj') { S.p.proj = t.value; S.zoneTouched = false; }
      else if (id === 'meOpen') { S.p.open = t.checked; S.urls = null; }
      else if (id === 'meHoles') { S.cut.holes = t.checked; runCut(); draw(); } else if (id === 'meLarge') { S.cut.largest = t.checked; runCut(); draw(); }
      else if (id === 'meDir') { S.dir = +t.value; refresh3d(); }
      else if (id === 'meActive') S.active = t.checked;
      else if (id === 'meTest') { const f = t.files[0]; if (!f || !S.v) return; try { await S.v.addImage(await Util.fileToDataURL(f, 700)); S.v.cover(); } catch { msg('No se pudo leer la imagen de prueba.'); } t.value = ''; }
    });

    // Zona de impresión (arrastrar)
    let drag = null;
    const pos = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * stage.width, y: (e.clientY - r.top) / r.height * stage.height }; };
    stage.addEventListener('pointerdown', e => {
      if (S.step !== 3 || !S.zone) return; const p = pos(e), W = stage.width, H = stage.height, z = S.zone; stage.setPointerCapture(e.pointerId);
      const cs = [[z.x * W, z.y * H], [(z.x + z.w) * W, z.y * H], [(z.x + z.w) * W, (z.y + z.h) * H], [z.x * W, (z.y + z.h) * H]], ci = cs.findIndex(c => Math.hypot(c[0] - p.x, c[1] - p.y) < 16);
      const inside = p.x > z.x * W && p.x < (z.x + z.w) * W && p.y > z.y * H && p.y < (z.y + z.h) * H;
      drag = ci >= 0 ? { k: 'zc', i: ci } : inside ? { k: 'zm', ox: p.x / W - z.x, oy: p.y / H - z.y } : null; S.zoneTouched = true;
    });
    stage.addEventListener('pointermove', e => {
      if (!drag) return; const p = pos(e), W = stage.width, H = stage.height, z = S.zone;
      if (drag.k === 'zm') { z.x = clamp(p.x / W - drag.ox, 0, 1 - z.w); z.y = clamp(p.y / H - drag.oy, 0, 1 - z.h); }
      else { const x = clamp(p.x / W, 0, 1), y = clamp(p.y / H, 0, 1), r = z.x + z.w, b = z.y + z.h;
        if (drag.i === 0 || drag.i === 3) { const nx = Math.min(x, r - .04); z.w = r - nx; z.x = nx; } else z.w = Math.max(.04, x - z.x);
        if (drag.i === 0 || drag.i === 1) { const ny = Math.min(y, b - .04); z.h = b - ny; z.y = ny; } else z.h = Math.max(.04, y - z.y); }
      draw();
    });
    const end = () => { drag = null; }; stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);

    // 3D
    const toURLs = () => { if (S.urls) return S.urls; S.urls = S.shots.map(s => ({ photo: s.photo.toDataURL('image/jpeg', .82), mask: s.mask.toDataURL('image/png') })); return S.urls; };
    const draftMold = () => { const u = toURLs(); return { id: S.id || 'draft', name: S.name || 'Molde', type: 'vistas', photo: u[0].photo, mask: u[0].mask, shots: u, dir: S.dir, zone: { ...S.zone }, cm: { w: 0, h: 0 }, p: { ...S.p }, info: S.info, price: Number(S.price) || 0, active: S.active }; };
    const sync3d = async () => {
      if (S.step !== 4 || !S.v) return; msg('Armando el modelo 3D con tus fotos…'); await new Promise(r => setTimeout(r, 30));
      try { const d = draftMold(); d.id = 'draft'; await Viewer3D.registerMolds([d]); S.v.setKind('m_draft'); S.v.rebuild(); msg(''); }
      catch (err) { console.error(err); msg(err.message || 'No se pudo armar el modelo con estas fotos.'); }
    };
    const start3d = async () => {
      if (!S.v) { try { S.v = Viewer3D.create(q('#me3d', m.el)); } catch { S.v = null; } if (!S.v) { msg('Tu navegador no pudo abrir el visor 3D.'); return; } }
      await sync3d();
    };
    const save = async () => {
      if (!S.name.trim()) { msg('Escribe el nombre del producto.'); return; }
      try { const d = draftMold(); d.id = S.id || ''; d.name = S.name.trim(); await DB.saveMold(d); Util.toast('Molde guardado'); m.close(); if (onSaved) onSaved(); }
      catch (err) { msg(err.message || 'No se pudo guardar.'); }
    };

    init().then(paint);
  }
  return { open };
})();
