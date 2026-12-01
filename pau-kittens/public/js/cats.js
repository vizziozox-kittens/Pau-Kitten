// Gatitos de los títulos; cada uno reacciona distinto al tocarlo
(function () {
  var OL = '#9a6a82', INK = '#7a4a62';
  var EX = [22.5, 41.5], EY = 33;
  function mir(d) { return d.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, function (m, x, y) { return (64 - x) + ' ' + y; }); }
  var EAR_O = 'M10.5 28 C7.6 19 8.4 9 12 4 C13.2 2.3 15.2 2.4 17 3.5 C22.4 6.6 27.6 10.4 31 15Z';
  var EAR_I = 'M13.6 23 C12.4 17 13 11 14.6 8 C18.2 9.9 22.2 12.8 25.2 16.4 C20.6 17.4 16.6 19.4 13.6 23Z';
  var EAR_T = 'M15 20.6 L18 18.8 L17.4 21.6 L20.4 20.2';
  function ear(side, fill, inner) {
    var L = side === 'L', o = L ? EAR_O : mir(EAR_O), i = L ? EAR_I : mir(EAR_I), t = L ? EAR_T : mir(EAR_T);
    return '<g class="c-ear' + side + '"><path d="' + o + '" fill="' + fill + '" stroke="' + OL + '" stroke-width="1.6" stroke-linejoin="round"/><path d="' + i + '" fill="' + (inner || '#f8c4d6') + '"/><path d="' + t + '" fill="none" stroke="#fff" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/></g>';
  }
  function body() { return ''; }
  var HEADP = 'M32 11 C45 11 55.5 19.5 55.5 31 C55.5 43 45 50.5 32 50.5 C19 50.5 8.5 43 8.5 31 C8.5 19.5 19 11 32 11Z';
  function head(fill) { return '<path d="' + HEADP + '" fill="' + fill + '"/><path d="M11 39 C16 47.5 48 47.5 53 39 C52 46 44 50.5 32 50.5 C20 50.5 12 46 11 39Z" fill="#000" opacity=".06"/><ellipse cx="22.5" cy="18" rx="5.6" ry="2.2" fill="#fff" opacity=".32" transform="rotate(-24 22.5 18)"/>'; }
  var outline = '<path d="' + HEADP + '" fill="none" stroke="' + OL + '" stroke-width="1.6" stroke-linejoin="round"/>';
  function eyeBlk() { return EX.map(function (x, i) { return '<g class="c-e' + 'LR'[i] + '"><circle cx="' + x + '" cy="' + EY + '" r="5.2" fill="#1f1722"/><ellipse cx="' + x + '" cy="' + (EY + 2.4) + '" rx="3.5" ry="2.2" fill="#6a4f86" opacity=".55"/><circle cx="' + (x - 1.6) + '" cy="' + (EY - 2) + '" r="2.1" fill="#fff"/><circle cx="' + (x + 2) + '" cy="' + (EY + 2.4) + '" r="1" fill="#fff"/></g>'; }).join(''); }
  function eyeBlu() { return EX.map(function (x, i) { return '<g class="c-e' + 'LR'[i] + '"><circle cx="' + x + '" cy="' + EY + '" r="5.5" fill="#4a72cc" stroke="#33478f" stroke-width=".8"/><ellipse cx="' + x + '" cy="' + (EY + 2.2) + '" rx="4.2" ry="3" fill="#a2cbff"/><circle cx="' + x + '" cy="' + (EY + .3) + '" r="2.5" fill="#1b2150"/><circle cx="' + (x - 1.8) + '" cy="' + (EY - 2.1) + '" r="2.1" fill="#fff"/><circle cx="' + (x + 2.1) + '" cy="' + (EY + 2.5) + '" r="1" fill="#fff"/></g>'; }).join(''); }
  function eyeGld() { return EX.map(function (x, i) { return '<g class="c-e' + 'LR'[i] + '"><circle cx="' + x + '" cy="' + EY + '" r="5.5" fill="#f0b43f" stroke="#8a5a1c" stroke-width=".8"/><ellipse cx="' + x + '" cy="' + (EY + 2.2) + '" rx="4.1" ry="2.9" fill="#ffe08a"/><ellipse class="c-pupil" cx="' + x + '" cy="' + EY + '" rx="1.8" ry="4.3" fill="#21161f"/><circle cx="' + (x - 1.8) + '" cy="' + (EY - 2.1) + '" r="2" fill="#fff"/><circle cx="' + (x + 2.1) + '" cy="' + (EY + 2.5) + '" r=".95" fill="#fff"/></g>'; }).join(''); }
  var nose = '<path d="M30.6 36.6 C31.5 35.9 32.5 35.9 33.4 36.6 C33.1 37.6 32.6 38.1 32 38.2 C31.4 38.1 30.9 37.6 30.6 36.6Z" fill="#f58fae"/>';
  var mouth = '<path class="c-mouth" d="M29.8 39.4 C30.7 41.2 31.8 41.2 32 39.8 C32.2 41.2 33.3 41.2 34.2 39.4" fill="none" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>';
  var openM = '<path d="M28.8 38.8 C29 44.6 35 44.6 35.2 38.8 C33.6 39.9 30.4 39.9 28.8 38.8Z" fill="#f2698f" stroke="' + INK + '" stroke-width=".9" stroke-linejoin="round"/><path d="M30.2 43 C31 41.6 33 41.6 33.8 43 C33.2 44.1 30.8 44.1 30.2 43Z" fill="#ffadc4"/><path d="M29.4 39 L30.7 39.4 L29.9 40.7Z M34.6 39 L33.3 39.4 L34.1 40.7Z" fill="#fff"/>';
  function blush(x) { return '<ellipse cx="' + x + '" cy="38.4" rx="4.2" ry="2.6" fill="#ffb3c9" opacity=".7"/>'; }
  var cheeks = blush(14.5) + blush(49.5);
  var whisk = '<g class="c-wh" fill="none" stroke="#e8a3bd" stroke-width=".8" stroke-linecap="round"><path d="M10 35 Q6.5 33.4 3.6 33.8M9.5 38.4 Q6 38.4 3.4 39.4M10.5 41.6 Q7 42.8 4 44.8M54 35 Q57.5 33.4 60.4 33.8M54.5 38.4 Q58 38.4 60.6 39.4M53.5 41.6 Q57 42.8 60 44.8"/></g>';
  var happy = '<g class="c-hap"><path d="M17.3 34.5q5.2-8 10.4 0M36.3 34.5q5.2-8 10.4 0" fill="none" stroke="' + INK + '" stroke-width="2.1" stroke-linecap="round"/></g>';
  var closed = '<g class="c-cl"><path d="M17.3 32.5q5.2 4.6 10.4 0M36.3 32.5q5.2 4.6 10.4 0" fill="none" stroke="' + INK + '" stroke-width="2.1" stroke-linecap="round"/></g>';
  function spark(x, y, s, c) { return '<path d="M0-6 1.7-1.7 6 0 1.7 1.7 0 6-1.7 1.7-6 0-1.7-1.7Z" transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="' + (c || '#f6c453') + '"/>'; }
  function heart(x, y, s, c) { return '<path d="M0 4C-7 -1 -4.5 -6.5 0 -2.5 4.5 -6.5 7 -1 0 4Z" transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="' + (c || '#ff5a96') + '"/>'; }
  function wrap(inner, fx) { return '<svg viewBox="3 -2.6 58 58" overflow="visible" aria-hidden="true"><g class="c-all">' + inner + '</g><g class="c-fx">' + (fx || '') + '</g></svg>'; }
  var muzzle = function (c) { return '<ellipse cx="32" cy="41" rx="9.5" ry="6" fill="' + (c || '#fff') + '"/>'; };
  var face = nose + mouth + cheeks + whisk;
  var faceO = nose + openM + cheeks + whisk;

  var CATS = [
    // 0 nube: blanca, orejas y marquitas grises, ojos azules
    wrap(body('#fffafa') + ear('L', '#cfcbd0') + ear('R', '#cfcbd0') + head('#fffafa') + '<path d="M24 12.4C29 10.8 35 10.8 40 12.4 39 17.6 36 20.6 32 20.6 28 20.6 25 17.6 24 12.4Z" fill="#d4cfd1" opacity=".95"/>' + outline + '<path d="M28.4 22.4V26M32 21.4V25.6M35.6 22.4V26" stroke="#a8a2a7" stroke-width="1.3" stroke-linecap="round" fill="none"/>' + eyeBlu() + closed + '<ellipse cx="32" cy="40" rx="9" ry="5.2" fill="#d4cfd1" opacity=".75"/>' + nose + mouth + '<path class="c-lick" d="M33.2 40.6h3.8v2.8a1.9 1.9 0 0 1-3.8 0z" fill="#ff7aa3"/>' + cheeks + whisk + '<g class="c-paw"><g transform="translate(0 -3.2)"><path d="M34 52C33.4 46 35.4 41.6 39.6 41.6 43.8 41.6 46 45 45.8 52Z" fill="#fffdfd" stroke="' + OL + '" stroke-width="1.4" stroke-linejoin="round"/><path d="M37.4 43.2V46.4M41.8 43.2V46.4" stroke="' + OL + '" stroke-width=".9" stroke-linecap="round" fill="none"/></g></g>', spark(60, 12, 1) + spark(4, 14, .8) + spark(61, 30, .6)),
    // 1 manchas: calicó (malva, durazno y blanco)
    wrap(body('#fffafa', null) + ear('L', '#816e82') + ear('R', '#816e82') + head('#fffafa') +
      '<path d="M9 28C10.4 18.6 18 12.4 27 11.6 25.6 18 22.6 24 16 28.4 12.4 30.8 8.8 31.4 9 28Z" fill="#816e82"/><path d="M27 11.4C31 10.6 36 11.4 38.6 13.4 37.8 20 35 24 31.6 24 28 22 27 17 27 11.4Z" fill="#f9c3a1"/><path d="M38.6 12.4C47 13 54 19 55 28 55.3 32 51 32 47 29.4 41.5 26 38.8 20 38.6 12.4Z" fill="#816e82"/>' + outline + eyeBlk() + happy + face, heart(60, 10, .9) + heart(61, 24, .7) + heart(4, 12, .7)),
    // 2 bostezo: gris lila con mancha blanca, ojos azules
    wrap(body('#c3b8be', '#fffafa') + ear('L', '#c3b8be') + ear('R', '#c3b8be') + head('#c3b8be') +
      '<ellipse cx="32" cy="43" rx="11" ry="7.4" fill="#fffafa"/><path d="M32 12.6V17.6M26.6 14.2l1.2 3.6M37.4 14.2l-1.2 3.6" stroke="#a8999f" stroke-width="1.5" stroke-linecap="round"/>' + outline + eyeBlu() + closed + nose + '<g class="c-mouth">' + mouth.replace('class="c-mouth" ', '') + '</g><g class="c-yawn"><path d="M27.4 38.4C28 48.6 36 48.6 36.6 38.4 34 40 30 40 27.4 38.4Z" fill="#c43d63"/><path d="M29.6 44.8C30.8 42.8 33.2 42.8 34.4 44.8 33.6 46.4 30.4 46.4 29.6 44.8Z" fill="#ff8fae"/></g>' + cheeks + whisk,
      '<text x="55" y="12" font-size="13" font-weight="800" fill="#8fa8f0" font-family="Fredoka,Nunito,sans-serif">z</text><text x="60" y="4" font-size="9" font-weight="800" fill="#b5c6f6" font-family="Fredoka,Nunito,sans-serif">z</text>'),
    // 3 durazno: blanca con parche durazno en la frente, guiña y saca la lengua
    wrap(body('#fffdfd') + ear('L', '#fffdfd') + ear('R', '#fffdfd') + head('#fffdfd') + '<path d="M9 28C10.4 18.6 18 12.4 27 11.6 25.6 18 22.6 24 16 28.4 12.4 30.8 8.8 31.4 9 28Z" fill="#fcd8c0"/>' + outline + eyeBlk() +
      '<g class="c-wink"><path d="M36.3 34.5q5.2-8 10.4 0" fill="none" stroke="' + INK + '" stroke-width="2.1" stroke-linecap="round"/></g>' + nose + mouth + '<path class="c-tongue" d="M30 40.4h4v3a2 2 0 0 1-4 0z" fill="#ff7aa3"/>' + cheeks + whisk, spark(60, 28, .9) + spark(60, 12, .6)),
    // 4 sombra: blanca con oreja y parche grises
    wrap(body('#fffdfd') + ear('L', '#fffdfd') + ear('R', '#cfcbd0') + head('#fffdfd') + '<path d="M38.6 12.4C47 13 54 19 55 28 55.3 32 51 32 47 29.4 41.5 26 38.8 20 38.6 12.4Z" fill="#cfcbd0"/>' + outline + eyeBlk() + face,
      '<rect x="30.4" y="-3" width="3.2" height="7" rx="1.6" fill="#ff5a96"/><circle cx="32" cy="8" r="1.8" fill="#ff5a96"/>'),
    // 5 lazo: blanca con parche lila y moño
    wrap(body('#fffafa') + ear('L', '#c3b8be') + ear('R', '#fffafa') + head('#fffafa') + '<path d="M9 29C10.8 19.6 18 12.6 28 11.6 27 18.6 23.6 25 17 27.5 12.6 29.4 9.6 30.4 9 29Z" fill="#c3b8be"/>' + outline + eyeBlu() + '<g class="c-heyes">' + heart(EX[0], EY, 1) + heart(EX[1], EY, 1) + '</g>' + face +
      '<g class="c-bow"><path d="M48 14 39.5 9.5v9z M48 14 56.5 9.5v9z" fill="#ff86b4" stroke="#e0578f" stroke-width=".8" stroke-linejoin="round"/><circle cx="48" cy="14" r="2.6" fill="#ff5a96"/></g>', heart(60, 8, .9) + heart(4, 10, .7) + heart(61, 22, .6)),
    // 6 pelusa: crema rosado, ojitos felices
    wrap(body('#fff1f4') + ear('L', '#fffdfd') + ear('R', '#fffdfd') + head('#fffdfd') + outline +
      '<g class="c-eL"><path d="M17.3 34q5.2-7.4 10.4 0" fill="none" stroke="' + INK + '" stroke-width="2.1" stroke-linecap="round"/></g><g class="c-eR"><path d="M36.3 34q5.2-7.4 10.4 0" fill="none" stroke="' + INK + '" stroke-width="2.1" stroke-linecap="round"/></g>' +
      '<g class="c-big"><circle cx="22.5" cy="33" r="5.4" fill="#2b2030"/><circle cx="41.5" cy="33" r="5.4" fill="#2b2030"/><circle cx="20.9" cy="30.8" r="2.2" fill="#fff"/><circle cx="39.9" cy="30.8" r="2.2" fill="#fff"/><circle cx="24.6" cy="35.5" r="1" fill="#fff"/><circle cx="43.6" cy="35.5" r="1" fill="#fff"/></g>' + faceO,
      spark(60, 10, 1, '#f3a6c4') + spark(4, 12, .7, '#f3a6c4'))
  ];
  var KEYS = { 'Categorías': 0, 'Productos destacados': 1, 'Productos': 2, 'También te puede gustar': 2, 'Diseña algo único': 4, '¿Cómo funciona?': 3, 'Contacto': 1, 'Nosotros': 0, 'Mis pedidos': 5 };
  function kFor(t) {
    t = (t || '').replace(/\s+/g, ' ').trim();
    if (KEYS[t] != null) return KEYS[t];
    var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    return h % CATS.length;
  }
  function btn(title, cls) {
    var k = typeof title === 'number' ? title : kFor(title);
    return '<button type="button" class="sec-ic cat-k ' + (cls || '') + '" data-k="' + k + '" style="--d:' + ((k * 1.3) % 4).toFixed(1) + 's" aria-label="Gatito: tócalo para jugar">' + CATS[k] + '</button>';
  }
  window.PKCats = { btn: btn, count: CATS.length };

  function decorate() {
    var v = document.getElementById('view'); if (!v) return;
    var h = v.querySelector(':scope > h1:not([data-cat])');
    if (h) { h.setAttribute('data-cat', '1'); h.insertAdjacentHTML('afterbegin', btn(h.textContent, 'h1c')); }
  }
  function boot() {
    var v = document.getElementById('view'); if (!v) return;
    decorate(); new MutationObserver(decorate).observe(v, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  var reduce = matchMedia('(prefers-reduced-motion: reduce)'), taps = new WeakMap();
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.cat-k'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (reduce.matches) return;
    var now = Date.now(), t = (taps.get(b) || []).filter(function (x) { return now - x < 2200; }); t.push(now); taps.set(b, t);
    b.classList.remove('go', 'spin'); void b.offsetWidth;
    if (t.length >= 5) { b.classList.add('spin'); taps.set(b, []); setTimeout(function () { b.classList.remove('spin'); }, 1300); }
    else { b.classList.add('go'); clearTimeout(b._t); b._t = setTimeout(function () { b.classList.remove('go'); }, b.getAttribute('data-k') === '0' ? 2600 : 1800); }
  }, true);
})();
