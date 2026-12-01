// Herramientas de admin para el carrusel de inicio: selector de archivos y compositor de slides
const SlideEditor = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ICON_UP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  // Selector de archivos
  function enhanceFile(inp) {
    if (inp.dataset.fp || inp.hidden || inp.closest('label.btn, label.upload, .upload, .fp')) return;
    inp.dataset.fp = '1';
    const wrap = document.createElement('div'); wrap.className = 'fp';
    const multi = inp.multiple;
    wrap.innerHTML = `<span class="fp-b">${ICON_UP}<span>${multi ? 'Elegir archivos' : 'Elegir archivo'}</span></span><span class="fp-n">Ningún archivo seleccionado</span><button type="button" class="fp-x" title="Quitar" aria-label="Quitar archivo" hidden>${ICON_X}</button>`;
    inp.parentNode.insertBefore(wrap, inp); wrap.prepend(inp); inp.classList.add('fp-in');
    const nm = wrap.querySelector('.fp-n'), x = wrap.querySelector('.fp-x');
    const sync = () => { const f = inp.files; if (f && f.length) { nm.textContent = f.length > 1 ? f.length + ' archivos' : f[0].name; nm.classList.add('on'); x.hidden = false; } else { nm.textContent = 'Ningún archivo seleccionado'; nm.classList.remove('on'); x.hidden = true; } };
    inp.addEventListener('change', sync);
    x.onclick = e => { e.preventDefault(); inp.value = ''; sync(); inp.dispatchEvent(new Event('change', { bubbles: true })); };
    wrap.addEventListener('dragover', e => { e.preventDefault(); wrap.classList.add('over'); });
    wrap.addEventListener('dragleave', () => wrap.classList.remove('over'));
    wrap.addEventListener('drop', e => { e.preventDefault(); wrap.classList.remove('over'); if (e.dataTransfer.files.length) { inp.files = e.dataTransfer.files; sync(); inp.dispatchEvent(new Event('change', { bubbles: true })); } });
  }
  const enhanceAll = root => (root || document).querySelectorAll('input[type=file]').forEach(enhanceFile);
  function autoEnhance() {
    enhanceAll(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches('input[type=file]')) enhanceFile(n); else enhanceAll(n); } }))).observe(document.body, { childList: true, subtree: true });
  }

  // Compositor
  function readImage(file, max, q) {
    return new Promise((res, rej) => {
      const r = new FileReader(); r.onerror = rej;
      r.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const alpha = /png|webp|gif|svg/i.test(file.type); res({ url: alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', q), w: im.width, h: im.height });
      }; im.src = r.result; }; r.readAsDataURL(file);
    });
  }
  const MAX_LAYERS = 6;
  function injectCss() {
    if (typeof document === 'undefined' || document.getElementById('hcCss')) return;
    const s = document.createElement('style'); s.id = 'hcCss';
    s.textContent = `
.hc-wrap{position:relative;width:calc(100% - 20px);margin:10px;touch-action:none}
.hc-wrap.ctr{margin-inline:auto}
.hc-wrap .hc-stage{border:0;box-shadow:0 0 0 2px var(--line-strong);margin:0}
.hc-wrap .hc-bgwrap.sel{box-shadow:none}
.hc-wrap .hc-l.sel{outline:none}
.hc-sel{position:absolute;border:2px solid var(--pink);pointer-events:none;z-index:6;box-sizing:border-box}
.hc-sel[hidden]{display:none}
.hc-hd{position:absolute;width:15px;height:15px;margin:-7.5px 0 0 -7.5px;background:#fff;border:2px solid var(--pink);border-radius:50%;pointer-events:auto;box-shadow:0 1px 4px rgba(0,0,0,.4);box-sizing:border-box}
.hc-hd::after{content:'';position:absolute;inset:-8px}
.hc-hd.n,.hc-hd.s,.hc-hd.e,.hc-hd.w{border-radius:4px}
.hc-hd.nw{left:0;top:0;cursor:nwse-resize}.hc-hd.n{left:50%;top:0;cursor:ns-resize}.hc-hd.ne{left:100%;top:0;cursor:nesw-resize}
.hc-hd.e{left:100%;top:50%;cursor:ew-resize}.hc-hd.se{left:100%;top:100%;cursor:nwse-resize}.hc-hd.s{left:50%;top:100%;cursor:ns-resize}
.hc-hd.sw{left:0;top:100%;cursor:nesw-resize}.hc-hd.w{left:0;top:50%;cursor:ew-resize}
.hc-hd.rot{left:50%;top:-30px;background:var(--pink);cursor:grab}
.hc-sel::before{content:'';position:absolute;left:50%;top:-30px;height:30px;width:2px;margin-left:-1px;background:var(--pink)}
.hc-sel.nr .rot,.hc-sel.nr::before{display:none}`;
    document.head.appendChild(s);
  }
  const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  // state: { image, fit: { x, y, z, sy?, free? }, layers: [{ src, x, y, w, r, sy? }] }. Se muta in situ y onChange() notifica cada cambio
  function mount(box, state, opt) {
    opt = opt || {}; injectCss();
    const free = !!opt.free, ZMIN = opt.zmin || .25, ZMAX = opt.zmax || 3; const DEF = opt.defFit || { x: 0, y: 50, z: 1 }; state.fit = Object.assign({}, DEF, state.fit); state.layers = Array.isArray(state.layers) ? state.layers : [];
    let sel = opt.autoSel && state.image ? -1 : -2; // -2 ninguna · -1 fondo · n = capa n
    // El fondo admite traslación libre (free); los ajustes con el encuadre antiguo (x, y = posición) se migran en el primer cambio
    const isFree = () => free || !!state.fit.free;
    const toFree = f => { const z = +f.z || 1; return { x: 50 + (1 - z) * ((+f.x || 0) - 50), y: 50 + (1 - z) * ((f.y == null ? 50 : +f.y) - 50), z, sy: 1, free: true }; };
    const ensureFree = () => { if (!isFree()) state.fit = toFree(state.fit); };
    const warn = txt => { const w = box.querySelector('.hc-warn'); if (w) { w.textContent = txt || ''; } };
    box.innerHTML = `
      <div class="hc-wrap ${opt.contain ? 'ctr' : ''}" style="${opt.maxW ? 'max-width:' + opt.maxW + ';' : ''}">
        <div class="hc-stage ${opt.contain ? 'hc-contain' : ''}" tabindex="0" aria-label="Lienzo" style="${opt.aspect ? 'aspect-ratio:' + opt.aspect + ';' : ''}">
          <div class="hc-bgwrap"></div><div class="hc-layers"></div>
          ${opt.zone === false ? '' : `<span class="ig-zone ${opt.zone || 'right'}"><i>${esc(opt.zoneTxt || 'Aquí va el texto')}</i></span>`}
          <div class="hc-empty"><b>${esc(opt.sizeTxt || '1600 × 530 px')}</b><span>${esc(opt.emptyTxt || 'Sube un fondo o agrega imágenes')}</span></div>
        </div>
        <div class="hc-sel" hidden>${HANDLES.map(d => `<i class="hc-hd ${d}" data-d="${d}"></i>`).join('')}<i class="hc-hd rot" data-d="rot" title="Girar"></i></div>
      </div>
      <div class="hc-bar">
        <label class="hc-btn"><input type="file" accept="image/*" class="hc-bgfile" hidden>${ICON_UP}<span>${esc(opt.bgLabel || 'Imagen de fondo')}</span></label>
        <label class="hc-btn alt"><input type="file" accept="image/*" class="hc-addfile" hidden multiple><b>+</b><span>Agregar imagen</span></label>
        <button type="button" class="hc-btn ghost hc-rmbg" hidden>${esc(opt.rmLabel || 'Quitar fondo')}</button>
      </div>
      <div class="hc-ctl" hidden></div>
      <p class="hc-hint">Toca o haz clic en una imagen para seleccionarla y arrástrala para moverla. Arrastra una <b>esquina</b> para agrandarla o achicarla, los <b>puntos de los lados</b> para cambiar solo el ancho o el alto, y el <b>círculo de arriba</b> para girarla.</p>
      <p class="hc-warn ig-warn"></p>`;
    const wrap = box.querySelector('.hc-wrap'), stage = box.querySelector('.hc-stage'), bgw = box.querySelector('.hc-bgwrap'), lay = box.querySelector('.hc-layers'), ctl = box.querySelector('.hc-ctl'), empty = box.querySelector('.hc-empty'), rmbg = box.querySelector('.hc-rmbg'), selBox = box.querySelector('.hc-sel');
    const changed = () => { if (opt.onChange) opt.onChange(); };
    const bgCss = f => isFree() ? `transform:translate(${f.x - 50}%,${f.y - 50}%) scale(${f.z},${f.z * (f.sy || 1)});transform-origin:50% 50%` : `object-position:${f.x}% ${f.y}%;transform:scale(${f.z});transform-origin:${f.x}% ${f.y}%`;
    const applyBg = () => { const im = bgw.querySelector('img'); if (im) im.style.cssText = bgCss(state.fit); };
    const lTf = l => `translate(-50%,-50%) rotate(${l.r || 0}deg) scale(1,${l.sy || 1})`;
    const syncLayer = i => { const l = state.layers[i], el = lay.children[i]; if (!l || !el) return; el.style.left = l.x + '%'; el.style.top = l.y + '%'; el.style.width = l.w + '%'; el.style.transform = lTf(l); };

    // Recuadro de selección con puntos de agarre
    const SZ = () => { const r = stage.getBoundingClientRect(); return { l: r.left, t: r.top, W: r.width, H: r.height }; };
    const layerAr = i => { const im = lay.children[i] && lay.children[i].querySelector('img'); return im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : .75; };
    const geom = () => {
      const { W, H } = SZ(); if (!W) return null;
      if (sel === -1 && state.image) { const f = isFree() ? state.fit : toFree(state.fit); return { cx: W / 2 + (f.x - 50) / 100 * W, cy: H / 2 + (f.y - 50) / 100 * H, w: W * f.z, h: H * f.z * (f.sy || 1), r: 0 }; }
      if (sel >= 0 && state.layers[sel]) { const l = state.layers[sel], w = l.w / 100 * W; return { cx: l.x / 100 * W, cy: l.y / 100 * H, w, h: w * layerAr(sel) * (l.sy || 1), r: l.r || 0 }; }
      return null;
    };
    const paintSel = () => {
      const g = geom(); if (!g) { selBox.hidden = true; return; }
      selBox.hidden = false; selBox.classList.toggle('nr', sel === -1);
      selBox.style.cssText = `left:${g.cx}px;top:${g.cy}px;width:${g.w}px;height:${g.h}px;transform:translate(-50%,-50%) rotate(${g.r}deg)`;
    };
    const paintBg = () => {
      const f = state.fit;
      bgw.innerHTML = state.image ? `<img src="${esc(state.image)}" alt="" draggable="false" onerror="this.style.display='none'" style="${bgCss(f)}">` : '';
      empty.hidden = !!(state.image || state.layers.length); rmbg.hidden = !state.image;
      bgw.classList.toggle('sel', false);
    };
    const paintLayers = () => {
      lay.innerHTML = state.layers.map((l, i) => `<div class="hc-l ${i === sel ? 'sel' : ''}" data-i="${i}" style="left:${l.x}%;top:${l.y}%;width:${l.w}%;transform:${lTf(l)}"><img src="${esc(l.src)}" alt="" draggable="false"></div>`).join('');
      lay.querySelectorAll('img').forEach(im => { if (!im.complete) im.addEventListener('load', paintSel); });
    };
    const paintCtl = () => {
      if (sel === -2) { ctl.hidden = true; return; }
      ctl.hidden = false;
      if (sel === -1) {
        ctl.innerHTML = `<div class="hc-ct"><b>${esc(opt.bgName || 'Fondo')}</b><span>Arrástrala para moverla. Arrastra una esquina para agrandarla o achicarla y los puntos de los lados para cambiar solo el ancho o el alto.</span></div>
          <div class="hc-a"><button type="button" class="hc-btn ghost" data-a="zout">− Alejar</button><button type="button" class="hc-btn ghost" data-a="zin">+ Acercar</button>${free ? '<button type="button" class="hc-btn ghost" data-a="fitall">Ver foto completa</button>' : ''}<button type="button" class="hc-btn ghost" data-a="unstretch">Proporción original</button><button type="button" class="hc-btn ghost" data-a="bgreset">Restablecer encuadre</button></div>`;
      } else {
        ctl.innerHTML = `<div class="hc-ct"><b>Imagen ${sel + 1}</b><span>Arrástrala para moverla · esquina: agrandar o achicar · puntos de los lados: solo ancho o alto · círculo de arriba: girar</span></div>
          <div class="hc-a"><button type="button" class="hc-btn ghost" data-a="unstretch">Proporción original</button><button type="button" class="hc-btn ghost" data-a="rot90">Girar 90°</button><button type="button" class="hc-btn ghost" data-a="norot">Sin giro</button><button type="button" class="hc-btn ghost" data-a="front">Traer al frente</button><button type="button" class="hc-btn ghost" data-a="back">Enviar atrás</button><button type="button" class="hc-btn ghost" data-a="center">Centrar</button><button type="button" class="hc-btn danger" data-a="del">Quitar</button></div>`;
      }
    };
    const paintAll = () => { paintBg(); paintLayers(); paintCtl(); paintSel(); };
    const select = n => { sel = n; paintAll(); };
    if (window.ResizeObserver) new ResizeObserver(() => paintSel()).observe(stage);

    // Drag / resize / rotate
    let drag = null;
    wrap.addEventListener('pointerdown', e => {
      const hd = e.target.closest('.hc-hd'), lEl = e.target.closest('.hc-l'), z = SZ();
      if (hd) { const g = geom(); if (!g) return; drag = { t: 'hd', d: hd.dataset.d, px: e.clientX, py: e.clientY, g, z, ar: sel >= 0 ? layerAr(sel) : 0 }; e.preventDefault(); wrap.setPointerCapture(e.pointerId); return; }
      if (lEl) {
        const i = +lEl.dataset.i; if (sel !== i) { sel = i; paintAll(); }
        const l = state.layers[i]; drag = { t: 'move', i, px: e.clientX, py: e.clientY, x0: l.x, y0: l.y, z };
        e.preventDefault(); wrap.setPointerCapture(e.pointerId);
      } else if (e.target.closest('.hc-stage')) {
        if (state.image) { if (sel !== -1) { sel = -1; paintAll(); } drag = { t: 'bg', px: e.clientX, py: e.clientY, z }; e.preventDefault(); wrap.setPointerCapture(e.pointerId); }
        else select(-2);
      }
    });
    wrap.addEventListener('pointermove', e => {
      if (!drag) return; const z = drag.z, dx = e.clientX - drag.px, dy = e.clientY - drag.py;
      if (drag.t === 'move') { const l = state.layers[drag.i]; l.x = clamp(drag.x0 + dx / z.W * 100, -10, 110); l.y = clamp(drag.y0 + dy / z.H * 100, -10, 110); syncLayer(drag.i); paintSel(); }
      else if (drag.t === 'bg') {
        if (!drag.conv) { ensureFree(); drag.x0 = state.fit.x; drag.y0 = state.fit.y; drag.conv = 1; }
        const f = state.fit; f.x = clamp(drag.x0 + dx / z.W * 100, -150, 250); f.y = clamp(drag.y0 + dy / z.H * 100, -150, 250); applyBg(); paintSel();
      } else if (drag.t === 'hd') {
        const g = drag.g, rad = g.r * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad), d = drag.d;
        if (sel === -1 && !drag.conv) { ensureFree(); drag.conv = 1; }
        if (d === 'rot') {
          if (sel < 0) return;
          let a = Math.atan2(e.clientY - (z.t + g.cy), e.clientX - (z.l + g.cx)) * 180 / Math.PI + 90; if (a > 180) a -= 360;
          if (e.shiftKey) a = Math.round(a / 15) * 15; else for (const t of [0, 90, -90, 180, -180]) if (Math.abs(a - t) < 3) a = t;
          state.layers[sel].r = Math.round(a * 10) / 10; syncLayer(sel); paintSel(); return;
        }
        const ldx = dx * c + dy * s, ldy = -dx * s + dy * c; let nw = g.w, nh = g.h;
        if (d.includes('e')) nw = g.w + ldx; if (d.includes('w')) nw = g.w - ldx; if (d.includes('s')) nh = g.h + ldy; if (d.includes('n')) nh = g.h - ldy;
        const MIN = 14;
        if (d.length === 2 && !e.shiftKey) { let k = Math.max(nw / g.w, nh / g.h); k = Math.max(k, MIN / Math.min(g.w, g.h)); nw = g.w * k; nh = g.h * k; }
        nw = Math.max(MIN, nw); nh = Math.max(MIN, nh);
        const lsx = d.includes('e') ? (nw - g.w) / 2 : d.includes('w') ? -(nw - g.w) / 2 : 0, lsy = d.includes('s') ? (nh - g.h) / 2 : d.includes('n') ? -(nh - g.h) / 2 : 0;
        const cx = g.cx + lsx * c - lsy * s, cy = g.cy + lsx * s + lsy * c;
        if (sel >= 0) { const l = state.layers[sel]; l.w = clamp(nw / z.W * 100, 2, 400); l.sy = Math.round(clamp(nh / (l.w / 100 * z.W * drag.ar), .05, 20) * 1000) / 1000; l.x = cx / z.W * 100; l.y = cy / z.H * 100; syncLayer(sel); }
        else { const f = state.fit; f.z = clamp(nw / z.W, .05, 8); f.sy = Math.round(clamp(nh / (z.H * f.z), .05, 20) * 1000) / 1000; f.x = 50 + (cx - z.W / 2) / z.W * 100; f.y = 50 + (cy - z.H / 2) / z.H * 100; applyBg(); }
        paintSel();
      }
    });
    const end = () => { if (drag) { drag = null; changed(); } };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', e => {
      if (!state.image || sel >= 0 || (!free && sel !== -1)) return; e.preventDefault(); ensureFree(); if (sel !== -1) { sel = -1; paintAll(); }
      state.fit.z = clamp(state.fit.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), ZMIN, ZMAX); applyBg(); paintSel(); changed();
    }, { passive: false });
    stage.addEventListener('keydown', e => { if (sel >= 0 && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); state.layers.splice(sel, 1); sel = -2; paintAll(); changed(); } });

    // Botones
    ctl.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return; const act = a.dataset.a;
      const setZ = z => { ensureFree(); state.fit.z = clamp(z, ZMIN, ZMAX); applyBg(); paintSel(); };
      if (act === 'zin') { setZ((state.fit.z || 1) * 1.15); changed(); return; } if (act === 'zout') { setZ((state.fit.z || 1) / 1.15); changed(); return; }
      if (act === 'fitall') { const im = bgw.querySelector('img'); if (im && im.naturalWidth) { const ar = im.naturalWidth / im.naturalHeight; state.fit = { x: 50, y: 50, z: clamp(Math.min(ar, 1 / ar), ZMIN, ZMAX), sy: 1, free: true }; applyBg(); paintSel(); changed(); } return; }
      if (act === 'bgreset') state.fit = Object.assign({}, DEF);
      else if (act === 'unstretch' && sel === -1) { ensureFree(); state.fit.sy = 1; }
      else if (sel >= 0) {
        const L = state.layers, l = L[sel];
        if (act === 'del') { L.splice(sel, 1); sel = -2; } else if (act === 'center') { l.x = 50; l.y = 50; }
        else if (act === 'unstretch') l.sy = 1;
        else if (act === 'rot90') { let r = Math.round(((l.r || 0) + 90) % 360); if (r > 180) r -= 360; l.r = r; }
        else if (act === 'norot') l.r = 0;
        else if (act === 'front') { L.splice(sel, 1); L.push(l); sel = L.length - 1; } else if (act === 'back') { L.splice(sel, 1); L.unshift(l); sel = 0; }
      }
      paintAll(); changed();
    });
    box.querySelector('.hc-bgfile').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (!f.type.startsWith('image/')) { warn('Ese archivo no es una imagen. Usa JPG o PNG.'); return; }
      if (f.size > 5 * 1048576) { warn('Pesa más de 5 MB. Redúcela e inténtalo de nuevo.'); return; }
      try { const r = await readImage(f, opt.bgMax || 1600, .8); state.image = r.url; state.fit = Object.assign({}, DEF); sel = -1; paintAll(); changed();
        const mw = opt.minW || 1200; warn(r.w < mw ? `Tu imagen mide ${r.w}×${r.h} px: es pequeña y puede verse borrosa (recomendado ${opt.recTxt || '1600×530'}).` : `Tamaño correcto (${r.w}×${r.h} px).`); box.querySelector('.hc-warn').className = 'hc-warn ig-warn ' + (r.w < mw ? 'warn' : 'ok'); }
      catch { warn('No se pudo leer la imagen. Prueba con JPG o PNG.'); }
    });
    box.querySelector('.hc-addfile').addEventListener('change', async e => {
      const fs = [...e.target.files]; e.target.value = '';
      for (const f of fs) {
        if (state.layers.length >= MAX_LAYERS) { warn(`Máximo ${MAX_LAYERS} imágenes extra por diapositiva.`); break; }
        if (!f.type.startsWith('image/')) { warn('Ese archivo no es una imagen.'); continue; }
        if (f.size > 5 * 1048576) { warn('Una imagen pesa más de 5 MB.'); continue; }
        try { const r = await readImage(f, 900, .85); const asp = r.w / r.h; state.layers.push({ src: r.url, x: 25 + state.layers.length * 6, y: 50, w: clamp(asp > 1 ? 30 : 18, 8, 60), r: 0 }); sel = state.layers.length - 1; warn(''); }
        catch { warn('No se pudo leer la imagen.'); }
      }
      paintAll(); changed();
    });
    rmbg.onclick = () => { state.image = ''; state.fit = Object.assign({}, DEF); if (sel === -1) sel = -2; paintAll(); changed(); };
    paintAll();
  }
  // Ajuste de una foto suelta (productos): se aplana en una sola imagen
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  async function bake(state, S) {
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
  function adjust(src, opt) {
    opt = opt || {}; const S = opt.size || 1000;
    const state = { image: src || '', fit: { x: 50, y: 50, z: 1 }, layers: [], contain: true };
    const m = openModal(`<h2>${esc(opt.title || 'Ajustar foto')}</h2><p class="muted" style="margin:.2rem 0 .8rem">Arrastra para mover; usa las esquinas para agrandar o achicar y los puntos de los lados para cambiar solo el ancho o el alto. También puedes agregar más imágenes encima. Al aplicar, todo se guarda como una sola foto.</p>
      <div id="adjBox"></div><p class="ig-warn bad" id="adjErr"></p>
      <div class="acts" style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:.8rem"><button type="button" class="btn ghost" id="adjNo">Cancelar</button><button type="button" class="btn" id="adjOk">Aplicar</button></div>`);
    m.el.classList.add('adj-modal');
    mount(m.el.querySelector('#adjBox'), state, { contain: true, free: true, zmin: .25, zmax: 3, aspect: '1 / 1', maxW: '26rem', zone: false, defFit: { x: 50, y: 50, z: 1 }, sizeTxt: S + ' × ' + S + ' px', emptyTxt: 'Sube una foto o agrega imágenes', bgLabel: 'Cambiar foto', bgName: 'Foto', rmLabel: 'Quitar foto', minW: 600, bgMax: S, recTxt: S + '×' + S });
    m.el.querySelector('#adjNo').onclick = () => m.close();
    m.el.querySelector('#adjOk').onclick = async e => {
      const b = e.currentTarget; b.disabled = true; const er = m.el.querySelector('#adjErr'); er.textContent = '';
      try { const url = await bake(state, S); if (opt.onApply) await opt.onApply(url); m.close(); } catch (x) { er.textContent = 'No se pudo aplicar: ' + (x.message || 'intenta de nuevo'); b.disabled = false; }
    };
  }
  return { mount, enhanceAll, autoEnhance, adjust, bake };
})();
if (typeof document !== 'undefined') { if (document.body) SlideEditor.autoEnhance(); else document.addEventListener('DOMContentLoaded', SlideEditor.autoEnhance); }