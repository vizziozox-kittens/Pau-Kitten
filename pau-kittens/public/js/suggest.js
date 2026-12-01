// Autocompletado del buscador (↑ ↓ Enter Esc)
(function () {
  var form = document.getElementById('searchForm'), input = document.getElementById('q');
  if (!form || !input) return;
  var MAX = 6, cache = null, cacheAt = 0, cur = -1, items = [], timer = 0;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var money = function (n) { return '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

  var box = document.createElement('div'); box.className = 'q-sug'; box.id = 'qSug'; box.setAttribute('role', 'listbox'); box.hidden = true;
  var clear = document.createElement('button'); clear.type = 'button'; clear.className = 'q-clear'; clear.setAttribute('aria-label', 'Borrar búsqueda'); clear.hidden = true;
  clear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  input.insertAdjacentElement('afterend', clear); form.appendChild(box);
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', 'qSug'); input.setAttribute('aria-autocomplete', 'list');

  function products() {
    var now = Date.now();
    if (cache && now - cacheAt < 4000) return Promise.resolve(cache);
    return DB.listProducts().then(function (l) { cache = l.filter(function (p) { return p.active; }); cacheAt = Date.now(); return cache; });
  }
  function score(p, terms) {
    var name = norm(p.name), rest = norm((p.desc || '') + ' ' + (p.category || '')), s = 0;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i], inName = name.indexOf(t);
      if (inName === 0) s += 100;
      else if (inName > 0 && name.charAt(inName - 1) === ' ') s += 70;
      else if (inName > 0) s += 40;
      else if (rest.indexOf(t) >= 0) s += 15;
      else return 0;
    }
    return s + (p.featured ? 3 : 0);
  }
  function mark(name, terms) {
    var n = norm(name), hit = new Array(name.length + 1).fill(false);
    if (n.length !== name.length) return esc(name);
    terms.forEach(function (t) { var i = n.indexOf(t); while (i >= 0 && t) { for (var k = i; k < i + t.length; k++) hit[k] = true; i = n.indexOf(t, i + t.length); } });
    var out = '', open = false;
    for (var k = 0; k < name.length; k++) { if (hit[k] && !open) { out += '<b>'; open = true; } if (!hit[k] && open) { out += '</b>'; open = false; } out += esc(name.charAt(k)); }
    return out + (open ? '</b>' : '');
  }
  function thumb(p) { return p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : '<img class="cat-ph" src="img/gato-vacio.png" alt="" aria-hidden="true" draggable="false">'; }

  function close() { box.hidden = true; input.setAttribute('aria-expanded', 'false'); cur = -1; input.removeAttribute('aria-activedescendant'); }
  function setCur(i) {
    var els = box.querySelectorAll('.q-it'); if (!els.length) return;
    cur = (i + els.length) % els.length;
    els.forEach(function (e, k) { e.classList.toggle('on', k === cur); e.setAttribute('aria-selected', k === cur); });
    els[cur].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', els[cur].id);
  }
  function render() {
    var q = input.value.trim(); clear.hidden = !q;
    if (!q) { close(); return; }
    var terms = norm(q).split(/\s+/).filter(Boolean);
    products().then(function (all) {
      if (input.value.trim() !== q) return;
      items = all.map(function (p) { return { p: p, s: score(p, terms) }; }).filter(function (x) { return x.s > 0; })
        .sort(function (a, b) { return b.s - a.s; }).slice(0, MAX).map(function (x) { return x.p; });
      var html = '<button type="button" class="q-all" data-all>Ver todos los resultados</button>';
      if (items.length) html += items.map(function (p, i) {
        return '<a class="q-it" role="option" id="qs' + i + '" aria-selected="false" href="#/producto?id=' + esc(p.id) + '"><span class="q-th">' + thumb(p) + '</span><span class="q-nm">' + mark(p.name, terms) + '</span><span class="q-pr">' + money(p.price) + '</span></a>';
      }).join('');
      else html += '<div class="q-none">No encontramos «' + esc(q) + '». Prueba con otra palabra.</div>';
      box.innerHTML = html; box.hidden = false; cur = -1; input.setAttribute('aria-expanded', 'true');
    });
  }
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(render, 70); });
  input.addEventListener('focus', function () { if (input.value.trim()) render(); });
  input.addEventListener('keydown', function (e) {
    if (box.hidden) { if (e.key === 'ArrowDown' && input.value.trim()) render(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setCur(cur + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCur(cur < 0 ? -1 : cur - 1); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); var a = box.querySelectorAll('.q-it')[cur]; close(); location.hash = a.getAttribute('href'); }
  });
  box.addEventListener('mousedown', function (e) { e.preventDefault(); }); // mantiene el foco en el input
  box.addEventListener('click', function (e) {
    if (e.target.closest('[data-all]')) { close(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); }
    else if (e.target.closest('.q-it')) close();
  });
  box.addEventListener('mousemove', function (e) { var it = e.target.closest('.q-it'); if (it) { var els = [].slice.call(box.querySelectorAll('.q-it')); var i = els.indexOf(it); if (i !== cur) setCur(i); } });
  clear.addEventListener('click', function () { input.value = ''; close(); clear.hidden = true; input.focus(); });
  form.addEventListener('submit', close);
  document.addEventListener('click', function (e) { if (!form.contains(e.target)) close(); });
  window.addEventListener('hashchange', close);
  input.addEventListener('blur', function () { setTimeout(function () { if (!form.contains(document.activeElement)) close(); }, 120); });
  setInterval(function () { if (!input.value && !clear.hidden) clear.hidden = true; }, 600);
})();
