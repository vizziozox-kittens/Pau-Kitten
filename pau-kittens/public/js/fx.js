// Efectos de botones: ripple, pulso y animación de vuelo al carrito
(function () {
  if (window.__fx) return; window.__fx = 1;
  var RIPPLE = '.btn:not(:disabled), .go, .au-go, .pz-add, .chip, .st-chip';
  var RING = '.cart-mini, button.icon, a.icon, .theme-toggle, .hero-dot, .heart, .pd-heart, .pd-th, .pd-th3, .sw, .cat, .nav-i, .close, .x, .au-eye';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function ripple(el, e) {
    var r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    var s = document.createElement('span'); s.className = 'fx-rp';
    var x = (e.clientX || r.left + r.width / 2) - r.left, y = (e.clientY || r.top + r.height / 2) - r.top;
    s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (x - d / 2) + 'px;top:' + (y - d / 2) + 'px';
    el.appendChild(s); setTimeout(function () { s.remove(); }, 650);
  }
  function once(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, ms); }

  document.addEventListener('pointerdown', function (e) {
    if (reduce.matches || (e.button && e.button !== 0)) return;
    var t = e.target.closest && e.target.closest(RIPPLE);
    if (t) { ripple(t, e); return; }
    var g = e.target.closest && e.target.closest(RING);
    if (g) once(g, 'fx-ring', 650);
  }, true);

  document.addEventListener('click', function (e) {
    if (reduce.matches) return;
    var b = e.target.closest && e.target.closest('.btn, .pz-add, .chip, .st-chip, .heart, .pd-heart');
    if (b) once(b, 'fx-pop', 480);
    var a = e.target.closest && e.target.closest('[data-pd="add"], .cart-mini');
    if (a) {
      var cart = document.querySelector('a.icon[href="#/carrito"]');
      if (!cart || !a.closest('.shell')) return;
      var s = a.getBoundingClientRect(), c = cart.getBoundingClientRect();
      var f = document.createElement('span'); f.className = 'fx-fly';
      f.style.left = (s.left + s.width / 2 - 9) + 'px'; f.style.top = (s.top + s.height / 2 - 9) + 'px';
      document.body.appendChild(f);
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        f.style.transform = 'translate(' + (c.left + c.width / 2 - s.left - s.width / 2) + 'px,' + (c.top + c.height / 2 - s.top - s.height / 2) + 'px) scale(.4)'; f.style.opacity = '.2';
      }); });
      setTimeout(function () { f.remove(); once(cart, 'fx-pop', 480); }, 720);
    }
  }, true);
})();
