// Tema claro/oscuro (localStorage). Se carga en <head> para aplicarlo antes del primer paint (evita FOUC)
(function () {
  var KEY = 'pk-theme';
  var root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  // Por defecto claro. Para seguir el tema del sistema: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  root.setAttribute('data-theme', saved() === 'dark' ? 'dark' : 'light');

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (!b) return;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch (e) {}
    sync();
  });

  function sync() { var d = root.getAttribute('data-theme') === 'dark'; document.querySelectorAll('[data-theme-toggle]').forEach(function (b) { b.setAttribute('aria-checked', d ? 'true' : 'false'); }); }
  document.addEventListener('DOMContentLoaded', function () { sync(); new MutationObserver(sync).observe(document.body, { childList: true, subtree: true }); });
})();
