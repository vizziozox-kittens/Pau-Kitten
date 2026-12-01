// Redes sociales: iconos, normalización de URLs y botones (tienda y admin). Datos: settings.socials = [{ type: 'instagram', url }]
(function () {
  var S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  function svg(inner) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>'; }
  var ev = ' fill="currentColor" fill-rule="evenodd"';
  var NETS = {
    instagram: { name: 'Instagram', color: '#e1306c', ph: '@tu_usuario', base: 'https://instagram.com/', icon: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="5" ' + S + '/><circle cx="12" cy="12" r="4" ' + S + '/><circle cx="17.2" cy="6.8" r="1.25" fill="currentColor"/>') },
    discord: { name: 'Discord', color: '#5865f2', ph: 'Enlace de invitación (discord.gg/…)', base: 'https://discord.gg/', icon: svg('<path' + ev + ' d="M7 6.3C8.4 5.6 9.9 5.2 11.5 5L12 5.9 12.5 5c1.6.2 3.1.6 4.5 1.3 1.5 2.3 2.2 4.8 2.1 7.8-1.2 1-2.6 1.6-4.100 1.900l-.9-1.500c.5-.2.9-.5 1.300-.8-.2.1-.5.3-.8.4-2.100.9-4.700.9-6.700 0-.3-.1-.5-.2-.8-.4.4.3.8.6 1.300.8l-.9 1.500c-1.500-.3-2.900-.9-4.100-1.900-.1-3 .6-5.500 2.100-7.800zM9.300 10.800a1.400 1.500 0 1 0 0 3 1.400 1.500 0 0 0 0-3zM14.700 10.800a1.400 1.500 0 1 0 0 3 1.400 1.500 0 0 0 0-3z"/>') },
    tiktok: { name: 'TikTok', color: '#111111', ph: '@tu_usuario', base: 'https://tiktok.com/@', icon: svg('<path d="M14.500 3.500v11a3.600 3.600 0 1 1-3.600-3.600" ' + S.replace('stroke-width="2"', 'stroke-width="2.300"') + '/><path d="M14.500 3.500c.3 2.400 1.800 3.900 4.200 4.100" ' + S.replace('stroke-width="2"', 'stroke-width="2.300"') + '/>') },
    facebook: { name: 'Facebook', color: '#1877f2', ph: 'tu.pagina o enlace', base: 'https://facebook.com/', icon: svg('<path fill="currentColor" d="M13.500 21v-8h2.700l.5-3.200h-3.200V7.800c0-.9.4-1.600 1.700-1.600h1.600V3.300c-.3 0-1.300-.2-2.500-.2-2.600 0-4.300 1.600-4.300 4.400v2.300H7.300V13H10v8z"/>') },
    whatsapp: { name: 'WhatsApp', color: '#25d366', ph: 'Número con lada: 52 55 1234 5678', base: 'https://wa.me/', icon: svg('<path d="M12 3.200a8.800 8.800 0 0 0-7.600 13.200L3.200 20.800l4.500-1.200A8.800 8.800 0 1 0 12 3.200z" ' + S + '/><path fill="currentColor" d="M9 7.800c.3-.3.7-.2.9.1l.7 1.600c.1.3 0 .5-.2.7l-.5.600c.6 1.200 1.600 2.100 2.800 2.700l.6-.6c.2-.2.5-.3.8-.1l1.500.8c.3.2.4.5.2.9-.4 1-1.400 1.500-2.500 1.200-2.800-.8-4.700-2.700-5.400-5.200-.2-.8.3-1.800 1.100-2.700z"/>') },
    youtube: { name: 'YouTube', color: '#ff0000', ph: '@tu_canal o enlace', base: 'https://youtube.com/@', icon: svg('<path' + ev + ' d="M6.400 5.800h11.200a3.600 3.600 0 0 1 3.600 3.600v5.200a3.600 3.600 0 0 1-3.600 3.600H6.400a3.600 3.600 0 0 1-3.600-3.600V9.400a3.600 3.600 0 0 1 3.600-3.600zM10 9.200v5.600l5-2.800z"/>') },
    x: { name: 'X (Twitter)', color: '#111111', ph: '@tu_usuario', base: 'https://x.com/', icon: svg('<path fill="currentColor" d="M4 4h4.200l4.300 5.900L17.600 4H20l-6.400 7.400L20.400 20h-4.200l-4.600-6.300L6.100 20H3.700l6.800-7.900z"/>') },
    pinterest: { name: 'Pinterest', color: '#e60023', ph: 'tu_usuario', base: 'https://pinterest.com/', icon: svg('<circle cx="12" cy="12" r="9" ' + S + '/><path d="M10.500 17.500l1.600-6.200M9.800 11c-.4-2.200 1-3.800 2.800-3.800 1.700 0 2.600 1.200 2.400 2.800-.2 1.800-1.300 3.100-2.700 3.100-.8 0-1.300-.6-1.100-1.400" ' + S + '/>') },
    twitch: { name: 'Twitch', color: '#9146ff', ph: 'tu_canal', base: 'https://twitch.tv/', icon: svg('<path' + ev + ' d="M5 3.500 3.500 7.500V19h4V21h2.500l2-2h3l5-5V3.500zM18 12.500 15.500 15H12l-2 2v-2H7.500V5.500H18z"/><path fill="currentColor" d="M11 8.500H12.500V12H11zM15 8.500H16.500V12H15z"/>') },
    telegram: { name: 'Telegram', color: '#229ed9', ph: '@tu_usuario', base: 'https://t.me/', icon: svg('<path' + ev + ' d="M21 4.500 3.200 11.300c-.7.300-.7.900 0 1.100l4.400 1.400 1.700 5.200c.2.600.6.700 1 .3l2.500-2.300 4.500 3.300c.8.500 1.400.2 1.600-.8L22 5.700c.3-1.200-.4-1.700-1-1.200zM8.800 13.300l9.200-5.800-7.200 7z"/>') },
    web: { name: 'Sitio web', color: '#3a8fe6', ph: 'www.tusitio.com', base: 'https://', icon: svg('<circle cx="12" cy="12" r="9" ' + S + '/><path d="M3 12h18M12 3c2.500 2.500 3.800 5.500 3.800 9s-1.300 6.500-3.800 9c-2.500-2.500-3.800-5.500-3.800-9S9.500 5.500 12 3z" ' + S + '/>') },
    link: { name: 'Otro enlace', color: '#ff5fa2', ph: 'https://…', base: 'https://', icon: svg('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" ' + S + '/>') }
  };
  var ORDER = ['instagram', 'discord', 'tiktok', 'facebook', 'whatsapp', 'youtube', 'x', 'twitch', 'telegram', 'pinterest', 'web', 'link'];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function normalize(type, val) {
    val = String(val || '').trim(); if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    var n = NETS[type] || NETS.link;
    if (type === 'whatsapp') { var d = val.replace(/\D/g, ''); return d ? 'https://wa.me/' + d : ''; }
    if (/^(www\.)?[\w-]+(\.[\w-]+)+(\/|$)/i.test(val) && type !== 'discord') return 'https://' + val.replace(/^\/+/, '');
    if (type === 'discord') return /discord\.(gg|com)\//i.test(val) ? 'https://' + val.replace(/^\/+/, '') : 'https://discord.gg/' + val.replace(/^\/+/, '');
    if (type === 'web' || type === 'link') return 'https://' + val.replace(/^\/+/, '');
    return n.base + val.replace(/^@/, '').replace(/^\/+/, '');
  }
  function handle(type, url) {
    url = String(url || '');
    if (type === 'whatsapp') { var d = url.replace(/\D/g, ''); return d ? '+' + d : ''; }
    var m = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
    if (type === 'web' || type === 'link' || type === 'discord') return m;
    var last = m.split('/').filter(Boolean).pop() || m;
    return last.charAt(0) === '@' ? last : '@' + last;
  }
  function clean(list) {
    return (Array.isArray(list) ? list : []).map(function (r) { return { type: NETS[r.type] ? r.type : 'link', url: normalize(r.type, r.url) }; }).filter(function (r) { return r.url; });
  }
  function icon(type) { return (NETS[type] || NETS.link).icon; }
  function row(list, cls) {
    list = clean(list); if (!list.length) return '';
    return '<div class="soc-row ' + (cls || '') + '">' + list.map(function (r) {
      var n = NETS[r.type];
      return '<a class="soc" data-n="' + r.type + '" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(n.name) + '" aria-label="' + esc(n.name) + '">' + n.icon + '</a>';
    }).join('') + '</div>';
  }
  function cards(list) {
    list = clean(list); if (!list.length) return '';
    return '<div class="soc-cards">' + list.map(function (r) {
      var n = NETS[r.type];
      return '<a class="soc-card" data-n="' + r.type + '" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer"><span class="soc-b">' + n.icon + '</span><span class="soc-t"><b>' + esc(n.name) + '</b><small>' + esc(handle(r.type, r.url)) + '</small></span><svg class="soc-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>';
    }).join('') + '</div>';
  }
  function fill() {
    if (typeof DB === 'undefined') return;
    DB.getSettings().then(function (s) {
      document.querySelectorAll('[data-soc]').forEach(function (el) { el.innerHTML = row(s.socials, el.dataset.soc); el.hidden = !el.innerHTML; });
    });
  }
  window.Socials = { NETS: NETS, ORDER: ORDER, normalize: normalize, handle: handle, clean: clean, icon: icon, row: row, cards: cards, fill: fill };
  window.addEventListener('storage', function (e) { if (!e.key || /settings/.test(e.key)) fill(); });
})();
