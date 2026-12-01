// Logo animado: la pata sigue al cursor; el guiño se dispara al tocar
(function () {
  var OX = 590, OY = 181; // origen de la pata, en coordenadas del SVG (718×347)
  var EYE = [594, 121.5];
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var SVG = '<svg class="lg-fx" viewBox="0 0 718 347" aria-hidden="true">' +
    '<defs><linearGradient id="lgLid" gradientUnits="userSpaceOnUse" x1="0" y1="110" x2="0" y2="133">' +
    '<stop offset="0" stop-color="#78a4f6"/><stop offset=".68" stop-color="#78a4f6"/><stop offset=".72" stop-color="#f9f9f9"/><stop offset="1" stop-color="#f9f9f9"/></linearGradient><linearGradient id="lgArm" gradientUnits="userSpaceOnUse" x1="0" y1="12" x2="0" y2="-16"><stop offset="0" stop-color="#6f9ef0" stop-opacity="0"/><stop offset="1" stop-color="#6f9ef0"/></linearGradient></defs>' +
    '<g class="lg-paw" style="display:none"><g class="lg-arm"><path class="af" fill="#fff" stroke="#6f9ef0" stroke-width="4.2" stroke-linejoin="round"/></g>' +
    '<g class="lg-head">' +
    '<g fill="#6f9ef0"><ellipse cx="0" cy="-14" rx="24.2" ry="19.2"/><circle cx="-13.5" cy="-33" r="11.7"/><circle cx="0" cy="-37.5" r="12.2"/><circle cx="13.5" cy="-33" r="11.7"/></g>' +
    '<g fill="#fff"><ellipse cx="0" cy="-14" rx="21" ry="16"/><circle cx="-13.5" cy="-33" r="8.5"/><circle cx="0" cy="-37.5" r="9"/><circle cx="13.5" cy="-33" r="8.5"/></g>' +
    '<path d="M-6.9 -30.5 -6.2 -22M6.9 -30.5 6.2 -22" stroke="#6f9ef0" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
    '<path d="M0 -19C7 -19 12 -13.5 12 -8.5 12 -3.6 8 -2.6 5 -3.6 3.2 -4.2 1.6 -4.5 0 -4.5-1.6 -4.5-3.2 -4.2-5 -3.6-8 -2.6-12 -3.6-12 -8.5-12 -13.5-7 -19 0 -19Z" fill="#f7a8c3"/>' +
    '<g fill="#f7a8c3"><circle cx="-13.5" cy="-32" r="4.5"/><circle cx="0" cy="-36.5" r="4.8"/><circle cx="13.5" cy="-32" r="4.5"/></g>' +
    '<g fill="#fff" opacity=".75"><ellipse cx="-14.4" cy="-33.6" rx="1.4" ry="1"/><ellipse cx="-0.9" cy="-38.2" rx="1.5" ry="1"/><ellipse cx="12.6" cy="-33.6" rx="1.4" ry="1"/></g></g></g>' +
    '<g class="lg-wink"><circle class="lg-lid" cx="' + EYE[0] + '" cy="' + EYE[1] + '" r="10.8" fill="url(#lgLid)"/>' +
    '<path class="lg-lid lg-arc" d="M585 124.5Q594 112.5 603 124.5" fill="none" stroke="#2f56b8" stroke-width="3" stroke-linecap="round"/>' +
    '<path class="lg-spk" d="M0-11 3-3 11 0 3 3 0 11-3 3-11 0-3-3Z" transform="translate(624 102)" fill="#f6c453"/>' +
    '<path class="lg-spk s2" d="M0-7 2-2 7 0 2 2 0 7-2 2-7 0-2-2Z" transform="translate(630 128)" fill="#f6c453"/></g></svg>';

  function init(a) {
    if (a.dataset.lgfx) return;
    var img = a.querySelector('img'); if (!img) return;
    a.dataset.lgfx = '1';
    var w = document.createElement('span'); w.className = 'lg-w';
    img.parentNode.insertBefore(w, img); w.appendChild(img);
    w.insertAdjacentHTML('beforeend', SVG);
    var svg = w.querySelector('.lg-fx'), paw = svg.querySelector('.lg-paw'), armF = svg.querySelector('.lg-arm .af'), head = svg.querySelector('.lg-head'), wink = svg.querySelector('.lg-wink');

    var ang = 0, reach = 0, tAng = 0, tReach = 0, hov = false, raf = 0, swat = -1, lastMove = 0, lastSwat = 0;

    function pos(e) {
      var r = svg.getBoundingClientRect(), k = 718 / (r.width || 1);
      var dx = (e.clientX - r.left) * k - OX, dy = (e.clientY - r.top) * k - OY;
      var d = Math.hypot(dx, dy);
      var a2 = Math.atan2(dx, -dy) * 180 / Math.PI;
      tAng = Math.max(-150, Math.min(150, a2));
      tReach = Math.max(34, Math.min(140, d * 0.78 - 8));
    }
    function loop(t) {
      raf = 0;
      var s = 0;
      if (swat >= 0) { var p = (t - swat) / 320; if (p >= 1) swat = -1; else s = Math.sin(p * Math.PI); }
      if (hov && t - lastMove < 500 && t - lastSwat > 750 && swat < 0) { swat = t; lastSwat = t; }
      ang += (tAng - ang) * 0.2;
      reach += ((hov ? tReach : 0) - reach) * (hov ? 0.22 : 0.3);
      var wob = s * 16 * Math.sin((t - lastSwat) / 40), rr = Math.max(0, reach + s * 30);
      paw.setAttribute('transform', 'translate(' + OX + ' ' + OY + ') rotate(' + (ang + wob).toFixed(2) + ')');
      var hb = 15, hw = 10.5, yy = (-rr).toFixed(1);
      armF.setAttribute('d', 'M' + (-hb) + ' 0L' + (-hw) + ' ' + yy + 'L' + hw + ' ' + yy + 'L' + hb + ' 0A' + hb + ' ' + hb + ' 0 0 1 ' + (-hb) + ' 0Z');
      head.setAttribute('transform', 'translate(0 ' + (-rr).toFixed(1) + ') scale(' + (1 + s * 0.2).toFixed(3) + ')');
      var show = hov || reach > 1;
      paw.style.display = show ? '' : 'none';
      if (show) raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }

    function doWink() {
      wink.classList.remove('on'); void wink.getBoundingClientRect(); wink.classList.add('on');
      w.classList.remove('lg-pop'); void w.offsetWidth; w.classList.add('lg-pop');
      setTimeout(function () { wink.classList.remove('on'); w.classList.remove('lg-pop'); }, 900);
    }

    a.addEventListener('pointerenter', function (e) {
      if (reduce.matches || e.pointerType !== 'mouse') return;
      hov = true; lastMove = performance.now(); pos(e); kick();
    });
    a.addEventListener('pointermove', function (e) {
      if (!hov) return;
      lastMove = performance.now(); pos(e); kick();
    });
    a.addEventListener('pointerleave', function () { hov = false; kick(); });
    function onCat(e) {
      var r = svg.getBoundingClientRect(), k = 718 / (r.width || 1);
      var x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
      if (Math.hypot(x - 573, y - 112) < 100) return true;
      if (reach > 4) {
        var a2 = ang * Math.PI / 180, tx = OX + Math.sin(a2) * (reach + 20), ty = OY - Math.cos(a2) * (reach + 20);
        var vx = tx - OX, vy = ty - OY, t = Math.max(0, Math.min(1, ((x - OX) * vx + (y - OY) * vy) / (vx * vx + vy * vy || 1)));
        if (Math.hypot(x - (OX + vx * t), y - (OY + vy * t)) < 42) return true;
      }
      return false;
    }
    a.addEventListener('pointerdown', function (e) {
      if (reduce.matches || !onCat(e)) return;
      doWink();
      if (e.pointerType === 'mouse') { swat = performance.now(); lastSwat = swat; kick(); }
    });
    // Tocar la mascota solo dispara el guiño; el resto del logo navega al inicio
    a.addEventListener('click', function (e) { if (onCat(e)) e.preventDefault(); });
  }
  function scan() { document.querySelectorAll('a.logo').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
})();
