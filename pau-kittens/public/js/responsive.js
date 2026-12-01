// Adaptación a móvil.
// Tablas: copia cada <th> a data-label de sus celdas para renderizar las filas como cards.
// Admin: scroll automático de las pestañas para mantener visible la activa.
(function () {
  function labelTables(root) {
    (root || document).querySelectorAll('table').forEach(function (t) {
      var heads = t.querySelectorAll('thead th');
      if (!heads.length) {
        if (t.closest('.tablewrap')) t.classList.add('stackable');
        return;
      }
      t.classList.add('stackable');
      var names = Array.prototype.map.call(heads, function (th) { return th.textContent.trim(); });
      t.querySelectorAll('tbody tr').forEach(function (tr) {
        var i = 0;
        Array.prototype.forEach.call(tr.children, function (td) {
          if (td.tagName !== 'TD') return;
          if (!td.hasAttribute('data-label') && names[i]) td.setAttribute('data-label', names[i]);
          if (td.colSpan > 1) td.classList.add('wide');
          i += td.colSpan || 1;
        });
      });
    });
  }
  function revealActiveTab() {
    var nav = document.querySelector('.adm-nav');
    var on = nav && nav.querySelector('.nav-i.on');
    if (!on || nav.scrollWidth <= nav.clientWidth) return;
    var left = on.offsetLeft, right = left + on.offsetWidth;
    if (left < nav.scrollLeft + 8) nav.scrollLeft = left - 12;
    else if (right > nav.scrollLeft + nav.clientWidth - 8) nav.scrollLeft = right - nav.clientWidth + 12;
  }
  var pending = false;
  function run() {
    pending = false;
    labelTables(document);
    revealActiveTab();
  }
  function schedule() { if (!pending) { pending = true; requestAnimationFrame(run); } }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', schedule);
  window.addEventListener('resize', schedule);
})();
