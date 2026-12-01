// Gatitos interactivos del menú: claro (cabeza, nariz y orejas reaccionan) y oscuro (la frente enciende la estrellita azul)
(function () {
  var host = document.querySelector('.mascot');
  if (!host) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var IMG = function (c, f) { return '<img class="' + c + '" src="img/' + f + '" alt="">'; };
  var hot = function (h, label, style) { return '<button class="mc-hot" data-h="' + h + '" aria-label="' + label + '" style="' + style + '"></button>'; };

  function make(cfg) {
    var el = document.createElement('div');
    el.className = 'mc ' + cfg.cls; if (cfg.vars) el.style.cssText = cfg.vars; el.setAttribute('role', 'group'); el.setAttribute('aria-label', cfg.label);
    el.innerHTML = '<div class="mc-body">' + cfg.layers + '<svg class="mc-eyes" viewBox="' + cfg.vb + '" aria-hidden="true">' + cfg.eyes + '</svg></div>' + cfg.hot + '<div class="mc-fx"></div>';
    host.appendChild(el);
    var fx = el.querySelector('.mc-fx'), tm = {}, idleAt = 0;
    function play(c, ms) {
      el.classList.remove(c); void el.offsetWidth; el.classList.add(c);
      clearTimeout(tm[c]); tm[c] = setTimeout(function () { el.classList.remove(c); }, ms);
    }
    function burst(txt, n, x, y) {
      for (var i = 0; i < n; i++) {
        var s = document.createElement('span'); s.className = 'mc-p'; s.textContent = txt[i % txt.length];
        s.style.left = (x + (Math.random() * 20 - 10)) + '%'; s.style.top = y + '%';
        s.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px'); s.style.setProperty('--dy', -(30 + Math.random() * 30) + 'px');
        s.style.animationDelay = (i * 90) + 'ms'; fx.appendChild(s);
        setTimeout(function (n) { n.remove(); }.bind(null, s), 1500 + i * 90);
      }
    }
    function angry() {
      ['ears', 'ear-l', 'ear-r', 'pat', 'look', 'purr', 'dance', 'yawn', 'blink', 'slow', 'squish', 'joy', 'boop', 'pose', 'glow', 'sneeze', 'blush', 'wink', 'spin'].forEach(function (c) { el.classList.remove(c); });
      el.classList.remove('angry'); void el.offsetWidth; el.classList.add('angry');
      el.style.setProperty('--ex', 0); el.style.setProperty('--ey', 0);
      burst(['💢'], 3, 50, 34);
      clearTimeout(tm.angry); tm.angry = setTimeout(function () { el.classList.remove('angry'); api.blink(true); }, 2800);
    }
    var api = { el: el, angry: angry, play: play, burst: burst, fx: fx,
      touch: function () { idleAt = Date.now(); if (el.classList.contains('sleep')) { el.classList.remove('sleep'); play('startle', 600); return true; } return false; },
      idleFor: function () { return Date.now() - idleAt; },
      blink: function (slow) { play(slow ? 'slow' : 'blink', slow ? 1150 : 600); },
      ears: function () { play('ears', 1700); } };
    el.addEventListener('click', function (e) {
      var b = e.target.closest('.mc-hot'); if (!b) return;
      e.preventDefault(); e.stopPropagation(); var woke = api.touch();
      var h = b.dataset.h;
      if (woke) return;
      if (h === 'eyel' || h === 'eyer') angry();
      else if (h === 'el' || h === 'er') play(h === 'el' ? 'ear-l' : 'ear-r', 1100); else cfg.tap(api, h);
    }, true);
    if (!reduce) (function loop() {
      setTimeout(function () {
        if (!document.hidden && Date.now() - idleAt > 1500 && el.offsetParent && !el.classList.contains('sleep') && !el.classList.contains('angry')) { var r = Math.random(); if (r < .6) api.blink(false); else if (r < .85) play(Math.random() < .5 ? 'ear-l' : 'ear-r', 1100); else play('look', 1900); }
        loop();
      }, 2800 + Math.random() * 3500);
    })();
    var hb = el.querySelector('.mc-hot[data-h="head"]');
    if (hb && !reduce && window.matchMedia && matchMedia('(pointer:fine)').matches) {
      var t1 = 0, t2 = 0;
      var purr = function () { if (el.classList.contains('sleep') || el.classList.contains('angry')) return; idleAt = Date.now(); play('purr', 1900); burst(['💗'], 1, 50, 24); };
      hb.addEventListener('mouseenter', function () { clearTimeout(t1); clearInterval(t2); t1 = setTimeout(function () { purr(); t2 = setInterval(purr, 2300); }, 900); });
      hb.addEventListener('mouseleave', function () { clearTimeout(t1); clearInterval(t2); });
    }
    if (cfg.init) cfg.init(api);
    return api;
  }

  // Comportamientos compartidos
  function follow(a) {
    var el = a.el;
    if (reduce || !(window.matchMedia && matchMedia('(pointer:fine)').matches)) return;
    var raf = 0, px = 0, py = 0;
    document.addEventListener('pointermove', function (e) {
      px = e.clientX; py = e.clientY; if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; if (!el.offsetParent) return;
        var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var cl = function (v) { return Math.max(-1, Math.min(1, v)); }, dx = px - cx, dy = py - cy;
        el.style.setProperty('--lx', cl(dx / 420).toFixed(3));
        el.style.setProperty('--ly', cl(dy / 420).toFixed(3));
        if (el.classList.contains('angry')) return;
        var near = Math.hypot(dx, dy) < 330;
        el.style.setProperty('--ex', near ? cl(dx / 110).toFixed(3) : 0);
        el.style.setProperty('--ey', near ? cl(dy / 110).toFixed(3) : 0);
      });
    }, { passive: true });
  }
  function sleepy(a) {
    var el = a.el, yawned = false; if (reduce) return;
    setInterval(function () {
      if (a.idleFor() < 8000) yawned = false;
      if (!document.hidden && el.offsetParent && !yawned && !el.classList.contains('sleep') && a.idleFor() > 17000) { yawned = true; a.play('yawn', 1900); }
      if (document.hidden || !el.offsetParent || el.classList.contains('sleep') || a.idleFor() < 25000) return;
      el.classList.add('sleep'); a.burst(['💤'], 1, 62, 16);
      var z = setInterval(function () { if (!el.classList.contains('sleep') || !el.offsetParent) { clearInterval(z); return; } a.burst(['💤'], 1, 58 + Math.random() * 10, 16); }, 2200);
    }, 4000);
  }
  function greet(a) {
    var el = a.el; if (reduce || !('IntersectionObserver' in window)) return;
    var done = false;
    new IntersectionObserver(function (en) {
      if (done || !en[0].isIntersecting || !el.offsetParent) return;
      try { if (sessionStorage.getItem('mc-greeted')) { done = true; return; } sessionStorage.setItem('mc-greeted', '1'); } catch (e) {}
      done = true;
      setTimeout(function () {
        a.ears(); setTimeout(function () { a.blink(false); }, 500);
      }, 900);
    }, { threshold: .6 }).observe(el);
  }

  var eyw = function (src, rx, ry, cs) {
    return cs.map(function (c) { return '<div class="mc-eyw" style="clip-path:ellipse(' + rx + '% ' + ry + '% at ' + c[0] + '% ' + c[1] + '%)"><img class="mc-eyi" src="img/' + src + '" alt=""></div>'; }).join('');
  };
  var ang = function (cx, cy, dir, w, h) {
    var yo = cy - .78 * h, yi = cy + .02 * h, yl = dir > 0 ? yo : yi, yr = dir > 0 ? yi : yo;
    return '<g class="mc-ang"><path class="mc-angf" d="M' + (cx - w) + ' ' + (cy - .9 * h) + 'L' + (cx + w) + ' ' + (cy - .9 * h) + 'L' + (cx + w) + ' ' + yr + 'L' + (cx - w) + ' ' + yl + 'Z"/><path class="mc-angl" d="M' + (cx - w) + ' ' + yl + 'L' + (cx + w) + ' ' + yr + '"/></g>';
  };

  // Gatito claro (traje verde con la nariz)
  // Degradado del párpado: centro opaco y borde que se funde con el pelo (el color sale de --lc en el CSS)
  var lgrad = function (id) { return '<defs><radialGradient id="' + id + '" cx="50%" cy="50%" r="50%"><stop offset="0" style="stop-color:var(--lc);stop-opacity:1"/><stop offset=".86" style="stop-color:var(--lc);stop-opacity:1"/><stop offset="1" style="stop-color:var(--lc);stop-opacity:0"/></radialGradient></defs>'; };
  var lid = function (cx) { return '<ellipse class="mc-lid" cx="' + cx + '" cy="292" rx="49" ry="39"/><path class="mc-lash" d="M' + (cx - 38) + ' 292 Q' + cx + ' 312 ' + (cx + 38) + ' 292"/>'; };
  var bl = function (l, r) { return '<ellipse class="mc-bl" cx="' + l + '" cy="345" rx="34" ry="17"/><ellipse class="mc-bl" cx="' + r + '" cy="345" rx="34" ry="17"/>'; };
  var headTaps = 0, headAt = 0;
  make({
    cls: 'mc-lt', label: 'Gatito de la tienda: toca la cabeza, la nariz o las orejas', vb: '0 0 465 537',
    layers: '<div class="mc-o p">' + IMG('mc-el', 'gato-el.png') + IMG('mc-er', 'gato-er.png') + IMG('mc-hd', 'gato-hd.png') + eyw('gato-hd.png', 3.9, 3.35, [[33.76, 53.54], [67.31, 53.54]]) + '</div>' +
            '<div class="mc-o l">' + IMG('mc-lf', 'gato-l-full.png') + eyw('gato-l-full.png', 3.9, 3.35, [[33.98, 53.4], [65.6, 53.4]]) + '</div>',
    vars: '--gx:1.25%;--gy:.55%',
    eyes: lgrad('mc-lgl') + '<g class="mc-lp">' + bl(100, 335) + lid(157) + lid(313) + ang(157, 287.5, 1, 40, 34) + ang(313, 287.5, -1, 40, 34) + '</g><g class="mc-ll">' + bl(100, 325) + lid(158) + lid(305) + ang(158, 287.5, 1, 40, 34) + ang(305, 287.5, -1, 40, 34) + '</g>',
    hot: hot('head', 'Acariciar la cabeza', 'left:27%;top:24%;width:46%;height:16%;border-radius:40%') +
         hot('nose', 'Tocar la nariz', 'left:42%;top:64%;width:16%;height:9.5%') +
         hot('chin', 'Rascar la barbilla', 'left:38%;top:74.5%;width:24%;height:9%;border-radius:50%') +
         hot('cl', 'Apachurrar la mejilla izquierda', 'left:18%;top:62%;width:20%;height:13%') +
         hot('cr', 'Apachurrar la mejilla derecha', 'left:62%;top:62%;width:20%;height:13%') +
         hot('el', 'Tocar la oreja izquierda', 'left:8%;top:8%;width:30%;height:34%;border-radius:40% 40% 20% 20%') +
         hot('er', 'Tocar la oreja derecha', 'left:56%;top:8%;width:32%;height:34%;border-radius:40% 40% 20% 20%') +
         hot('tri', 'Tocar el triforce', 'left:36%;top:19%;width:11%;height:9%') +
         hot('shield', 'Tocar el escudo', 'left:58%;top:19%;width:13%;height:11%') +
         hot('sword', 'Tocar la espada', 'left:4%;top:58%;width:14%;height:20%') +
         hot('eyel', 'Picar el ojo izquierdo', 'left:24%;top:47%;width:19%;height:13%;border-radius:50%') +
         hot('eyer', 'Picar el ojo derecho', 'left:57%;top:47%;width:19%;height:13%;border-radius:50%'),
    tap: function (a, h) {
      var el = a.el, on = el.classList.contains('on');
      if (h === 'head') {
        headTaps = (Date.now() - headAt < 2000 ? headTaps : 0) + 1; headAt = Date.now();
        if (headTaps >= 3) { headTaps = 0; a.play('dance', 2300); a.burst(['💗', '🎵', '✨', '💕'], 8, 50, 25); return; }
        a.play('pat', 950); a.blink(true); a.burst(['💗', '💕', '💖'], 3, 50, 22); setTimeout(function () { a.play('ear-l', 1100); a.play('ear-r', 1100); }, 250);
      } else if (h === 'nose') {
        a.play('boop', 520);
        var now = !on; el.classList.toggle('on', now);
        a.burst(now ? ['✨', '🍃', '⭐'] : ['✨', '💫'], 5, 50, 40);
        setTimeout(function () { a.blink(true); }, 450); setTimeout(a.ears, 900);
      } else if (h === 'cl' || h === 'cr') {
        a.play('squish', 800); a.play('blush', 2200); a.burst(['💗', '😊', '💞'], 3, h === 'cl' ? 22 : 78, 66);
      } else if (h === 'chin') {
        a.play('purr', 1900); a.burst(['💗', '🎶'], 3, 50, 74);
      } else if (h === 'tri') {
        a.play('glow', 1300); a.burst(['🧚', '✨', '⭐'], 4, 41, 22);
      } else if (h === 'shield') {
        a.play('glow', 1300); a.burst(['🛡️', '✨'], 3, 65, 24);
      } else if (h === 'sword') {
        a.play('pose', 1200); a.play('glow', 1200); a.burst(['⚔️', '✨', '💥'], 4, 10, 66);
      }
    },
    init: function (a) { follow(a); sleepy(a); greet(a); }
  });

  // Gatito oscuro (estrellita azul en la frente)
  var starTaps = 0, starAt = 0, noseTaps = 0, noseAt = 0;
  var dl = function (cx, w) {
    return '<ellipse class="mc-lid' + w + '" cx="' + cx + '" cy="277" rx="43" ry="37"/>' +
      '<path class="mc-lash' + w + '" d="M' + (cx - 33) + ' 276 Q' + cx + ' 294 ' + (cx + 33) + ' 276"/>' +
      '<path class="mc-hl" d="M' + (cx - 30) + ' 276 Q' + cx + ' 250 ' + (cx + 30) + ' 276"/>';
  };
  make({
    cls: 'mc-dk', label: 'Gatito de la tienda: toca la frente, la nariz o las orejas', vb: '0 0 375 433',
    layers: '<div class="mc-o">' + IMG('mc-el', 'gato-d-el.png') + IMG('mc-er', 'gato-d-er.png') + IMG('mc-hd', 'gato-d-hd.png') + eyw('gato-d-hd.png', 4.3, 3.7, [[33.47, 62.82], [67.6, 62.82]]) + IMG('mc-st', 'gato-d-star.png') + '</div>',
    vars: '--gx:1.3%;--gy:.6%',
    eyes: lgrad('mc-lgd') + '<ellipse class="mc-bl" cx="78" cy="338" rx="30" ry="15"/><ellipse class="mc-bl" cx="300" cy="338" rx="30" ry="15"/>' + dl(125.5, '') + dl(253.5, ' rw') + ang(125.5, 272, 1, 34, 30) + ang(253.5, 272, -1, 34, 30),
    hot: hot('head', 'Tocar la frente', 'left:27%;top:34%;width:46%;height:22%;border-radius:40%') +
         hot('star', 'Tocar la estrellita', 'left:40%;top:40%;width:20%;height:18%') +
         hot('nose', 'Tocar la nariz', 'left:42%;top:77%;width:17%;height:15%') +
         hot('cl', 'Apachurrar la mejilla izquierda', 'left:3%;top:66%;width:27%;height:22%') +
         hot('cr', 'Apachurrar la mejilla derecha', 'left:70%;top:66%;width:27%;height:22%') +
         hot('el', 'Tocar la oreja izquierda', 'left:2%;top:6%;width:36%;height:44%;border-radius:40% 40% 20% 20%') +
         hot('er', 'Tocar la oreja derecha', 'left:64%;top:6%;width:33%;height:44%;border-radius:40% 40% 20% 20%') +
         hot('eyel', 'Picar el ojo izquierdo', 'left:23%;top:56%;width:21%;height:14%;border-radius:50%') +
         hot('eyer', 'Picar el ojo derecho', 'left:56%;top:56%;width:21%;height:14%;border-radius:50%'),
    tap: function (a, h) {
      var el = a.el;
      if (h === 'head') {
        var on = !el.classList.contains('star'); el.classList.toggle('star', on);
        if (on) { a.play('joy', 2000); a.burst(['⭐', '✨', '💙', '💫'], 6, 50, 38); }
        else { a.blink(true); a.burst(['✨'], 2, 50, 38); }
      } else if (h === 'star') {
        starTaps = (Date.now() - starAt < 2200 ? starTaps : 0) + 1; starAt = Date.now();
        a.play('spin', 900); a.play('wink', 850); a.burst(['✨', '💙'], 3, 50, 40);
        if (starTaps >= 5) { starTaps = 0; var r = document.createElement('span'); r.className = 'mc-ring'; a.fx.appendChild(r); setTimeout(function () { r.remove(); }, 1000);
          a.burst(['⭐', '✨', '💙', '💫', '🌟'], 10, 50, 45); a.play('joy', 2000); }
      } else if (h === 'nose') {
        noseTaps = (Date.now() - noseAt < 2200 ? noseTaps : 0) + 1; noseAt = Date.now();
        if (noseTaps >= 3) { noseTaps = 0; a.play('sneeze', 950); a.burst(['💨', '💦'], 3, 50, 74); }
        else { a.play('boop', 520); a.burst(['💗', '💕'], 2, 50, 70); setTimeout(function () { a.blink(false); }, 200); }
      } else if (h === 'cl' || h === 'cr') {
        a.play('squish', 800); a.play('blush', 2200); a.burst(['💗', '😊', '💞'], 3, h === 'cl' ? 20 : 80, 66);
      }
    },
    init: function (a) { follow(a); sleepy(a); greet(a); }
  });
})();