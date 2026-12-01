'use strict';
// Editor de moldes 3D (Admin > Moldes 3D). Flujo: 1 foto y medidas, 2 eliminación de fondo, 3 zona de impresión, 4 modelo 3D.
// La lógica 3D está en viewer3d.js (sección «Moldes desde fotos»).
const MoldEditor = (() => {
  const q = (s, r = document) => r.querySelector(s);
  const TYPES = {
    cilindro: { label: 'Termo, vaso o botella (cilíndrico)', cm: [7, 20], help: 'Foto de FRENTE, con el producto completo y fondo liso. Se calcula su perfil exacto (cuello, tapa, forma) y la foto se proyecta encima.', p: { wrap: true, gloss: .6 } },
    taza: { label: 'Taza con asa', cm: [8, 9.5], help: 'Foto de FRENTE con el asa a un lado. El cuerpo se revoluciona y el asa se recorta de la foto para darle volumen.', p: { wrap: false, gloss: .75, open: true } },
    plano: { label: 'Plano (póster, mouse pad, totebag, photocard, llavero, microfibra, portavasos…)', cm: [20, 25], help: 'Foto lo más de frente posible. Si salió en ángulo, mueve las 4 esquinas sobre las esquinas del producto y se enderezará sola.', p: { thick: 3, gloss: .4, lie: false, shape: 'libre', corner: .06 } },
    troquelado: { label: 'Troquelado (pin o sticker)', cm: [5, 5], help: 'La forma sale del dibujo de cada cliente (PNG sin fondo). La foto del pin o sticker real aporta el color y acabado del borde.', p: { sub: 'pin', gloss: .6 } }
  };
  const MAXP = 640;

  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const loadImage = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const fileURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Corrección de perspectiva: homografía de las 4 esquinas marcadas a un rectángulo
  function warp(src, quad, W, H) {
    const sd = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, SW = src.width, SH = src.height;
    const [p0, p1, p2, p3] = quad, dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
    let a, b, c, d, e, f, g = 0, h = 0;
    if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) { a = p1.x - p0.x; b = p3.x - p0.x; d = p1.y - p0.y; e = p3.y - p0.y; }
    else { const den = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; a = p1.x - p0.x + g * p1.x; b = p3.x - p0.x + h * p3.x; d = p1.y - p0.y + g * p1.y; e = p3.y - p0.y + h * p3.y; }
    c = p0.x; f = p0.y;
    const out = cv(W, H), ox = out.getContext('2d'), od = ox.createImageData(W, H), o = od.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x + .5) / W, v = (y + .5) / H, k = g * u + h * v + 1, X = clamp((a * u + b * v + c) / k - .5, 0, SW - 1.001), Y = clamp((d * u + e * v + f) / k - .5, 0, SH - 1.001);
      const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, i00 = (y0 * SW + x0) * 4, i10 = i00 + 4, i01 = i00 + SW * 4, i11 = i01 + 4, oi = (y * W + x) * 4;
      for (let ch = 0; ch < 4; ch++) o[oi + ch] = sd[i00 + ch] * (1 - fx) * (1 - fy) + sd[i10 + ch] * fx * (1 - fy) + sd[i01 + ch] * (1 - fx) * fy + sd[i11 + ch] * fx * fy;
    }
    ox.putImageData(od, 0, 0); return out;
  }

  // Eliminación de fondo: color de borde, flood fill desde el contorno y componente conexa mayor
  function autoMask(src, { tol, holes, largest }) {
    const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data, N = W * H;
    const ring = [[], [], []], push = i => { for (let c = 0; c < 3; c++) ring[c].push(d[i * 4 + c]); };
    for (let x = 0; x < W; x++) { push(x); push(W + x); push((H - 1) * W + x); push((H - 2) * W + x); }
    for (let y = 0; y < H; y++) { push(y * W); push(y * W + 1); push(y * W + W - 1); push(y * W + W - 2); }
    const bg = ring.map(a => a.sort((x, y) => x - y)[a.length >> 1]), dist = new Float32Array(N);
    for (let i = 0; i < N; i++) { const dr = d[i * 4] - bg[0], dg = d[i * 4 + 1] - bg[1], db = d[i * 4 + 2] - bg[2]; dist[i] = Math.sqrt(dr * dr + dg * dg + db * db) * (d[i * 4 + 3] < 128 ? 0 : 1); if (d[i * 4 + 3] < 128) dist[i] = 0; }
    const isBg = new Uint8Array(N), qu = new Int32Array(N); let qh = 0, qt = 0;
    const seed = i => { if (!isBg[i] && dist[i] < tol) { isBg[i] = 1; qu[qt++] = i; } };
    for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); } for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
    while (qh < qt) { const i = qu[qh++], x = i % W, y = (i / W) | 0; if (x > 0) seed(i - 1); if (x < W - 1) seed(i + 1); if (y > 0) seed(i - W); if (y < H - 1) seed(i + W); }
    if (holes) for (let i = 0; i < N; i++) if (!isBg[i] && dist[i] < tol * .7) isBg[i] = 1;
    let fg = new Uint8Array(N); for (let i = 0; i < N; i++) fg[i] = isBg[i] ? 0 : 1;
    if (largest) { // conserva la componente conexa más grande (descarta manchas y sombras sueltas)
      const lab = new Int32Array(N); let best = 0, bestN = 0, id = 0;
      for (let s = 0; s < N; s++) { if (!fg[s] || lab[s]) continue; id++; let n = 0; qh = qt = 0; qu[qt++] = s; lab[s] = id;
        while (qh < qt) { const i = qu[qh++]; n++; const x = i % W, y = (i / W) | 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (fg[j] && !lab[j]) { lab[j] = id; qu[qt++] = j; } } }
        if (n > bestN) { bestN = n; best = id; } }
      for (let i = 0; i < N; i++) fg[i] = lab[i] === best ? 1 : 0;
    }
    const out = cv(W, H), ox = out.getContext('2d'), od = ox.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = clamp(x + dx, 0, W - 1), yy = clamp(y + dy, 0, H - 1); a += fg[yy * W + xx]; n++; }
      const i = (y * W + x) * 4; od.data[i] = od.data[i + 1] = od.data[i + 2] = 255; od.data[i + 3] = clamp(((a / n) * 255 - 70) * 1.9, 0, 255);
    }
    ox.putImageData(od, 0, 0); return out;
  }
  const shapeMask = (W, H, shape, corner) => {
    const m = cv(W, H), x = m.getContext('2d'); x.fillStyle = '#fff'; x.beginPath();
    if (shape === 'round') x.ellipse(W / 2, H / 2, W / 2 - 1, H / 2 - 1, 0, 0, Math.PI * 2);
    else { const r = Math.min(W, H) * corner; x.roundRect ? x.roundRect(1, 1, W - 2, H - 2, r) : x.rect(1, 1, W - 2, H - 2); }
    x.fill(); return m;
  };
  const bbox = m => { const W = m.width, H = m.height, d = m.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 > x0 ? { x0, y0, x1: x1 + 1, y1: y1 + 1 } : { x0: 0, y0: 0, x1: W, y1: H }; };

  // Editor
  function open(mold, onSaved) {
    const esc = Util.esc;
    const S = { step: 1, id: '', name: '', type: 'cilindro', cm: { w: 7, h: 20 }, price: '', info: '', active: true, srcCv: null, quad: null, photoCv: null, maskCv: null, zone: null, zoneTouched: false,
      p: { wrap: true, gloss: .6 }, cut: { tol: 46, holes: false, largest: true }, brush: { mode: 'erase', size: 26 }, photoURL: '', maskURL: '', dirtyImg: true, v: null, busy: 0 };
    const m = openModal(`<h2>${Util.ic('layers')} Molde 3D desde fotos</h2>
      <div class="me-steps" id="meSteps"></div>
      <div class="me-body"><div class="me-left"><div class="me-stage" id="meStageBox"><canvas id="meCv"></canvas></div><div class="me-3d" id="me3dBox" hidden><canvas id="me3d"></canvas><div class="pz-tools"><button type="button" class="btn ghost sm" id="meAuto">⟳ Giro: sí</button><button type="button" class="btn ghost sm" id="meFront">De frente</button><button type="button" class="btn ghost sm" id="meBack">Ver atrás</button></div></div></div>
      <div class="me-right" id="meCtl"></div></div>
      <div class="me-foot"><button type="button" class="btn ghost" id="meBackBtn">← Atrás</button><span class="muted" id="meMsg"></span><button type="button" class="btn" id="meNext">Siguiente →</button></div>`, () => { if (S.v) { try { S.v.destroy(); } catch { } } });
    m.el.classList.add('me-modal');
    const stage = q('#meCv', m.el), sx = stage.getContext('2d'), ctl = q('#meCtl', m.el), msg = t => { q('#meMsg', m.el).textContent = t || ''; };
    const names = ['Foto', 'Recorte', 'Zona de impresión', 'Modelo 3D'];

    // Carga de un molde existente (foto ya procesada)
    const init = async () => {
      if (!mold) return;
      Object.assign(S, { id: mold.id, name: mold.name, type: mold.type, cm: { ...mold.cm }, price: mold.price || '', info: mold.info || '', active: mold.active !== false, zone: { ...mold.zone }, zoneTouched: true, p: { ...mold.p } });
      const [ph, mk] = await Promise.all([loadImage(mold.photo), loadImage(mold.mask)]);
      S.photoCv = cv(ph.naturalWidth, ph.naturalHeight); S.photoCv.getContext('2d').drawImage(ph, 0, 0);
      S.maskCv = cv(ph.naturalWidth, ph.naturalHeight); S.maskCv.getContext('2d').drawImage(mk, 0, 0, S.maskCv.width, S.maskCv.height);
      S.photoURL = mold.photo; S.maskURL = mold.mask; S.dirtyImg = false; S.step = 4;
    };

    // Render del escenario
    const maskedPhoto = (ghost = .28) => { const t = cv(S.photoCv.width, S.photoCv.height), x = t.getContext('2d'); x.globalAlpha = ghost; x.drawImage(S.photoCv, 0, 0); x.globalAlpha = 1;
      const f = cv(t.width, t.height), fx = f.getContext('2d'); fx.drawImage(S.photoCv, 0, 0); fx.globalCompositeOperation = 'destination-in'; fx.drawImage(S.maskCv, 0, 0); x.drawImage(f, 0, 0); return t; };
    const draw = () => {
      if (S.step === 1) {
        if (!S.srcCv) { stage.width = 560; stage.height = 360; sx.fillStyle = 'rgba(125,140,179,.12)'; sx.fillRect(0, 0, 560, 360); sx.fillStyle = '#7d8cb3'; sx.font = '700 18px Nunito, sans-serif'; sx.textAlign = 'center';
          sx.fillText(S.photoCv ? 'Esta foto ya está procesada (sube otra para cambiarla)' : 'Sube la foto del producto →', 280, 185); if (S.photoCv) { stage.width = S.photoCv.width; stage.height = S.photoCv.height; sx.drawImage(S.photoCv, 0, 0); } return; }
        stage.width = S.srcCv.width; stage.height = S.srcCv.height; sx.drawImage(S.srcCv, 0, 0);
        if (S.type === 'plano' && S.quad) { sx.strokeStyle = '#ff5fa2'; sx.lineWidth = Math.max(2, stage.width / 220); sx.setLineDash([10, 6]); sx.beginPath(); S.quad.forEach((p, i) => i ? sx.lineTo(p.x, p.y) : sx.moveTo(p.x, p.y)); sx.closePath(); sx.stroke(); sx.setLineDash([]);
          S.quad.forEach((p, i) => { sx.beginPath(); sx.arc(p.x, p.y, Math.max(9, stage.width / 55), 0, 7); sx.fillStyle = '#ff5fa2'; sx.fill(); sx.strokeStyle = '#fff'; sx.lineWidth = 3; sx.stroke(); sx.fillStyle = '#fff'; sx.font = `800 ${Math.max(11, stage.width / 50)}px Nunito, sans-serif`; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText(i + 1, p.x, p.y + 1); }); }
        return;
      }
      if (!S.photoCv) return;
      stage.width = S.photoCv.width; stage.height = S.photoCv.height; sx.drawImage(maskedPhoto(S.step === 2 ? .28 : .1), 0, 0);
      if (S.step === 3 && S.zone) { const W = stage.width, H = stage.height, z = S.zone, x = z.x * W, y = z.y * H, w = z.w * W, h = z.h * H;
        sx.fillStyle = 'rgba(20,30,60,.38)'; sx.fillRect(0, 0, W, y); sx.fillRect(0, y + h, W, H - y - h); sx.fillRect(0, y, x, h); sx.fillRect(x + w, y, W - x - w, h);
        sx.strokeStyle = '#ff5fa2'; sx.lineWidth = Math.max(2, W / 200); sx.setLineDash([10, 6]); sx.strokeRect(x, y, w, h); sx.setLineDash([]);
        [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([a, b]) => { sx.fillStyle = '#ff5fa2'; sx.fillRect(a - 8, b - 8, 16, 16); sx.strokeStyle = '#fff'; sx.lineWidth = 2; sx.strokeRect(a - 8, b - 8, 16, 16); });
        sx.fillStyle = '#fff'; sx.font = `800 ${Math.max(12, W / 40)}px Nunito, sans-serif`; sx.textAlign = 'center'; sx.fillText('Aquí se imprime el diseño', x + w / 2, y + h / 2); }
    };

    // Generación de la foto procesada
    const buildPhoto = () => {
      const t = S.type, asp = S.cm.w / S.cm.h;
      if (t === 'plano') { let W = MAXP, H = Math.round(MAXP / asp); if (H > MAXP) { H = MAXP; W = Math.round(MAXP * asp); } S.photoCv = warp(S.srcCv, S.quad, W, H); }
      else { const k = Math.min(1, MAXP / Math.max(S.srcCv.width, S.srcCv.height)); S.photoCv = cv(S.srcCv.width * k, S.srcCv.height * k); S.photoCv.getContext('2d').drawImage(S.srcCv, 0, 0, S.photoCv.width, S.photoCv.height); }
      S.dirtyImg = true; S.zoneTouched = false; runCut();
    };
    const runCut = () => {
      const W = S.photoCv.width, H = S.photoCv.height;
      if (S.type === 'plano' && S.p.shape !== 'libre') S.maskCv = shapeMask(W, H, S.p.shape, S.p.corner);
      else S.maskCv = autoMask(S.photoCv, S.cut);
      S.dirtyImg = true; defaultZone();
    };
    const defaultZone = () => {
      if (S.zoneTouched || !S.maskCv) return; const b = bbox(S.maskCv), W = S.maskCv.width, H = S.maskCv.height, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      if (S.type === 'plano') S.zone = { x: (b.x0 + bw * .04) / W, y: (b.y0 + bh * .04) / H, w: bw * .92 / W, h: bh * .92 / H };
      else S.zone = { x: (b.x0 + bw * .14) / W, y: (b.y0 + bh * .2) / H, w: bw * .72 / W, h: bh * .62 / H };
    };

    // Paneles de cada paso
    const fld = (id, label, val, type = 'text', extra = '') => `<label class="f">${label}</label><input type="${type}" id="${id}" value="${esc(val)}" ${extra}>`;
    const panels = {
      1: () => `<p class="muted">${esc(TYPES[S.type].help)}</p>
        ${fld('meName', 'Nombre del producto', S.name, 'text', 'placeholder="Ej. Termo 20 oz, Mouse pad, Taza 11 oz"')}
        <label class="f">Tipo de producto</label><select id="meType">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${S.type === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>
        <div class="row2">${S.type === 'plano' || S.type === 'troquelado' ? `${fld('meCw', 'Ancho real (cm)', S.cm.w, 'number', 'min="1" max="200" step="0.1"')}${fld('meCh', 'Alto real (cm)', S.cm.h, 'number', 'min="1" max="200" step="0.1"')}` : `${fld('meCw', 'Diámetro (cm)', S.cm.w, 'number', 'min="1" max="60" step="0.1"')}${fld('meCh', 'Alto (cm)', S.cm.h, 'number', 'min="1" max="80" step="0.1"')}`}</div>
        ${Util.upload('meFile', S.photoCv && !S.srcCv ? 'Cambiar la foto' : 'Subir foto del producto', 'JPG o PNG · producto completo, fondo liso y bien iluminado')}
        ${S.type === 'plano' && S.srcCv ? '<p class="muted">Arrastra los 4 puntos rosas sobre las esquinas del producto (en orden: ↖ ↗ ↘ ↙).</p><button type="button" class="btn ghost sm" id="meQuadReset">Esquinas = toda la foto</button>' : ''}`,
      2: () => `<p class="muted">${S.type === 'plano' ? 'Elige la forma del producto. «Según la foto» quita el fondo automáticamente.' : 'Se quita el fondo automáticamente. Si queda algo mal, retoca con el pincel.'}</p>
        ${S.type === 'plano' ? `<label class="f">Forma</label><select id="meShape"><option value="libre" ${S.p.shape === 'libre' ? 'selected' : ''}>Según la foto (quitar fondo)</option><option value="rect" ${S.p.shape === 'rect' ? 'selected' : ''}>Rectángulo con esquinas redondeadas</option><option value="round" ${S.p.shape === 'round' ? 'selected' : ''}>Círculo / óvalo</option></select>
          ${S.p.shape === 'rect' ? `<label class="f">Esquinas redondeadas <output>${Math.round(S.p.corner * 100)}%</output></label><input type="range" id="meCorner" min="0" max="30" value="${Math.round(S.p.corner * 100)}">` : ''}` : ''}
        ${S.type === 'plano' && S.p.shape !== 'libre' ? '' : `<label class="f">Tolerancia del fondo <output id="meTolV">${S.cut.tol}</output></label><input type="range" id="meTol" min="8" max="140" value="${S.cut.tol}">
          <label class="me-ck"><input type="checkbox" id="meHoles" ${S.cut.holes ? 'checked' : ''}> Quitar también huecos interiores del color del fondo (asas de bolsa, argollas)</label>
          <label class="me-ck"><input type="checkbox" id="meLarge" ${S.cut.largest ? 'checked' : ''}> Quedarme solo con el objeto más grande</label>
          <button type="button" class="btn ghost sm" id="meRecut">Recalcular recorte</button>`}
        <div class="me-brush"><b>Pincel de retoque</b><div class="pz-tools"><button type="button" class="btn sm ${S.brush.mode === 'erase' ? '' : 'ghost'}" data-br="erase">Borrar</button><button type="button" class="btn sm ${S.brush.mode === 'keep' ? '' : 'ghost'}" data-br="keep">Restaurar</button></div>
          <label class="f">Tamaño <output id="meBrV">${S.brush.size}</output></label><input type="range" id="meBr" min="6" max="90" value="${S.brush.size}"></div>
        <p class="muted">Lo que se ve tenue está quitado; lo que se ve completo es el producto.</p>`,
      3: () => `<p class="muted">Arrastra el rectángulo rosa: es la <b>zona de impresión</b> donde el cliente podrá poner su diseño (imágenes y textos).</p>
        <div class="pz-tools"><button type="button" class="btn ghost sm" id="meZAll">Toda la superficie</button><button type="button" class="btn ghost sm" id="meZMid">Centrado</button></div>
        ${S.type === 'cilindro' || S.type === 'taza' ? '<p class="muted">En termos y vasos, el alto de la zona es lo que se imprime; el ancho se usa si eliges «solo frente».</p>' : ''}
        ${S.type === 'troquelado' ? '<p class="muted">En pines y stickers la zona no se usa: el diseño define la forma. Puedes pasar al siguiente paso.</p>' : ''}`,
      4: () => `${fld('meName', 'Nombre del producto', S.name, 'text', 'placeholder="Ej. Termo 20 oz"')}
        ${fld('meInfo', 'Descripción corta (la ve el cliente)', S.info, 'text', 'maxlength="140" placeholder="Ej. Termo de acero con tapa y popote"')}
        <div class="row2">${fld('mePrice', 'Precio base (MXN)', S.price, 'number', 'min="0" placeholder="vacío = automático"')}<label class="me-ck" style="align-self:end"><input type="checkbox" id="meActive" ${S.active ? 'checked' : ''}> Visible en la tienda</label></div>
        <div class="me-adj"><b>Ajustes del modelo</b>
        <label class="f">Brillo / acabado <output id="meGlV">${Math.round((S.p.gloss == null ? .5 : S.p.gloss) * 100)}%</output></label><input type="range" id="meGloss" min="0" max="100" value="${Math.round((S.p.gloss == null ? .5 : S.p.gloss) * 100)}">
        ${S.type === 'cilindro' ? `<label class="f">Impresión</label><select id="meWrap"><option value="1" ${S.p.wrap ? 'selected' : ''}>Toda la vuelta (sublimado)</option><option value="0" ${!S.p.wrap ? 'selected' : ''}>Solo al frente</option></select>` : ''}
        ${S.type === 'taza' ? `<label class="me-ck"><input type="checkbox" id="meOpen" ${S.p.open !== false ? 'checked' : ''}> Boca abierta (se ve el interior)</label>` : ''}
        ${S.type === 'plano' ? `<label class="f">Grosor <output id="meThV">${S.p.thick} mm</output></label><input type="range" id="meThick" min="1" max="12" step="0.5" value="${S.p.thick}">
          <label class="f">Cómo se muestra</label><select id="meLie"><option value="0" ${!S.p.lie ? 'selected' : ''}>De pie (póster, photocard, tote, llavero)</option><option value="1" ${S.p.lie ? 'selected' : ''}>Acostado (mouse pad, portavasos, microfibra)</option></select>` : ''}
        ${S.type === 'troquelado' ? `<label class="f">Es un</label><select id="meSub"><option value="pin" ${S.p.sub !== 'sticker' ? 'selected' : ''}>Pin (con grosor y cierre)</option><option value="sticker" ${S.p.sub === 'sticker' ? 'selected' : ''}>Sticker (vinil delgado)</option></select>` : ''}</div>
        ${Util.upload('meTest', 'Probar con una imagen', 'Solo es una prueba, no se guarda')}
        <button type="button" class="btn block" id="meSave">${Util.ic('save')} Guardar molde</button>`
    };
    const paint = () => {
      q('#meSteps', m.el).innerHTML = names.map((n, i) => `<button type="button" class="${S.step === i + 1 ? 'on' : ''} ${i + 1 < S.step ? 'done' : ''}" data-s="${i + 1}"><b>${i + 1}</b> ${n}</button>`).join('');
      ctl.innerHTML = panels[S.step]();
      q('#meStageBox', m.el).hidden = S.step === 4; q('#me3dBox', m.el).hidden = S.step !== 4;
      q('#meBackBtn', m.el).style.visibility = S.step === 1 ? 'hidden' : 'visible'; q('#meNext', m.el).style.display = S.step === 4 ? 'none' : '';
      stage.style.cursor = S.step === 2 ? 'crosshair' : S.step === 3 ? 'move' : S.step === 1 && S.type === 'plano' ? 'grab' : 'default';
      draw();
    };

    // Navegación
    const canLeave = to => {
      if (to <= S.step) return true;
      if (S.step === 1) { if (!S.name.trim()) { msg('Escribe el nombre del producto.'); return false; } if (!S.photoCv && !S.srcCv) { msg('Sube la foto del producto.'); return false; } if (S.srcCv && S.dirtyShot) buildPhoto(); }
      return true;
    };
    const go = async to => {
      if (S.busy) return; if (!canLeave(to)) return; msg('');
      if (S.step === 1 && to > 1 && S.srcCv && S.dirtyShot !== false) { buildPhoto(); S.dirtyShot = false; }
      S.step = to; paint(); if (to === 4) await start3d();
    };
    m.el.addEventListener('click', e => {
      const s = e.target.closest('[data-s]'); if (s) { const to = +s.dataset.s; if (to === 4 && !S.photoCv) return; if (to > 1 && !S.photoCv && !S.srcCv) { msg('Primero sube la foto.'); return; } go(to); return; }
      if (e.target.id === 'meNext') go(Math.min(4, S.step + 1)); if (e.target.id === 'meBackBtn') go(Math.max(1, S.step - 1));
      const br = e.target.closest('[data-br]'); if (br) { S.brush.mode = br.dataset.br; paint(); }
      switch (e.target.id) {
        case 'meQuadReset': S.quad = quadFull(); draw(); break;
        case 'meRecut': runCut(); draw(); break;
        case 'meZAll': { const b = bbox(S.maskCv), W = S.maskCv.width, H = S.maskCv.height; S.zone = { x: b.x0 / W, y: b.y0 / H, w: (b.x1 - b.x0) / W, h: (b.y1 - b.y0) / H }; S.zoneTouched = true; draw(); break; }
        case 'meZMid': { S.zoneTouched = false; defaultZone(); draw(); break; }
        case 'meSave': save(); break;
        case 'meAuto': { if (S.v) { S.v.setAuto(!S.v.auto); e.target.textContent = '⟳ Giro: ' + (S.v.auto ? 'sí' : 'no'); } break; }
        case 'meFront': if (S.v) { S.v.reset(); } break;
        case 'meBack': if (S.v) { S.v.view('back'); q('#meAuto', m.el).textContent = '⟳ Giro: no'; } break;
      }
    });
    const quadFull = () => { const W = S.srcCv.width, H = S.srcCv.height; return [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }]; };

    // Inputs de los paneles
    const refresh3d = (() => { let tm; return () => { clearTimeout(tm); tm = setTimeout(sync3d, 120); }; })();
    m.el.addEventListener('input', e => {
      const t = e.target, id = t.id;
      if (id === 'meName') S.name = t.value; else if (id === 'meInfo') S.info = t.value; else if (id === 'mePrice') S.price = t.value;
      else if (id === 'meCw') { S.cm.w = Math.max(1, Number(t.value) || 1); S.dirtyShot = true; } else if (id === 'meCh') { S.cm.h = Math.max(1, Number(t.value) || 1); S.dirtyShot = true; }
      else if (id === 'meTol') { S.cut.tol = +t.value; q('#meTolV', m.el).textContent = t.value; clearTimeout(S.tolT); S.tolT = setTimeout(() => { runCut(); draw(); }, 160); }
      else if (id === 'meBr') { S.brush.size = +t.value; q('#meBrV', m.el).textContent = t.value; }
      else if (id === 'meCorner') { S.p.corner = t.value / 100; t.previousElementSibling.querySelector?.('output') && 0; t.parentElement.querySelector('output').textContent = t.value + '%'; runCut(); draw(); }
      else if (id === 'meGloss') { S.p.gloss = t.value / 100; q('#meGlV', m.el).textContent = t.value + '%'; refresh3d(); }
      else if (id === 'meThick') { S.p.thick = +t.value; q('#meThV', m.el).textContent = t.value + ' mm'; refresh3d(); }
    });
    m.el.addEventListener('change', async e => {
      const t = e.target, id = t.id;
      if (id === 'meType') { S.type = t.value; const T = TYPES[S.type]; S.cm = { w: T.cm[0], h: T.cm[1] }; S.p = { ...T.p }; S.dirtyShot = true; S.zoneTouched = false; if (S.srcCv) { S.quad = quadFull(); } paint(); }
      else if (id === 'meFile') { const f = t.files[0]; if (!f) return; try { const im = await loadImage(await fileURL(f)), k = Math.min(1, 720 / Math.max(im.naturalWidth, im.naturalHeight)); S.srcCv = cv(im.naturalWidth * k, im.naturalHeight * k); const x = S.srcCv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, S.srcCv.width, S.srcCv.height); x.drawImage(im, 0, 0, S.srcCv.width, S.srcCv.height); S.quad = quadFull(); S.dirtyShot = true; S.photoCv = null; paint(); } catch { msg('No se pudo leer esa imagen.'); } }
      else if (id === 'meShape') { S.p.shape = t.value; runCut(); paint(); }
      else if (id === 'meHoles') { S.cut.holes = t.checked; runCut(); draw(); } else if (id === 'meLarge') { S.cut.largest = t.checked; runCut(); draw(); }
      else if (id === 'meWrap') { S.p.wrap = t.value === '1'; refresh3d(); } else if (id === 'meOpen') { S.p.open = t.checked; refresh3d(); }
      else if (id === 'meLie') { S.p.lie = t.value === '1'; refresh3d(); } else if (id === 'meSub') { S.p.sub = t.value; refresh3d(); }
      else if (id === 'meActive') S.active = t.checked;
      else if (id === 'meTest') { const f = t.files[0]; if (!f || !S.v) return; try { await S.v.addImage(await Util.fileToDataURL(f, 700)); S.v.cover(); } catch { msg('No se pudo leer la imagen de prueba.'); } t.value = ''; }
    });

    // Pointer / touch sobre el escenario
    let drag = null;
    const pos = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * stage.width, y: (e.clientY - r.top) / r.height * stage.height }; };
    const brushAt = (a, b) => { const x = S.maskCv.getContext('2d'); x.save(); x.lineCap = x.lineJoin = 'round'; x.lineWidth = S.brush.size; x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.globalCompositeOperation = S.brush.mode === 'erase' ? 'destination-out' : 'source-over';
      x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.beginPath(); x.arc(b.x, b.y, S.brush.size / 2, 0, 7); x.fill(); x.restore(); S.dirtyImg = true; };
    stage.addEventListener('pointerdown', e => {
      const p = pos(e); stage.setPointerCapture(e.pointerId);
      if (S.step === 1 && S.type === 'plano' && S.quad) { let bi = -1, bd = 1e9; S.quad.forEach((c, i) => { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; bi = i; } }); drag = { k: 'q', i: bi }; S.quad[bi] = { x: clamp(p.x, 0, stage.width), y: clamp(p.y, 0, stage.height) }; draw(); }
      else if (S.step === 2 && S.maskCv) { drag = { k: 'b', last: p }; brushAt(p, p); draw(); }
      else if (S.step === 3 && S.zone) { const W = stage.width, H = stage.height, z = S.zone, cs = [[z.x * W, z.y * H], [(z.x + z.w) * W, z.y * H], [(z.x + z.w) * W, (z.y + z.h) * H], [z.x * W, (z.y + z.h) * H]];
        const ci = cs.findIndex(c => Math.hypot(c[0] - p.x, c[1] - p.y) < 16); const inside = p.x > z.x * W && p.x < (z.x + z.w) * W && p.y > z.y * H && p.y < (z.y + z.h) * H;
        drag = ci >= 0 ? { k: 'zc', i: ci } : inside ? { k: 'zm', ox: p.x / W - z.x, oy: p.y / H - z.y } : null; S.zoneTouched = true; }
    });
    stage.addEventListener('pointermove', e => {
      if (!drag) return; const p = pos(e), W = stage.width, H = stage.height;
      if (drag.k === 'q') { S.quad[drag.i] = { x: clamp(p.x, 0, W), y: clamp(p.y, 0, H) }; draw(); }
      else if (drag.k === 'b') { brushAt(drag.last, p); drag.last = p; draw(); }
      else if (drag.k === 'zm') { const z = S.zone; z.x = clamp(p.x / W - drag.ox, 0, 1 - z.w); z.y = clamp(p.y / H - drag.oy, 0, 1 - z.h); draw(); }
      else if (drag.k === 'zc') { const z = S.zone, x = clamp(p.x / W, 0, 1), y = clamp(p.y / H, 0, 1), r = z.x + z.w, b = z.y + z.h;
        if (drag.i === 0 || drag.i === 3) { const nx = Math.min(x, r - .04); z.w = r - nx; z.x = nx; } else z.w = Math.max(.04, x - z.x);
        if (drag.i === 0 || drag.i === 1) { const ny = Math.min(y, b - .04); z.h = b - ny; z.y = ny; } else z.h = Math.max(.04, y - z.y); draw(); }
    });
    const endDrag = () => { if (drag && drag.k === 'b') defaultZone(); drag = null; };
    stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);

    // Paso 4: visor 3D del molde
    const imagesURLs = () => { if (!S.dirtyImg && S.photoURL) return; S.photoURL = S.photoCv.toDataURL('image/jpeg', .86); S.maskURL = S.maskCv.toDataURL('image/png'); S.dirtyImg = false; };
    const draftMold = () => { imagesURLs(); return { id: S.id || 'draft', name: S.name || 'Molde', type: S.type, photo: S.photoURL, mask: S.maskURL, zone: { ...S.zone }, cm: { ...S.cm }, p: { ...S.p }, info: S.info, price: Number(S.price) || 0, active: S.active }; };
    const sync3d = async () => {
      if (S.step !== 4 || !S.v) return; msg('Armando el modelo…');
      try { const d = draftMold(); d.id = 'draft'; await Viewer3D.registerMolds([d]); S.v.setKind('m_draft'); S.v.rebuild(); msg(''); }
      catch (err) { console.error(err); msg('No se pudo armar el modelo con esta foto.'); }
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
  return { open, TYPES, tools: { cv, autoMask, bbox, loadImage, fileURL, clamp } };
})();
