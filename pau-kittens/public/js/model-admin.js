'use strict';
// Alta de modelos .glb externos (Admin > Moldes 3D > «Subir modelo 3D»).
// La zona de impresión se define por UV (material o malla PRINT) o por proyección (plana o cilíndrica).
// Se persiste como molde type:'glb' (DB.saveMold).
const ModelEditor = (() => {
  const q = (s, r = document) => r.querySelector(s);

  // Panel «Acomoda tu diseño»
  const ED_HTML = `<div class="mdE" id="mdEd" hidden>
    <div class="mdE-h"><b>Acomoda la imagen en el modelo</b><span class="muted" id="mdEdHint"></span></div>
    <div class="mdE-bar"><label class="btn sm" style="cursor:pointer">+ Agregar imagen<input type="file" id="mdeAddImg" accept="image/*" hidden multiple></label><button type="button" class="btn ghost sm" id="mdeAddTxt">${Util.ic('type')} Agregar texto</button></div>
    <div class="mdE-wrap"><canvas id="mdEdCv" aria-label="Superficie del modelo: arrastra la imagen para moverla"></canvas></div>
    <div class="mdE-layers" id="mdLayers"></div>
    <div class="mdE-act" id="mdAct" hidden>
      <div class="mdE-txt" id="mdTxt" hidden>
        <textarea id="mdText" rows="2" placeholder="Escribe tu texto..."></textarea>
        <div class="mdE-txtrow"><select id="mdFont" aria-label="Letra">${Viewer3D.FONTS.map(f => `<option value="${f[0]}">${f[1]}</option>`).join('')}</select><input type="color" id="mdTc" value="#ff5fa2" aria-label="Color del texto"><label><input type="checkbox" id="mdBold" checked> Negrita</label><label><input type="checkbox" id="mdOut" checked> Borde blanco</label></div>
      </div>
      <div class="mdE-r mdE-nopat"><span>Tamaño</span><input type="range" id="mdS" min="3" max="600" value="55"><span class="mdE-n"><input type="number" id="mdSn" min="1" max="4000" step="1" value="55">%</span></div>
      <div class="mdE-r mdE-nopat"><span>Giro</span><input type="range" id="mdR" min="-180" max="180" value="0"><span class="mdE-n"><input type="number" id="mdRn" min="-180" max="180" step="1" value="0">°</span></div>
      <div class="mdE-r"><span>Opacidad</span><input type="range" id="mdA" min="5" max="100" value="100"><span class="mdE-n"><input type="number" id="mdAn" min="5" max="100" step="1" value="100">%</span></div>
      <div class="mdE-tools">
        <button type="button" class="btn ghost sm mdE-nopat" id="mdeCover" title="Llena toda la zona sin deformar la imagen (puede recortar los bordes)">${Util.ic('expand')} Cubrir todo</button>
        <button type="button" class="btn ghost sm mdE-nopat" id="mdeStretch" title="Estira la imagen para llenar exactamente toda la zona">${Util.ic('stretch')} Estirar</button>
        <button type="button" class="btn ghost sm mdE-nopat" id="mdeFit">${Util.ic('frame')} Ajustar completa</button>
        <button type="button" class="btn ghost sm mdE-nopat" id="mdeCenter">${Util.ic('target')} Centrar</button>
        <button type="button" class="btn ghost sm" id="mdeFlip">${Util.ic('mirror')} Espejo</button>
      </div>
    </div></div>`;
  const injectEdCss = () => {
    if (document.getElementById('mdeCss')) return;
    const st = document.createElement('style'); st.id = 'mdeCss';
    st.textContent = `.mdE{margin:.9rem 0;padding:.8rem;border:2px solid var(--line);border-radius:1.1rem;background:var(--blue-soft)}.mdE[hidden]{display:none}
.mdE-h{display:flex;flex-direction:column;gap:.1rem;margin-bottom:.5rem}.mdE-h b{font:600 1.05rem 'Fredoka',sans-serif;color:var(--blue)}.mdE-h .muted{font-size:.8rem}
.mdE-bar{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.6rem}
.mdE-wrap{border-radius:.8rem;overflow:hidden;border:2px solid var(--line-strong);background:repeating-conic-gradient(#f2f6fb 0 25%,#fff 0 50%) 0 0/16px 16px}.mdE-wrap canvas{display:block;width:100%;height:auto;touch-action:none;cursor:move}
.mdE-layers{display:grid;gap:.35rem;margin-top:.6rem}
.mdE-l{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.3rem .6rem;border:2px solid var(--line);border-radius:.8rem;background:var(--white);cursor:pointer;font:800 .85rem 'Nunito',sans-serif}.mdE-l.on{border-color:var(--pink);box-shadow:0 0 0 3px rgba(255,95,162,.18)}
.mdE-l .mdE-ln{display:flex;align-items:center;gap:.4rem;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdE-l .mdE-la{display:flex;gap:.25rem}.mdE-l .mdE-la button{display:grid;place-items:center;width:1.9rem;height:1.9rem;border:2px solid var(--line);border-radius:.6rem;background:transparent;color:inherit;cursor:pointer}
.mdE-l .mdE-la button:hover{border-color:var(--pink)}
.mdE-r{display:grid;grid-template-columns:4.2rem 1fr 5.4rem;align-items:center;gap:.5rem;margin:.5rem 0 0;font:800 .85rem 'Nunito',sans-serif}.mdE-r input[type=range]{width:100%;padding:0;border:0;background:none;accent-color:var(--pink)}
.mdE-n{display:flex;align-items:center;gap:.2rem;color:var(--muted)}.mdE-n input{width:4rem;padding:.25rem .35rem;text-align:right}
.mdE-tools{display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.7rem}
.mdE-txt{display:flex;flex-direction:column;gap:.45rem;margin:.6rem 0 .2rem}.mdE-txt textarea{min-height:3.2rem;resize:vertical}
.mdE-txtrow{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;font:800 .82rem 'Nunito',sans-serif}.mdE-txtrow select{width:auto;flex:1 1 9rem;padding:.35rem .5rem}.mdE-txtrow input[type=checkbox]{width:1.1rem;height:1.1rem;accent-color:var(--pink)}
.mdE-act.pat .mdE-nopat{display:none}`;
    document.head.appendChild(st);
  };
  const prepImg = file => new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); };
    im.onload = () => {
      try {
        let max = 900, url = '';
        for (let t = 0; t < 3; t++) {
          const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
          const d = x.getImageData(0, 0, c.width, c.height).data; let alpha = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break; }
          url = alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .85);
          if (url.length < 650000) break; max *= .7;
        }
        URL.revokeObjectURL(u); res(url);
      } catch (err) { URL.revokeObjectURL(u); rej(err); }
    };
    im.src = u;
  });

  function open(mold, onSaved, pre) {
    const esc = Util.esc, PM = pre && pre.product; // PM: abierto desde un producto (solo ajusta zona e imagen del modelo)
    const S = { id: mold ? mold.id : '', name: mold ? mold.name : (pre && pre.name) || '', info: mold ? mold.info || '' : (pre && pre.info) || '', price: mold ? mold.price || '' : (pre && pre.price) || '', active: mold ? mold.active !== false : true,
      refPhoto: mold && mold.refPhoto || (pre && pre.refPhoto) || '', p: Object.assign({ gloss: .5 }, mold && mold.p), print: mold && mold.print && mold.print.manual ? { ...mold.print } : null, manual: !!(mold && mold.print && mold.print.manual), how: '', md: null, buf: null, fileName: mold && mold.glb ? mold.glb.name : '', glbId: mold && mold.glb ? mold.glb.id : '', v: null, t: 0 };
    const m = openModal(`<h2>${Util.ic('upload')} ${PM ? 'Modelo 3D del producto' : 'Subir modelo 3D (.glb)'}</h2>
      <div class="me-body"><div class="me-left"><div class="me-3d" id="mdBox"><canvas id="md3d"></canvas><div class="pz-tools"><button type="button" class="btn ghost sm" id="mdAuto">⟳ Giro: sí</button><button type="button" class="btn ghost sm" id="mdFront">De frente</button><button type="button" class="btn ghost sm" id="mdBack">Ver atrás</button></div></div>
        <p class="muted" id="mdStats" style="margin:.5rem 0 0;font-size:.85rem"></p></div>
      <div class="me-right" id="mdCtl"></div></div>
      <div class="me-foot"><span class="muted" id="mdMsg"></span><button type="button" class="btn" id="mdSave">${PM ? 'Aplicar al producto' : 'Guardar molde'}</button></div>`, () => { if (S.v) { try { S.v.destroy(); } catch { } } });
    m.el.classList.add('me-modal');
    const ctl = q('#mdCtl', m.el), msg = (t, bad) => { const e = q('#mdMsg', m.el); e.textContent = t || ''; e.style.color = bad ? '#c0264f' : ''; };

    // Panel de controles
    const row = (label, id, min, max, val, step = 1, unit = '') => `<label class="f"><span>${label}</span><b id="${id}V">${Math.round(val * 100) / 100}${unit}</b></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">`;
    const drawCtl = () => {
      const md = S.md, pr = S.print;
      let h = PM ? `<p class="muted" style="margin:.2rem 0 .6rem;font-size:.85rem">${Util.ic('box')} ${esc(S.fileName)}</p><label class="f">Nombre del modelo</label><input type="text" id="mdName" value="${esc(S.name)}">` : `<label class="f">Archivo del modelo</label><input type="file" id="mdFile" accept=".glb,.gltf,model/gltf-binary">
        <p class="muted" style="margin:.2rem 0 .6rem;font-size:.82rem">${S.fileName ? Util.ic('box') + ' ' + esc(S.fileName) : 'Exporta desde Blender con «glTF Binary (.glb)», sin compresión Draco.'}</p>
        <label class="f">Nombre del producto</label><input type="text" id="mdName" value="${esc(S.name)}" placeholder="Ej. Termo 500 ml">
        <label class="f">Precio base (MXN)</label><input type="number" id="mdPrice" min="0" step="0.01" value="${esc(S.price)}">
        <label class="f">Descripción corta</label><input type="text" id="mdInfo" value="${esc(S.info)}" placeholder="Ej. Se imprime alrededor, 12 oz">
        <label class="f">Imagen de referencia <small class="muted">(opcional, no cambia el 3D)</small></label>
        <div class="ref-ed"><div class="mold-ph ref-ph" ${S.refPhoto ? '' : 'hidden'} id="mdRefBox"><img id="mdRefImg" src="${esc(S.refPhoto)}" alt=""></div><div class="ref-side"><input type="file" accept="image/*" id="mdRef"><button type="button" class="btn ghost sm" id="mdRefDel" ${S.refPhoto ? '' : 'hidden'}>Quitar imagen</button></div></div>`;
      if (md && pr) {
        const tg = GLB.targets(md), set = new Set(pr.targets || []), warn = md.warnings && md.warnings.length ? `<div class="hint" style="margin:.4rem 0">${md.warnings.map(esc).join('<br>')}</div>` : '';
        const hasUV = md.meshes.some(x => x.u);
        const how = S.manual ? 'Ajuste manual.' : S.how === 'uv' ? 'Zona de impresión detectada por el material «PRINT».' : S.how === 'body' ? 'Zona automática: la pieza principal del modelo.' : 'Zona automática: todo el modelo.';
        h += `${warn}${PM ? `<label class="f" style="margin-top:.6rem">Imagen del producto en el modelo</label>
          <div style="display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.5rem">${PM.image ? '<button type="button" class="btn sm" id="mdUseImg">Usar la foto del producto</button>' : ''}<button type="button" class="btn ghost sm" id="mdCover">Cubrir toda la zona</button><button type="button" class="btn ghost sm" id="mdClearImg">Quitar imágenes</button></div>
          <input type="file" id="mdTest" accept="image/*"><p class="muted" style="font-size:.82rem;margin:.3rem 0 0">Acomódala con el panel de abajo (mover, tamaño, giro…). Se guarda con el producto y así la verá el cliente.</p>
          <div id="mdStyleBox" style="margin-top:.7rem"><label class="f">Estilo de la imagen</label>
            <div style="display:flex;flex-wrap:wrap;gap:.4rem"><button type="button" class="btn sm" id="mdModeFull">Modelo completo</button><button type="button" class="btn ghost sm" id="mdModePat">Individual · patrón</button></div>
            <div id="mdPatBox" hidden><label class="f"><span>Tamaño</span><b id="mdPSV">35%</b></label><input type="range" id="mdPS" min="8" max="120" value="35">
              <label class="f"><span>Separación</span><b id="mdPGV">10%</b></label><input type="range" id="mdPG" min="0" max="50" value="10">
              <label style="display:flex;gap:.4rem;align-items:center;margin-top:.4rem"><input type="checkbox" id="mdPT" checked> Alternar filas</label></div></div>${ED_HTML}` : '<label class="f" style="margin-top:.6rem">Probar con una imagen</label><input type="file" id="mdTest" accept="image/*">'}
          <p class="muted" style="margin:.5rem 0 0;font-size:.85rem">${Util.ic('check')} ${how} El cliente podrá poner su imagen en todo el modelo o repetirla como patrón.</p>
          <div class="me-map" id="mdMapBox">
            <div class="me-map-h"><b>Zona donde va la imagen</b><span class="muted">${pr.mode === 'uv' ? 'Ahora sigue el material del modelo' : pr.mode === 'planar' ? 'Arrastra el recuadro o sus bordes' : 'Arrastra las líneas de arriba y abajo'}</span></div>
            <div class="me-map-w"><canvas id="mdMap"></canvas></div>
            <div class="me-map-b">${pr.mode === 'uv' ? '<button type="button" class="btn sm" id="mdDraw">Dibujar la zona a mano</button>' : '<button type="button" class="btn ghost sm" id="mdCenter">Centrar</button><button type="button" class="btn ghost sm" id="mdFull">Toda la pieza</button>'}</div>
          </div>
          <details style="margin-top:.8rem"><summary style="cursor:pointer;font-weight:800">Ajuste avanzado (opcional)</summary>
          ${S.manual ? '<button type="button" class="btn ghost sm" id="mdAutoBack" style="margin:.5rem 0">Volver al modo automático</button>' : ''}
          <label class="f">Zona de impresión</label>
          <select id="mdMode"><option value="uv" ${pr.mode === 'uv' ? 'selected' : ''} ${hasUV ? '' : 'disabled'}>Por UV (el material marcado se imprime completo)</option><option value="planar" ${pr.mode === 'planar' ? 'selected' : ''}>Proyectar de frente (plano)</option><option value="cyl" ${pr.mode === 'cyl' ? 'selected' : ''}>Proyectar alrededor (parte del cilindro)</option><option value="wrap" ${pr.mode === 'wrap' ? 'selected' : ''}>Proyectar vuelta completa (termo, vaso)</option></select>
          <label class="f">${pr.mode === 'uv' ? 'Materiales / mallas que llevan el diseño' : 'Partes donde se proyecta (vacío = todo)'}</label>
          <div class="chk-list" style="max-height:9rem;overflow:auto;border:2px solid var(--line);border-radius:.7rem;padding:.4rem .6rem">${tg.mats.map(x => `<label style="display:flex;gap:.4rem;align-items:center"><input type="checkbox" data-tg="${esc(x.id)}" ${set.has(x.id) ? 'checked' : ''}> Material <b>${esc(x.name)}</b> <small class="muted">${x.tris} tri.</small></label>`).join('')}${tg.meshes.length > 1 ? tg.meshes.map(x => `<label style="display:flex;gap:.4rem;align-items:center"><input type="checkbox" data-tg="${esc(x.id)}" ${set.has(x.id) ? 'checked' : ''}> Malla <b>${esc(x.name)}</b> <small class="muted">${x.tris} tri.</small></label>`).join('') : ''}</div>`;
        if (pr.mode !== 'uv') {
          h += row('Altura del centro', 'mdCy', 0, 1, pr.cy, .01) + row('Alto de la zona', 'mdH', .05, 1, pr.h, .01);
          if (pr.mode === 'planar') h += row('Centro horizontal', 'mdCx', 0, 1, pr.cx, .01) + row('Ancho de la zona', 'mdW', .05, 1, pr.w, .01);
          if (pr.mode === 'cyl') h += row('Giro (hacia dónde mira)', 'mdAng', -180, 180, pr.ang, 1, '°') + row('Ancho (arco)', 'mdArc', 20, 340, pr.arc, 1, '°');
        }
        h += `<label style="display:flex;gap:.4rem;align-items:center;margin-top:.5rem"><input type="checkbox" id="mdFx" ${pr.flipX ? 'checked' : ''}> Voltear horizontal (si el texto sale al revés)</label>
          <label style="display:flex;gap:.4rem;align-items:center"><input type="checkbox" id="mdFy" ${pr.flipY ? 'checked' : ''}> Voltear vertical</label>
          <label class="f" style="margin-top:.6rem"><span>Brillo</span><b id="mdGlV">${Math.round(S.p.gloss * 100)}%</b></label><input type="range" id="mdGl" min="0" max="1" step=".05" value="${S.p.gloss}">
          </details>`;
      }
      ctl.innerHTML = h; mapInit(); try { styleSync(); } catch { } try { edShow(); } catch { }
    };

    // Mapa de la zona (vista frontal) editable con mouse o touch
    const MAP = { max: 290, pad: 9 };
    const mapBg = () => {
      const md = S.md; if (!md) return null; const bb = md.bbox, W = (bb.max[0] - bb.min[0]) || 1, H = (bb.max[1] - bb.min[1]) || 1, k = Math.min(MAP.max / W, MAP.max / H), cw = Math.max(80, Math.round(W * k)), ch = Math.max(80, Math.round(H * k)), dpr = 2;
      const c = document.createElement('canvas'); c.width = cw * dpr; c.height = ch * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr);
      let n = 0; md.meshes.forEach(m => n += m.i.length / 3); const st = Math.max(1, Math.floor(n / 24000));
      g.fillStyle = 'rgba(125,145,185,.5)'; g.strokeStyle = 'rgba(125,145,185,.5)'; g.lineWidth = .6;
      md.meshes.forEach(m => { for (let t = 0; t < m.i.length / 3; t += st) {
        g.beginPath(); for (let j = 0; j < 3; j++) { const v = m.i[t * 3 + j], x = (m.p[v * 3] - bb.min[0]) / W * cw, y = (1 - (m.p[v * 3 + 1] - bb.min[1]) / H) * ch; j ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fill(); g.stroke(); } });
      return { c, cw, ch };
    };
    const rectOf = pr => pr.mode === 'planar' ? { x0: pr.cx - pr.w / 2, x1: pr.cx + pr.w / 2, y0: pr.cy - pr.h / 2, y1: pr.cy + pr.h / 2 } : { x0: 0, x1: 1, y0: pr.cy - pr.h / 2, y1: pr.cy + pr.h / 2 };
    const mapPaint = () => {
      const cv = q('#mdMap', m.el); if (!cv || !MAP.bg || !S.print) return; const { cw, ch } = MAP.bg, g = cv.getContext('2d'), pr = S.print, dpr = 2;
      const P = MAP.pad; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw + 2 * P, ch + 2 * P); g.translate(P, P); g.drawImage(MAP.bg.c, 0, 0, cw, ch);
      if (pr.mode === 'uv') return;
      const r = rectOf(pr), x = r.x0 * cw, w = (r.x1 - r.x0) * cw, y = (1 - r.y1) * ch, h = (r.y1 - r.y0) * ch;
      g.fillStyle = 'rgba(255,79,155,.2)'; g.fillRect(x, y, w, h); g.setLineDash([6, 4]); g.lineWidth = 2; g.strokeStyle = '#ff4f9b'; g.strokeRect(x, y, w, h); g.setLineDash([]);
      g.fillStyle = '#ff4f9b'; const hs = 5; const pts = pr.mode === 'planar' ? [[x, y], [x + w / 2, y], [x + w, y], [x, y + h / 2], [x + w, y + h / 2], [x, y + h], [x + w / 2, y + h], [x + w, y + h]] : [[x + w / 2, y], [x + w / 2, y + h]];
      pts.forEach(([px, py]) => g.fillRect(px - hs, py - hs, hs * 2, hs * 2));
    };
    const mapInit = () => {
      const cv = q('#mdMap', m.el); if (!cv) return; MAP.bg = mapBg(); if (!MAP.bg) return;
      const P2 = MAP.pad * 2; cv.width = (MAP.bg.cw + P2) * 2; cv.height = (MAP.bg.ch + P2) * 2; cv.style.width = (MAP.bg.cw + P2) + 'px'; cv.style.height = (MAP.bg.ch + P2) + 'px'; mapPaint();
    };
    const sliderSync = () => { const pr = S.print; if (!pr) return; [['mdCx', 'cx'], ['mdCy', 'cy'], ['mdW', 'w'], ['mdH', 'h']].forEach(([id, k]) => { const i = q('#' + id, m.el); if (i) { i.value = pr[k]; const l = q('#' + id + 'V', m.el); if (l) l.textContent = Math.round(pr[k] * 100) / 100; } }); };
    const clamp01 = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    let drag = null;
    const mapPos = e => { const cv = q('#mdMap', m.el), b = cv.getBoundingClientRect(); const P = MAP.pad, iw = MAP.bg.cw, ih = MAP.bg.ch, k = b.width / (iw + 2 * P); return { x: clamp01((e.clientX - b.left) / k - P) / iw > 1 ? 1 : clamp01(((e.clientX - b.left) / k - P) / iw), y: clamp01(1 - ((e.clientY - b.top) / k - P) / ih), px: iw * k, py: ih * k }; };
    const hit = (pos) => {
      const pr = S.print, r = rectOf(pr), tx = 12 / pos.px, ty = 12 / pos.py, near = (a, b, t) => Math.abs(a - b) < t, inX = pos.x > r.x0 - tx && pos.x < r.x1 + tx, inY = pos.y > r.y0 - ty && pos.y < r.y1 + ty;
      if (!inX || !inY) return null;
      let l = pr.mode === 'planar' && near(pos.x, r.x0, tx), rt = pr.mode === 'planar' && near(pos.x, r.x1, tx), t = near(pos.y, r.y1, ty), b = near(pos.y, r.y0, ty);
      if (l || rt || t || b) return { l, r: rt, t, b };
      return { move: true };
    };
    const mapCursor = h => !h ? 'default' : h.move ? 'move' : (h.l || h.r) && (h.t || h.b) ? ((h.l && h.t) || (h.r && h.b) ? 'nwse-resize' : 'nesw-resize') : (h.l || h.r) ? 'ew-resize' : 'ns-resize';
    m.el.addEventListener('pointerdown', e => {
      if (e.target.id !== 'mdMap' || !S.print || S.print.mode === 'uv') return; const pos = mapPos(e), h = hit(pos); if (!h) return;
      e.preventDefault(); e.target.setPointerCapture(e.pointerId); drag = { h, start: pos, r0: rectOf(S.print) };
    });
    m.el.addEventListener('pointermove', e => {
      if (e.target.id !== 'mdMap' || !S.print) return; const pos = mapPos(e), pr = S.print;
      if (!drag) { e.target.style.cursor = pr.mode === 'uv' ? 'default' : mapCursor(hit(pos)); return; }
      const { h, start, r0 } = drag, dx = pos.x - start.x, dy = pos.y - start.y, MIN = .05; let { x0, x1, y0, y1 } = r0;
      if (h.move) { const w = x1 - x0, hh = y1 - y0; if (pr.mode === 'planar') { x0 = clamp01(x0 + dx, 0, 1 - w); x1 = x0 + w; } y0 = clamp01(y0 + dy, 0, 1 - hh); y1 = y0 + hh; }
      else { if (h.l) x0 = clamp01(x0 + dx, 0, x1 - MIN); if (h.r) x1 = clamp01(x1 + dx, x0 + MIN, 1); if (h.t) y1 = clamp01(y1 + dy, y0 + MIN, 1); if (h.b) y0 = clamp01(y0 + dy, 0, y1 - MIN); }
      if (pr.mode === 'planar') { pr.cx = (x0 + x1) / 2; pr.w = x1 - x0; } pr.cy = (y0 + y1) / 2; pr.h = y1 - y0; S.manual = true; sliderSync(); mapPaint(); later();
    });
    const endDrag = () => { drag = null; }; m.el.addEventListener('pointerup', endDrag); m.el.addEventListener('pointercancel', endDrag);

    // 3D
    const sync = async () => {
      const md = S.md; if (!md || !S.v) return; const my = ++S.t;
      try {
        GLB_DRAFT(md);
        await Viewer3D.registerMolds([{ id: 'draft', name: S.name || 'Modelo', type: 'glb', photo: '', glb: { id: 'draft' }, print: S.manual ? { ...S.print, manual: true } : null, p: S.p }]);
        if (my !== S.t) return; S.v.setKind('m_draft'); S.v.rebuild(); msg(''); try { edShow(); } catch { }
      } catch (e) { console.error(e); msg(e.message || 'No se pudo mostrar el modelo.', true); }
    };
    const GLB_DRAFT = md => Viewer3D.cacheModel('draft', md);
    const later = () => { clearTimeout(S.tm); S.tm = setTimeout(sync, 160); };
    const ensureViewer = () => { if (!S.v) { try { S.v = Viewer3D.create(q('#md3d', m.el)); } catch { S.v = null; } if (!S.v) msg('Tu navegador no pudo abrir el visor 3D.', true); } return !!S.v; };
    const stats = () => { const e = q('#mdStats', m.el), md = S.md; e.textContent = md ? `${md.stats.tris.toLocaleString()} triángulos · ${md.stats.meshes} mallas · ${md.mats.length} materiales` : 'Sube un archivo .glb para empezar.'; };

    const load = async (buf, name) => {
      msg('Leyendo el modelo…');
      try {
        const md = await GLB.parse(buf); S.md = md; S.buf = buf; S.fileName = name || S.fileName;
        const A = GLB.autoPrint(md); S.how = A.how; S.autoCfg = A.cfg; if (!S.print) { S.print = { ...A.cfg }; S.manual = false; }
        if (!S.name) S.name = (name || '').replace(/\.(glb|gltf)$/i, '').replace(/[-_]+/g, ' ').trim();
        drawCtl(); stats(); if (ensureViewer()) await sync();
        msg(S.manual ? '' : S.how === 'uv' ? 'Encontré la zona «PRINT» y la dejé lista.' : 'Listo: el diseño se aplicará sobre el modelo automáticamente.');
      } catch (e) { console.error(e); msg(e.message || 'No se pudo leer ese archivo.', true); }
    };

    // Estilo de la imagen: completo o individual
    const styleSync = () => {
      const bx = q('#mdStyleBox', m.el); if (!bx || !S.v) return;
      bx.hidden = !S.v.canPattern; const pat = S.v.mode === 'pattern', p = S.v.pat;
      q('#mdModeFull', m.el).classList.toggle('ghost', pat); q('#mdModePat', m.el).classList.toggle('ghost', !pat);
      q('#mdPatBox', m.el).hidden = !pat;
      q('#mdPS', m.el).value = Math.round(p.size * 100); q('#mdPSV', m.el).textContent = Math.round(p.size * 100) + '%';
      q('#mdPG', m.el).value = Math.round(p.gap * 100); q('#mdPGV', m.el).textContent = Math.round(p.gap * 100) + '%'; q('#mdPT', m.el).checked = !!p.stagger;
    };
    m.el.addEventListener('input', e => {
      if (!S.v) return; const id = e.target.id;
      if (id === 'mdPS') S.v.setPat({ size: e.target.value / 100 }); else if (id === 'mdPG') S.v.setPat({ gap: e.target.value / 100 }); else if (id === 'mdPT') S.v.setPat({ stagger: e.target.checked }); else return;
      styleSync();
    });
    // «Acomoda tu diseño»
    const ed = {};
    const edDraw = () => {
      const cv = q('#mdEdCv', m.el), v = S.v; if (!cv || !v) return;
      const W = Math.round(cv.clientWidth * (devicePixelRatio || 1)) || 600, H = Math.max(40, Math.round(W / v.ratio)), g = cv.getContext('2d');
      const tmp = document.createElement('canvas'); v.drawDecal(tmp, W); cv.width = W; cv.height = H;
      const col = v.baseColor; g.fillStyle = `rgb(${col.map(c => Math.round(c * 255)).join(',')})`; g.fillRect(0, 0, W, H); g.drawImage(tmp, 0, 0);
      if (v.clip === 'circle') { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.arc(W / 2, H / 2, Math.min(W, H) / 2 - 1, 0, Math.PI * 2, true); g.fillStyle = 'rgba(255,255,255,.72)'; g.fill('evenodd'); g.restore(); }
      g.strokeStyle = 'rgba(255,95,162,.7)'; g.lineWidth = 2; g.setLineDash([8, 6]); g.strokeRect(1, 1, W - 2, H - 2);
      if (v.wrap) { g.beginPath(); g.moveTo(W / 4, 0); g.lineTo(W / 4, H); g.moveTo(W * .75, 0); g.lineTo(W * .75, H); g.strokeStyle = 'rgba(61,143,232,.45)'; g.stroke();
        g.setLineDash([]); g.fillStyle = 'rgba(61,143,232,.8)'; g.font = `800 ${Math.max(11, W / 45)}px Nunito, sans-serif`; g.textAlign = 'center'; g.fillText('FRENTE', W / 2, H - 8); g.fillText('atrás', W / 8, H - 8); g.fillText('atrás', W * .875, H - 8); }
      g.setLineDash([]);
    };
    const drawLayers = () => {
      const box = q('#mdLayers', m.el); if (!box || !S.v) return; const ls = S.v.layers().slice().reverse();
      box.innerHTML = ls.map(l => `<div class="mdE-l ${l.active ? 'on' : ''}" data-i="${l.i}"><span class="mdE-ln">${Util.ic(l.type === 'img' ? 'image' : 'type')} ${esc(l.label)}</span>
        <span class="mdE-la"><button type="button" data-a="up" title="Subir capa">${Util.ic('up')}</button><button type="button" data-a="dn" title="Bajar capa">${Util.ic('down')}</button><button type="button" data-a="dup" title="Duplicar">${Util.ic('copy')}</button><button type="button" data-a="del" title="Quitar">${Util.ic('trash')}</button></span></div>`).join('');
    };
    const syncAct = () => {
      const act = q('#mdAct', m.el); if (!act || !S.v) return; const L = S.v.get(); act.hidden = !L; act.classList.toggle('pat', S.v.mode === 'pattern'); if (!L) return;
      const s = Math.round(L.s * 100), d = Math.round(L.r * 180 / Math.PI), a = Math.round(L.a * 100), set = (id, v) => { const i = q('#' + id, m.el); if (i && document.activeElement !== i) i.value = v; };
      q('#mdS', m.el).max = Math.max(600, Math.ceil(S.v.coverS() * 125 / 50) * 50, s);
      set('mdS', s); set('mdSn', s); set('mdR', d); set('mdRn', d); set('mdA', a); set('mdAn', a);
      const txt = L.type === 'text'; q('#mdTxt', m.el).hidden = !txt; q('#mdeCover', m.el).hidden = txt; q('#mdeStretch', m.el).hidden = txt;
      if (txt) { const t = q('#mdText', m.el); if (document.activeElement !== t) t.value = L.text; q('#mdFont', m.el).value = L.font; q('#mdTc', m.el).value = L.color; q('#mdBold', m.el).checked = !!L.bold; q('#mdOut', m.el).checked = !!L.outline; }
    };
    const edShow = () => {
      const bx = q('#mdEd', m.el); if (!bx) return; bx.hidden = !S.v; if (!S.v) return;
      q('#mdEdHint', m.el).textContent = S.v.mode === 'pattern' ? 'Así se repite el patrón. Ajusta tamaño y separación en «Estilo de la imagen».' : S.v.wrap ? 'Es la superficie desenrollada: lo que sale por un lado entra por el otro. Arrastra para mover; la rueda del mouse cambia el tamaño.' : S.v.cut ? 'El borde del producto sigue la silueta del dibujo. Toca la imagen y arrástrala.' : 'Solo se imprime dentro del recuadro. Arrastra la imagen para moverla; la rueda del mouse cambia el tamaño.';
      drawLayers(); syncAct(); edDraw();
    };
    const edSet = p => { if (!S.v || !S.v.get()) return; S.v.set(p); syncAct(); edDraw(); };
    m.el.addEventListener('pointerdown', e => {
      if (e.target.id !== 'mdEdCv' || !S.v || S.v.mode === 'pattern') return;
      const r = e.target.getBoundingClientRect(), i = S.v.hit((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      if (i >= 0 && i !== S.v.active) { S.v.select(i); drawLayers(); syncAct(); edDraw(); }
      e.target.setPointerCapture(e.pointerId); ed.drag = [e.clientX, e.clientY]; e.preventDefault();
    });
    m.el.addEventListener('pointermove', e => {
      if (e.target.id !== 'mdEdCv' || !ed.drag || !S.v || !S.v.get()) return;
      const r = e.target.getBoundingClientRect(), t = S.v.get(); edSet({ x: t.x + (e.clientX - ed.drag[0]) / r.width, y: t.y + (e.clientY - ed.drag[1]) / r.height }); ed.drag = [e.clientX, e.clientY];
    });
    const edEnd = () => { ed.drag = null; }; m.el.addEventListener('pointerup', edEnd); m.el.addEventListener('pointercancel', edEnd);
    m.el.addEventListener('wheel', e => { if (e.target.id !== 'mdEdCv' || !S.v || !S.v.get() || S.v.mode === 'pattern') return; e.preventDefault(); edSet({ s: S.v.get().s * Math.exp(-e.deltaY * .0015) }); }, { passive: false });
    m.el.addEventListener('click', e => {
      if (!S.v) return; const id = e.target.id || (e.target.closest('button') || {}).id;
      const row = e.target.closest('.mdE-l');
      if (row) { const i = +row.dataset.i, a = (e.target.closest('[data-a]') || {}).dataset;
        if (a && a.a === 'up') { S.v.select(i); S.v.move(1); } else if (a && a.a === 'dn') { S.v.select(i); S.v.move(-1); }
        else if (a && a.a === 'dup') S.v.duplicate(i); else if (a && a.a === 'del') S.v.remove(i); else S.v.select(i);
        edShow(); return; }
      if (id === 'mdeCover') { S.v.cover(); syncAct(); edDraw(); } else if (id === 'mdeStretch') { S.v.stretch(); syncAct(); edDraw(); }
      else if (id === 'mdeFit') { S.v.fit(); syncAct(); edDraw(); } else if (id === 'mdeCenter') { S.v.center(); syncAct(); edDraw(); }
      else if (id === 'mdeFlip') edSet({ flip: !(S.v.get() || {}).flip });
      else if (id === 'mdeAddTxt') { S.v.addText('Tu texto'); edShow(); const t = q('#mdText', m.el); if (t) { t.focus(); t.select(); } }
    });
    m.el.addEventListener('input', e => {
      if (!S.v) return; const id = e.target.id, n = +e.target.value;
      if (id === 'mdS' || id === 'mdSn') { if (n > 0) edSet({ s: n / 100 }); } else if (id === 'mdR' || id === 'mdRn') { if (!isNaN(n)) edSet({ r: n * Math.PI / 180 }); }
      else if (id === 'mdA' || id === 'mdAn') { if (n > 0) edSet({ a: Math.min(100, n) / 100 }); }
      else if (id === 'mdText') { edSet({ text: e.target.value || ' ' }); drawLayers(); } else if (id === 'mdTc') edSet({ color: e.target.value });
    });
    m.el.addEventListener('change', async e => {
      const id = e.target.id; if (!S.v) return;
      if (id === 'mdFont') edSet({ font: e.target.value }); else if (id === 'mdBold') edSet({ bold: e.target.checked }); else if (id === 'mdOut') edSet({ outline: e.target.checked });
      else if (id === 'mdeAddImg') {
        for (const f of [...e.target.files]) { if (!f.type.startsWith('image/')) { msg('Elige imágenes JPG o PNG.', true); continue; } if (f.size > 8 * 1048576) { msg('Una imagen pesa más de 8 MB.', true); continue; }
          try { await S.v.addImage(await prepImg(f)); msg(''); } catch { msg('No se pudo leer la imagen.', true); } }
        e.target.value = ''; edShow();
      }
    });
    addEventListener('resize', () => { try { edDraw(); } catch { } });
    // Eventos
    m.el.addEventListener('click', e => {
      const id = e.target.id; if (!S.v) return;
      if (PM && (id === 'mdModeFull' || id === 'mdModePat')) { S.v.setMode(id === 'mdModePat' ? 'pattern' : 'full'); styleSync(); }
      if (id === 'mdAuto') { S.v.setAuto(!S.v.auto); e.target.textContent = '⟳ Giro: ' + (S.v.auto ? 'sí' : 'no'); }
      if (id === 'mdFront') S.v.reset();
      if (PM && id === 'mdUseImg') S.v.addImage(PM.image).then(() => { S.v.cover(); styleSync(); edShow(); }).catch(() => msg('No se pudo usar la foto del producto.', true));
      if (PM && id === 'mdCover') { S.v.cover(); edShow(); }
      if (PM && id === 'mdClearImg') { while (S.v.layers().length) S.v.remove(0); edShow(); }
      if (id === 'mdDraw' && S.print) { Object.assign(S.print, { mode: 'planar', targets: [], cx: .5, cy: .5, w: .7, h: .6 }); S.manual = true; drawCtl(); sync(); }
      if (id === 'mdCenter' && S.print) { S.print.cy = .5; if (S.print.mode === 'planar') S.print.cx = .5; S.manual = true; sliderSync(); mapPaint(); sync(); }
      if (id === 'mdFull' && S.print) { Object.assign(S.print, S.print.mode === 'planar' ? { cx: .5, cy: .5, w: 1, h: 1 } : { cy: .5, h: 1 }); S.manual = true; sliderSync(); mapPaint(); sync(); }
      if (id === 'mdRefDel') { S.refPhoto = ''; q('#mdRefBox', m.el).hidden = true; e.target.hidden = true; const i = q('#mdRef', m.el); if (i) i.value = ''; i.dispatchEvent(new Event('change', { bubbles: true })); }
      if (id === 'mdAutoBack') { S.manual = false; S.print = { ...S.autoCfg }; drawCtl(); sync(); }
      if (id === 'mdBack') { S.v.view('back'); q('#mdAuto', m.el).textContent = '⟳ Giro: no'; }
    });
    m.el.addEventListener('input', e => {
      const t = e.target, id = t.id, pr = S.print;
      if (id === 'mdName') S.name = t.value; else if (id === 'mdPrice') S.price = t.value; else if (id === 'mdInfo') S.info = t.value;
      else if (id === 'mdGl') { S.p.gloss = +t.value; q('#mdGlV', m.el).textContent = Math.round(S.p.gloss * 100) + '%'; later(); }
      else if (pr && /^md(Cx|Cy|W|H|Ang|Arc)$/.test(id)) { const k = { mdCx: 'cx', mdCy: 'cy', mdW: 'w', mdH: 'h', mdAng: 'ang', mdArc: 'arc' }[id]; pr[k] = +t.value; S.manual = true; q('#' + id + 'V', m.el).textContent = Math.round(pr[k] * 100) / 100 + (k === 'ang' || k === 'arc' ? '°' : ''); later(); }
    });
    m.el.addEventListener('change', async e => {
      const t = e.target, id = t.id, pr = S.print;
      if (id === 'mdFile') { const f = t.files[0]; if (!f) return; if (f.size > 40 * 1024 * 1024) { msg('El archivo pesa más de 40 MB; reduce texturas o polígonos.', true); return; } S.print = null; S.manual = false; S.glbNew = true; await load(f.name.toLowerCase().endsWith('.gltf') ? await f.text() : await f.arrayBuffer(), f.name); if (typeof S.buf === 'string') S.buf = new TextEncoder().encode(S.buf).buffer; }
      else if (id === 'mdMode' && pr) { pr.mode = t.value; S.manual = true; if (pr.mode !== 'uv' && !(pr.targets || []).every(x => x.startsWith('mat:') || x.startsWith('mesh:'))) pr.targets = []; drawCtl(); await sync(); }
      else if (t.dataset && t.dataset.tg && pr) { const set = new Set(pr.targets || []); t.checked ? set.add(t.dataset.tg) : set.delete(t.dataset.tg); pr.targets = [...set]; S.manual = true; await sync(); }
      else if (id === 'mdFx' && pr) { pr.flipX = t.checked; S.manual = true; await sync(); } else if (id === 'mdFy' && pr) { pr.flipY = t.checked; S.manual = true; await sync(); }
      else if (id === 'mdRef') { const f = t.files[0]; if (!f) return; if (!f.type.startsWith('image/') || f.size > 5 * 1048576) { msg('Usa una imagen JPG o PNG de hasta 5 MB.', true); t.value = ''; return; } try { S.refPhoto = await Util.fileToDataURL(f, 800, .85); q('#mdRefImg', m.el).src = S.refPhoto; q('#mdRefBox', m.el).hidden = false; q('#mdRefDel', m.el).hidden = false; msg(''); } catch { msg('No se pudo leer la imagen.', true); } }
      else if (id === 'mdTest') { const f = t.files[0]; if (!f || !S.v) return; try { await S.v.addImage(await prepImg(f)); S.v.cover(); edShow(); } catch { msg('No se pudo leer la imagen de prueba.', true); } t.value = ''; }
    });
    q('#mdSave', m.el).onclick = async () => {
      if (PM) {
        if (!S.md) { msg('El modelo aún no se carga.', true); return; }
        try { PM.onApply({ name: (S.name || '').trim() || PM.model.name, print: S.manual ? { ...S.print, manual: true } : null, p: S.p, design: S.v && S.v.layers().length ? S.v.getDesign() : null }); Util.toast('Modelo actualizado'); m.close(); }
        catch (e) { console.error(e); msg(e.message || 'No se pudo aplicar.', true); }
        return;
      }
      if (!S.md || !S.buf) { msg('Sube primero el archivo .glb.', true); return; }
      if (!S.name.trim()) { msg('Escribe el nombre del producto.', true); return; }
      try {
        msg('Guardando…'); const old = S.glbId, id = (S.glbNew || !old) ? 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) : old;
        let photo = mold ? mold.photo : ''; try { photo = S.v.snapshot(360); } catch { }
        if (S.glbNew || !old) await DB.putModelFile(id, S.buf);
        Viewer3D.cacheModel(id, S.md);
        await DB.saveMold({ id: S.id, name: S.name.trim(), type: 'glb', photo, glb: { id, name: S.fileName, size: S.buf.byteLength || S.buf.length || 0 }, print: S.manual ? { ...S.print, manual: true } : null, p: S.p, info: S.info, price: S.price, active: S.active, refPhoto: S.refPhoto || '' });
        if (old && old !== id) { try { DB.deleteModelFile(old); } catch { } }
        if (pre && pre.replaces) await DB.saveBaseMod(pre.replaces, { active: false });
        Util.toast('Modelo guardado'); m.close(); if (onSaved) onSaved();
      } catch (e) { console.error(e); msg(e.message || 'No se pudo guardar.', true); }
    };

    injectEdCss(); drawCtl(); stats();
    (async () => {
      if (mold && mold.glb) {
        try { const buf = await DB.getModelFile(mold.glb.id); if (!buf) { msg('No encuentro el archivo del modelo en el servidor. Sube el .glb otra vez.', true); return; } S.glbNew = false; await load(buf, mold.glb.name); if (PM && PM.model.design && S.v) { await S.v.setDesign({ ...PM.model.design, kind: 'm_draft' }); try { styleSync(); edShow(); } catch { } } } catch (e) { msg(e.message, true); }
      }
    })();
  }
  return { open };
})();