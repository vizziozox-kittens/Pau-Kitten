// Capa de datos: wrapper async de /api/* (objeto DB). Solo carrito y favoritos son locales (DB.local)

// Título y palabra destacada del carrusel se muestran tal cual (además migra ajustes guardados con el formato anterior)
function fixSlide(sl) {
  sl = Object.assign({}, sl); const t = String(sl.title || '').trim(), h = String(sl.highlight || '').trim();
  if (t === 'Expresa lo que' && h === 'único') sl.title = 'Expresa lo que te hace';
  return sl;
}

const ICONS = {
  cart: '<path d="M3 4h2.6l2.2 11h10.5l2-8H7"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
  heart: '<path d="M20.8 5a5.2 5.2 0 0 0-7.4 0L12 6.4 10.6 5A5.2 5.2 0 0 0 3.2 12.4L12 21l8.8-8.6A5.2 5.2 0 0 0 20.8 5z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 19l1-12M9 7V4.5h6V7"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7A2.2 2.2 0 0 0 13.3 4.5H6.7A2.2 2.2 0 0 0 4.5 6.7v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/>',
  type: '<path d="M5 6.5V5h14v1.5M12 5v14M9 19h6"/>',
  undo: '<path d="M4 9h10a5 5 0 0 1 0 10H8"/><path d="M8 5 4 9l4 4"/>',
  spin: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/>',
  flip3d: '<path d="M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4"/><path d="M20 12a8 8 0 0 1-14 5.3"/><path d="M6 21v-4h4"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  frame: '<rect x="5" y="5" width="14" height="14" rx="2.5"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>',
  mirror: '<path d="M12 4v16"/><path d="M8 7 3.5 12 8 17z"/><path d="M16 7l4.5 5L16 17z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  bank: '<path d="M3.5 9.5 12 4l8.5 5.5z"/><path d="M6 12v6M10 12v6M14 12v6M18 12v6M4 20h16"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
  cash: '<rect x="3" y="6.5" width="18" height="11" rx="2.5"/><circle cx="12" cy="12" r="2.6"/>',
  paypal: '<path d="M7.5 20.5 9.6 6.5h5.2c2.6 0 4 1.3 3.6 3.6-.5 3-2.6 4.4-5.4 4.4h-2.1l-.7 4.6z"/><path d="M6 17.5 8 4h6.4"/>',
  truck: '<path d="M2.5 6.5h11v9h-11z"/><path d="M13.5 9.5h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m8.8 12.2 2.3 2.3 4.2-4.6"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7.5 8 6 8-6"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  box: '<path d="M12 3.5 20 8v8l-8 4.5L4 16V8z"/><path d="m4 8 8 4.5L20 8M12 12.5v8"/>',
  sparkle: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/>',
  gift: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M3 7h18v3H3zM12 7v13"/><path d="M12 7c-1-2.8-2.4-3.5-3.5-3.5S6.2 5 7 6c.7.8 2.6 1 5 1zM12 7c1-2.8 2.4-3.5 3.5-3.5S17.8 5 17 6c-.7.8-2.6 1-5 1z"/>',
  sad: '<circle cx="12" cy="12" r="8.5"/><path d="M9 15.8c.8-1 1.8-1.5 3-1.5s2.2.5 3 1.5M9.2 10v.01M14.8 10v.01"/>',
  paw: '<ellipse cx="4.7" cy="11.2" rx="2" ry="2.7" transform="rotate(-24 4.7 11.2)"/><ellipse cx="9.1" cy="6.5" rx="2.2" ry="3" transform="rotate(-8 9.1 6.5)"/><ellipse cx="14.9" cy="6.5" rx="2.2" ry="3" transform="rotate(8 14.9 6.5)"/><ellipse cx="19.3" cy="11.2" rx="2" ry="2.7" transform="rotate(24 19.3 11.2)"/><path d="M12 11.1c3.3 0 6.4 2.7 6.4 5.8 0 2.4-1.6 3.5-3.5 3.1-1.1-.2-1.9-.7-2.9-.7s-1.8.5-2.9.7c-1.9.4-3.5-.7-3.5-3.1 0-3.1 3.1-5.8 6.4-5.8z"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  edit: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14 7 3 3"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', upload: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  chart: '<path d="M4 20V5M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  tag: '<path d="M3.5 12.2V4.5h7.7l9 9a1.8 1.8 0 0 1 0 2.5l-5.2 5.2a1.8 1.8 0 0 1-2.5 0z"/><circle cx="8" cy="9" r="1.2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7"/>',
  chat: '<path d="M4 5.5h16v10H12l-4.5 3.5v-3.5H4z"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  p_pin: '<path d="M12 21 4.4 13.4a4.6 4.6 0 0 1 6.5-6.5L12 8l1.1-1.1a4.6 4.6 0 0 1 6.5 6.5z"/><path d="M7.4 11.4a2.3 2.3 0 0 1 1.7-1.7"/>',
  p_llavero: '<circle cx="12" cy="4.6" r="2.2"/><path d="M12 6.8v2.7"/><rect x="6.5" y="9.5" width="11" height="12" rx="2.6"/><path d="M9.6 14.2h4.8M9.6 17.4h3"/>',
  p_termo: '<path d="M8 8h8l-.9 12.6a1.5 1.5 0 0 1-1.5 1.4h-3.2a1.5 1.5 0 0 1-1.5-1.4z"/><path d="M7 8h10V5.8H7z"/><path d="m13.6 5.8 1.6-3.8"/>',
  p_vaso: '<path d="M6.5 9.5h11l-.7 10.8a1.6 1.6 0 0 1-1.6 1.5H8.8a1.6 1.6 0 0 1-1.6-1.5z"/><path d="M6.8 6.6h10.4v2.9H6.8z"/><path d="m14.4 6.6 1.5-4.4"/><path d="M9.5 13.5v3.5"/>',
  p_taza: '<path d="M4.8 8.5h11.4v6.8a4.8 4.8 0 0 1-4.8 4.8h-1.8a4.8 4.8 0 0 1-4.8-4.8z"/><path d="M16.2 10.3H18a2.2 2.2 0 0 1 0 4.5h-1.8"/><path d="M8.6 3.6c0 1 .8 1.4.8 2.4M12.2 3.6c0 1 .8 1.4.8 2.4"/>',
  p_microfibra: '<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="1.8" stroke-dasharray="2.2 2"/><path d="M12 8.2c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3z"/>',
  p_portavasos: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="5.2"/><path d="M18.4 6.8a8.6 8.6 0 0 1 1.7 2.2"/>',
  p_poster: '<rect x="4" y="3.5" width="16" height="17" rx="1.8"/><path d="m6.6 17 4-5.2 3 3.6 2.1-2.6 2.1 4.2"/><circle cx="15.6" cy="8.4" r="1.3"/>',
  p_totebag: '<path d="M5 9h14v12H5z"/><path d="M8.6 9V6.6a3.4 3.4 0 0 1 6.8 0V9"/><path d="M9.5 14.2h5"/>',
  p_sticker: '<path d="M5 4.5h14v9.4l-5.6 5.6H5z"/><path d="M19 13.9h-4.3a1.3 1.3 0 0 0-1.3 1.3v4.3"/><path d="M8.6 9.2h6.8"/>',
  p_photocard: '<rect x="6" y="3" width="12" height="18" rx="2.2"/><rect x="8.2" y="5.3" width="7.6" height="9.2" rx="1"/><path d="M9 17.6h6"/>',
  p_mousepad: '<rect x="3" y="6" width="18" height="12" rx="3.2"/><rect x="10.2" y="8.4" width="3.6" height="5.8" rx="1.8"/><path d="M12 8.4v2.3"/>',
  p_custom: '<path d="M12 3.5 20 8v8l-8 4.5L4 16V8z"/><path d="m4 8 8 4.5L20 8M12 12.5v8"/>',
  stretch: '<path d="M4 12h16M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4"/>',
  grip: '<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/></g>',
  layers: '<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5"/>',
  puzzle: '<path d="M10 4.5h4v3a1.6 1.6 0 1 0 3 0h3v4h-3a1.6 1.6 0 1 0 0 3h3v4h-4.5M10 4.5v3a1.6 1.6 0 1 1-3 0v0H4v4h3a1.6 1.6 0 1 1 0 3H4v4h6.5"/>',
  alert: '<path d="M12 4 3 19.5h18z"/><path d="M12 10v4.5M12 17.2v.01"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  star: '<path d="m12 3.8 2.5 5.3 5.7.7-4.2 4 1.1 5.7-5.1-2.8-5.1 2.8 1.1-5.7-4.2-4 5.7-.7z"/>',
  save: '<path d="M5 4.5h11l3 3V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 4.5V9h7V4.5M8 20v-6h8v6"/>',
  receipt: '<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>'
};
const icon = (n, c = '') => `<svg class="i-svg ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const Util = {
  ic: icon,
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  money: n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n || 0)),
  date: iso => new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }),
  upload: (id, label = 'Elegir imagen', hint = 'o arrástrala aquí', o = {}) =>
    `<label class="upload"><input type="file" id="${id}" accept="${o.accept || 'image/*'}" ${o.multiple ? 'multiple' : ''} ${o.required ? 'required' : ''}>
      <span class="up-ic">${o.icon || icon('camera')}</span><span class="up-tx"><b>${label}</b><small>${hint}</small><span class="up-name"></span></span></label>`,
  fileToDataURL(file, max = 700, q = 0.78) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onerror = rej;
      r.onload = () => {
        const img = new Image();
        img.onerror = rej;
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', q));
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
    });
  },
  toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
  }
};

// Gen3D: modelo 3D automático de pines y stickers a partir de la foto principal. La silueta se extrae de la imagen sin fondo y el visor la usa como troquel
const Gen3D = (() => {
  const KINDS = ['pin', 'sticker'], cache = new Map();
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const v3 = () => (typeof Viewer3D !== 'undefined' ? Viewer3D : null);
  const kindFor = (catName, prodName) => {
    const V = v3(); if (!V) return null;
    const a = V.kindOf(catName); if (a) return KINDS.includes(a) ? a : null;
    const b = V.kindOf(prodName); return KINDS.includes(b) ? b : null;
  };
  const config = (p, catName) => {
    const g = p && p.gen3d;
    if (g && g.off) return null;
    if (g && KINDS.includes(g.kind)) return { kind: g.kind, shape: g.shape || 'auto', metal: g.metal || 'blanco', borde: Number(g.borde) || .04, tarW: Number(g.tarW) || 0, tarH: Number(g.tarH) || 0, tam: Number(g.tam) || 1 };
    const k = kindFor(catName, p && p.name);
    return k ? { kind: k, shape: 'auto', metal: 'blanco', borde: .04 } : null;
  };
  const rrPath = (g, w, h, r) => { g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); };
  async function cutout(src, shape) {
    const key = shape + '|' + src; if (cache.has(key)) return cache.get(key);
    const im = await loadImg(src), nw = im.naturalWidth, nh = im.naturalHeight, k = Math.min(1, 800 / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * k)), h = Math.max(1, Math.round(nh * k)), c = document.createElement('canvas');
    let out = null;
    if (shape === 'redondo') {
      const s = Math.min(w, h), m = Math.min(nw, nh); c.width = c.height = s; const g = c.getContext('2d');
      g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); g.clip(); g.drawImage(im, (nw - m) / 2, (nh - m) / 2, m, m, 0, 0, s, s); out = c.toDataURL('image/png');
    } else if (shape === 'auto') {
      c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h), a = d.data, N = w * h, edge = [];
      for (let x = 0; x < w; x++) { edge.push(x, (h - 1) * w + x); } for (let y = 1; y < h - 1; y++) { edge.push(y * w, y * w + w - 1); }
      let clear = 0; edge.forEach(i => { if (a[i * 4 + 3] < 20) clear++; });
      if (clear > edge.length * .85) out = c.toDataURL('image/png');
      else {
        let r = 0, gg = 0, b = 0; edge.forEach(i => { r += a[i * 4]; gg += a[i * 4 + 1]; b += a[i * 4 + 2]; }); r /= edge.length; gg /= edge.length; b /= edge.length;
        const dist = i => Math.max(Math.abs(a[i * 4] - r), Math.abs(a[i * 4 + 1] - gg), Math.abs(a[i * 4 + 2] - b)), TOL = 38;
        let ok = 0; edge.forEach(i => { if (dist(i) <= TOL) ok++; });
        if (ok >= edge.length * .85) {
          const gone = new Uint8Array(N), st = []; edge.forEach(i => { if (dist(i) <= TOL && !gone[i]) { gone[i] = 1; st.push(i); } });
          while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0;
            for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !gone[j] && dist(j) <= TOL) { gone[j] = 1; st.push(j); } }
          let minX = w, minY = h, maxX = -1, maxY = -1, left = 0;
          for (let i = 0; i < N; i++) { if (gone[i]) { a[i * 4 + 3] = 0; continue; }
            const x = i % w, y = (i / w) | 0;
            if ((x && gone[i - 1]) || (x < w - 1 && gone[i + 1]) || (y && gone[i - w]) || (y < h - 1 && gone[i + w])) { const q = dist(i); if (q < 90) a[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (q - TOL) / (90 - TOL)))); }
            if (a[i * 4 + 3] > 20) { left++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; } }
          if (left > N * .02 && maxX >= minX) {
            g.putImageData(d, 0, 0); const cw = maxX - minX + 1, ch = maxY - minY + 1, o = document.createElement('canvas'); o.width = cw; o.height = ch; o.getContext('2d').drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch); out = o.toDataURL('image/png');
          }
        }
      }
    }
    if (!out) {
      c.width = w; c.height = h; const g = c.getContext('2d'); rrPath(g, w, h, Math.min(w, h) * .14); g.clip(); g.drawImage(im, 0, 0, w, h); out = c.toDataURL('image/png');
    }
    cache.set(key, out); if (cache.size > 30) cache.delete(cache.keys().next().value);
    return out;
  }
  async function design(cfg, src) {
    const png = await cutout(src, cfg.shape), def = v3().KINDS[cfg.kind].make({});
    const o = cfg.kind === 'pin' ? { metal: cfg.metal, borde: cfg.borde, tam: cfg.tam > 0 ? cfg.tam : 1, ...(cfg.tarW > 0 && cfg.tarH > 0 ? { tarW: cfg.tarW, tarH: cfg.tarH } : {}) } : { modo: 'uno' };
    return { v: 1, kind: cfg.kind, mode: 'full', pat: {}, o, bg: { on: false, color: '#ffffff' }, imgs: [png],
      layers: [{ type: 'img', x: 0, y: 0, s: def.defScale || .85, r: 0, a: 1, flip: false, fill: false, img: 0 }] };
  }
  async function apply(view, cfg, src) {
    const d = await design(cfg, src);
    view.setPlain(false); view.setKind(cfg.kind); view.reset(); await view.setDesign(d);
  }
  return { KINDS, kindFor, config, cutout, design, apply };
})();

const DB = (() => {
  const P = 'pk_';
  const lget = (k, d) => { try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const lset = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } };

  // Request a la API; ante respuesta de error lanza Error con el mensaje localizado (es)
  async function api(method, url, body, o = {}) {
    let r;
    try {
      r = await fetch(url, {
        method, credentials: 'same-origin',
        headers: body === undefined ? {} : { 'Content-Type': o.raw ? 'application/octet-stream' : 'application/json' },
        body: body === undefined ? undefined : (o.raw ? body : JSON.stringify(body))
      });
    } catch { throw new Error('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'); }
    let j = null; try { j = await r.json(); } catch { }
    if (!r.ok) {
      const e = new Error((j && j.error) || (r.status === 413 ? 'El archivo es demasiado grande' : 'Error del servidor (' + r.status + ')'));
      e.status = r.status; if (j && j.error === 'ticket') e.code = 'ticket';
      throw e;
    }
    return j;
  }

  // Detecta una vez si el servidor tiene Vercel Blob; si no se puede determinar, usa el upload por servidor
  let blobOn;
  const blobEnabled = async () => { if (blobOn === undefined) { try { blobOn = !!(await api('GET', '/api/blob/status')).enabled; } catch { blobOn = false; } } return blobOn; };

  // La sesión se consulta una vez al cargar; currentUser, isAdmin y hasRecovery responden de forma síncrona con el último estado conocido
  const S = { user: null, hasRecovery: false, admin: false };
  const sync = j => { S.user = j.user || null; S.hasRecovery = !!j.hasRecovery; S.admin = !!j.admin; };
  const ready = api('GET', '/api/auth/me').then(sync).catch(() => { });
  const setUser = u => { S.user = u ? { id: u.id, name: u.name, email: u.email } : null; S.hasRecovery = !!u; };

  return {
    ready,
    local: { get: lget, set: lset },

    // Ajustes
    getSettings: () => api('GET', '/api/settings'),
    async saveSettings(s) { await api('PUT', '/api/settings', s); },

    // Categorías
    listCategories: () => api('GET', '/api/categories'),
    async saveCategory(c) {
      if (!String(c.name || '').trim()) throw new Error('Escribe un nombre');
      await (c.id ? api('PUT', '/api/categories/' + encodeURIComponent(c.id), c) : api('POST', '/api/categories', c));
    },
    async deleteCategory(id) { await api('DELETE', '/api/categories/' + encodeURIComponent(id)); },

    // Productos
    listProducts: () => api('GET', '/api/products'),
    getProduct: id => api('GET', '/api/products/' + encodeURIComponent(id)),
    async saveProduct(p) {
      if (!String(p.name || '').trim()) throw new Error('El producto necesita un nombre');
      await (p.id ? api('PUT', '/api/products/' + encodeURIComponent(p.id), p) : api('POST', '/api/products', p));
    },
    async deleteProduct(id) { await api('DELETE', '/api/products/' + encodeURIComponent(id)); },

    // Pedidos
    // El servidor recalcula precios, envío y stock; los valores del cliente se ignoran
    createOrder: o => api('POST', '/api/orders', o),
    listOrders: () => api('GET', '/api/orders'),
    myOrders: () => api('GET', '/api/orders/mine'),
    async setOrderStatus(id, status) { await api('PUT', '/api/orders/' + encodeURIComponent(id) + '/status', { status }); },
    async deleteOrder(id) { await api('DELETE', '/api/orders/' + encodeURIComponent(id)); },

    // Mensajes de contacto
    async addMessage(m) { await api('POST', '/api/messages', m); },
    listMessages: () => api('GET', '/api/messages'),
    async markMessage(id, read) { await api('PUT', '/api/messages/' + encodeURIComponent(id) + '/read', { read }); },
    async deleteMessage(id) { await api('DELETE', '/api/messages/' + encodeURIComponent(id)); },

    // Clientes (hash en servidor; sesión en cookie)
    async register({ name, email, password }) {
      if (!name || !email || String(password).length < 6) throw new Error('Completa los datos (contraseña mínimo 6 caracteres)');
      const r = await api('POST', '/api/auth/register', { name, email, password }); setUser(r); return r;
    },
    async login(email, password) { const r = await api('POST', '/api/auth/login', { email, password }); try { sync(await api('GET', '/api/auth/me')); } catch { setUser(r); } return r; },
    async recoverPassword(email, code, newPass) {
      if (String(newPass).length < 6) throw new Error('La contraseña nueva debe tener mínimo 6 caracteres');
      const r = await api('POST', '/api/auth/recover', { email, code, password: newPass }); setUser(r); return r;
    },
    async resetPasswordVerified(email, newPass, ticket) {
      if (String(newPass).length < 6) throw new Error('La contraseña nueva debe tener mínimo 6 caracteres');
      const r = await api('POST', '/api/auth/reset', { email, password: newPass, ticket }); setUser(r); return r;
    },
    async setPasswordVerified(userId, newPass, ticket) {
      if (String(newPass).length < 6) throw new Error('La contraseña nueva debe tener mínimo 6 caracteres');
      await api('POST', '/api/auth/set-password', { password: newPass, ticket });
    },
    async newRecoveryCodeVerified(userId, ticket) { const r = await api('POST', '/api/auth/recovery-code-verified', { ticket }); S.hasRecovery = true; return r.code; },
    async verifyPassword(userId, pass) { try { return !!(await api('POST', '/api/auth/verify-password', { password: pass })).ok; } catch { return false; } },
    async changePassword(userId, current, next) {
      if (String(next).length < 6) throw new Error('La contraseña nueva debe tener mínimo 6 caracteres');
      await api('POST', '/api/auth/change-password', { current, next });
    },
    async newRecoveryCode(userId, password) { const r = await api('POST', '/api/auth/recovery-code', { password }); S.hasRecovery = true; return r.code; },
    hasRecovery() { return S.hasRecovery; },
    logout() { S.user = null; S.hasRecovery = false; api('POST', '/api/auth/logout', {}).catch(() => { }); },
    currentUser() { return S.user; },

    // Admin (la autorización real ocurre en el servidor)
    async adminLogin(user, pass) { await api('POST', '/api/admin/login', { user, password: pass }); S.admin = true; return true; },
    adminLogout() { S.admin = false; return api('POST', '/api/admin/logout', {}).catch(() => { }); },
    isAdmin() { return S.admin; },

    // Moldes 3D
    listMolds: () => api('GET', '/api/molds'),
    async saveMold(m) {
      const isGlb = m.type === 'glb';
      if (!String(m.name || '').trim()) throw new Error('Ponle un nombre al molde');
      if (!m.photo || (!isGlb && !m.mask)) throw new Error('Falta la foto del producto');
      if (isGlb && !(m.glb && m.glb.id)) throw new Error('Falta el archivo del modelo 3D');
      await (m.id ? api('PUT', '/api/molds/' + encodeURIComponent(m.id), m) : api('POST', '/api/molds', m));
    },
    // Orden de los modelos en Personalizados ('pin', 'termo'… y 'm_<id>' para los subidos)
    getModelOrder: () => api('GET', '/api/moldorder'),
    async saveModelOrder(ids) { await api('PUT', '/api/moldorder', { ids }); },
    getBaseMods: () => api('GET', '/api/basemods'),
    async saveBaseMod(kind, patch) { await api('PUT', '/api/basemods/' + encodeURIComponent(kind), patch); },
    async deleteMold(id) { await api('DELETE', '/api/molds/' + encodeURIComponent(id)); },
    async putModelFile(id, buf) {
      const data = buf instanceof ArrayBuffer || ArrayBuffer.isView(buf) ? buf : new Uint8Array(buf);
      // Con Vercel Blob el archivo se sube directo (sin el límite de 4.5 MB) y al servidor solo se le envía la URL
      if (window.PKBlob && await blobEnabled()) {
        let up; try { up = await window.PKBlob.upload('models/' + id + '.glb', new Blob([data], { type: 'model/gltf-binary' })); }
        catch (e) { throw new Error('No se pudo subir el modelo 3D: ' + ((e && e.message) || 'revisa tu conexión')); }
        await api('POST', '/api/models/' + encodeURIComponent(id) + '/blob', { url: up.url });
        return;
      }
      await api('PUT', '/api/models/' + encodeURIComponent(id), data, { raw: true }); // sin Blob (modo local): upload por el servidor
    },
    async getModelFile(id) {
      let r; try { r = await fetch('/api/models/' + encodeURIComponent(id), { credentials: 'same-origin' }); } catch { return undefined; }
      return r.ok ? r.arrayBuffer() : undefined;
    },
    async deleteModelFile(id) { await api('DELETE', '/api/models/' + encodeURIComponent(id)); },
    async hasModelFile(id) { try { return (await fetch('/api/models/' + encodeURIComponent(id), { method: 'HEAD' })).ok; } catch { return false; } },

    // Respaldo
    // Backup completo (imágenes y modelos 3D). Incluye datos de clientes: tratar como información sensible
    exportAll: () => api('GET', '/api/admin/export'),
    // Restore: reemplaza todos los datos del servidor
    async importAll(obj) { await api('POST', '/api/admin/import', obj); },

    // Migración desde la versión anterior (datos en localStorage)
    legacy: {
      has() {
        if (lget('migrated', false)) return false;
        return ['products', 'categories', 'orders', 'molds'].some(k => (lget(k, []) || []).length > 0);
      },
      async collect() {
        const out = {};
        ['settings', 'categories', 'products', 'orders', 'messages', 'users', 'molds', 'basemods', 'moldorder'].forEach(k => { const v = lget(k, undefined); if (v !== undefined) out[k] = v; });
        const models = {};
        try {
          const db = await new Promise((res, rej) => { const rq = indexedDB.open(P + 'models', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('models'); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
          const keys = await new Promise((res, rej) => { const rq = db.transaction('models', 'readonly').objectStore('models').getAllKeys(); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
          for (const k of keys) models[k] = await new Promise((res, rej) => { const rq = db.transaction('models', 'readonly').objectStore('models').get(k); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
        } catch { }
        return { data: out, models };
      },
      async run() {
        const { data, models } = await this.collect();
        await api('POST', '/api/admin/import', data);
        let n = 0;
        for (const [id, buf] of Object.entries(models)) { if (buf && (buf.byteLength || buf.length)) { await DB.putModelFile(id, buf); n++; } }
        lset('migrated', true);
        return { models: n };
      }
    }
  };
})();

document.addEventListener('change', e => {
  const i = e.target.closest && e.target.closest('.upload input[type=file]'); if (!i) return;
  const n = i.closest('.upload').querySelector('.up-name');
  if (n) n.textContent = i.files.length ? [...i.files].map(f => f.name).join(', ') : '';
});
['dragover', 'dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => {
  const u = e.target.closest && e.target.closest('.upload'); if (!u) return;
  e.preventDefault(); u.classList.toggle('drag', ev === 'dragover');
  if (ev === 'drop' && e.dataTransfer.files.length) { const i = u.querySelector('input'); i.files = e.dataTransfer.files; i.dispatchEvent(new Event('change', { bubbles: true })); }
}));