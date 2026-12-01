// Iconos animados de la franja de beneficios (estilos al final de fx.css)
(function () {
  var SH = 'M24 5 38.5 10.4V23C38.5 31.6 32.4 38.6 24 42.6 15.6 38.6 9.5 31.6 9.5 23V10.4Z';
  var BD = 'M24.0 6.2 L25.2 6.4 L26.2 7.1 L27.2 8.0 L28.0 9.0 L28.8 9.8 L29.7 10.3 L30.6 10.5 L31.8 10.5 L33.1 10.4 L34.4 10.5 L35.6 10.8 L36.6 11.4 L37.2 12.4 L37.5 13.6 L37.6 14.9 L37.5 16.2 L37.5 17.4 L37.7 18.3 L38.2 19.2 L39.0 20.0 L40.0 20.8 L40.9 21.8 L41.6 22.8 L41.8 24.0 L41.6 25.2 L40.9 26.2 L40.0 27.2 L39.0 28.0 L38.2 28.8 L37.7 29.7 L37.5 30.6 L37.5 31.8 L37.6 33.1 L37.5 34.4 L37.2 35.6 L36.6 36.6 L35.6 37.2 L34.4 37.5 L33.1 37.6 L31.8 37.5 L30.6 37.5 L29.7 37.7 L28.8 38.2 L28.0 39.0 L27.2 40.0 L26.2 40.9 L25.2 41.6 L24.0 41.8 L22.8 41.6 L21.8 40.9 L20.8 40.0 L20.0 39.0 L19.2 38.2 L18.3 37.7 L17.4 37.5 L16.2 37.5 L14.9 37.6 L13.6 37.5 L12.4 37.2 L11.4 36.6 L10.8 35.6 L10.5 34.4 L10.4 33.1 L10.5 31.8 L10.5 30.6 L10.3 29.7 L9.8 28.8 L9.0 28.0 L8.0 27.2 L7.1 26.2 L6.4 25.2 L6.2 24.0 L6.4 22.8 L7.1 21.8 L8.0 20.8 L9.0 20.0 L9.8 19.2 L10.3 18.3 L10.5 17.4 L10.5 16.2 L10.4 14.9 L10.5 13.6 L10.8 12.4 L11.4 11.4 L12.4 10.8 L13.6 10.5 L14.9 10.4 L16.2 10.5 L17.4 10.5 L18.3 10.3 L19.2 9.8 L20.0 9.0 L20.8 8.0 L21.8 7.1 L22.8 6.4Z';
  var HT = 'M24 40.5C12.4 32.4 6.5 25.4 6.5 18 6.5 12.6 10.6 8.8 15.4 8.8c3.5 0 6.7 2 8.6 5.2 1.9-3.2 5.1-5.2 8.6-5.2 4.8 0 8.9 3.8 8.9 9.2 0 7.4-5.9 14.4-17.5 22.5Z';
  function mini(i, tx, ty, s) { return '<path class="mh" style="--tx:' + tx + 'px;--ty:' + ty + 'px;--dl:' + (i * 0.06) + 's" d="M0 3.4C-6 -.8 -3.8 -5.4 0 -2.1 3.8 -5.4 6 -.8 0 3.4Z" transform="translate(24 16) scale(' + s + ')"/>'; }
  function svg(cls, inner) { return '<svg class="bi-svg ' + cls + '" viewBox="0 0 48 48" aria-hidden="true">' + inner + '</svg>'; }

  window.PKBI = {
    truck: svg('bi-truck',
      '<g class="speed ln"><path d="M.5 15.5h3.5M0 21h4M1.5 26.5h2.5"/></g>' +
      '<g class="tr-all">' +
        '<g class="tr-body">' +
          '<rect class="ln tint" x="4.5" y="10" width="25" height="22" rx="3"/>' +
          '<path class="ln tint" d="M29.5 17h7.6c.9 0 1.7.4 2.2 1.1l3.7 4.8c.5.6.7 1.3.7 2.1V32H29.5z"/>' +
          '<path class="ln thin" d="M33.2 21h4.4l3.1 3.9h-7.5z"/>' +
        '</g>' +
        '<g class="wh"><circle class="ln wheel" cx="14.5" cy="34" r="4.3"/><path class="acc" d="M14.5 31.7v4.6"/></g>' +
        '<g class="wh"><circle class="ln wheel" cx="36.5" cy="34" r="4.3"/><path class="acc" d="M36.5 31.7v4.6"/></g>' +
      '</g>'),

    shield: svg('bi-shield',
      '<path class="ln ring" d="' + SH + '"/>' +
      '<g class="sh-all"><path class="ln tint" d="' + SH + '"/><path class="chk" pathLength="1" d="M17 24.2l5 5 9.2-10"/></g>'),

    seal: svg('bi-badge',
      '<g class="seal-all"><path class="ln tint" d="' + BD + '"/><path class="chk" pathLength="1" d="M16.6 24.4l5.2 5.2 9.6-10.4"/></g>'),

    heart: svg('bi-heart',
      mini(1, -15, -9, 1) + mini(2, 15, -9, 1) + mini(3, 0, -14, .85) +
      '<g class="hmain"><path class="ln-p tint-p" d="' + HT + '"/><path class="hi" d="M13.2 17.4c0-2.4 1.9-4.2 4.2-4.2"/></g>')
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.benefit'); if (!b) return;
    b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    clearTimeout(b._t); b._t = setTimeout(function () { b.classList.remove('go'); }, 1500);
  });
})();
