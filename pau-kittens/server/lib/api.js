// Rutas /api/* (tienda, clientes, pedidos, admin, archivos). Invariante: el cliente nunca es fuente de verdad para precios, stock, permisos ni credenciales; todo se valida aquí
const crypto = require('crypto');
const verify = require('./verify');
const auth = require('./auth');
const media = require('./media');
const mailer = require('./mailer');
const stripe = require('./stripe');
const blob = require('./blob');

const DEFAULT_SETTINGS = {
  storeName: 'Pau & Kittens', shipping: 25, freeFrom: 500, customBase: 50, stickerPrice: 5,
  email: 'paw.kittens@gmail.com', whatsapp: '+52 55 1234 5678',
  hours1: 'Lun - Vie: 9:00 - 18:00', hours2: 'Sábados: 9:00 - 15:00',
  bankInfo: 'Banco: ______ · CLABE: ______ · A nombre de: ______',
  bank: { name: '', clabe: '', holder: '' }, paypalUser: '',
  payOn: { transfer: true, card: true, paypal: true, cod: true },
  aboutTopImage: '', aboutBottomImage: '',
  homeSlides: [
    { image: 'img/hero.png', title: 'Expresa lo que te hace', highlight: 'único', description: 'Personaliza tus productos favoritos y haz que cada detalle cuente contigo.' },
    { image: '', title: 'Diseña algo', highlight: 'especial', description: 'Convierte tus ideas favoritas en productos únicos.' },
    { image: '', title: 'Hecho con', highlight: 'amor', description: 'Detalles bonitos para ti y tus michis.' }
  ]
};
const PRIVATE_SETTINGS = ['adminUser', 'adminPass', 'orderSeq'];
const PAY_KEY = { 'Transferencia bancaria': 'transfer', 'Tarjeta de crédito/débito': 'card', 'PayPal': 'paypal', 'Contra entrega': 'cod' };
const STATUSES = ['Pendiente', 'En proceso', 'Enviado', 'Completado', 'Cancelado'];
const NEWEST_FIRST = new Set(['products', 'orders', 'messages']);
const COLLS = ['categories', 'products', 'orders', 'messages', 'users', 'molds'];

const uid = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const emailOk = e => typeof e === 'string' && e.length <= 120 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(e);
const sha256 = t => crypto.createHash('sha256').update(t).digest('hex');
const RC_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const newRecCode = () => { let t = ''; for (const x of crypto.randomBytes(12)) t += RC_CHARS[x % RC_CHARS.length]; return t.replace(/(.{4})(?=.)/g, '$1-'); };
const pubUser = u => ({ id: u.id, name: u.name, email: u.email });

// Resuelve el tipo de producto 3D a partir del nombre (misma lógica que Viewer3D.kindOf): determina el precio base
const KIND_WORDS = [['portavasos', /portavaso|posavaso|coaster/], ['termo', /termo|tumbler|botella/], ['vaso', /vaso|copa|libbey/], ['taza', /taza|mug/], ['mousepad', /mouse|pad\b|tapete/], ['pin', /\bpin|botón|boton|insignia/], ['llavero', /llavero|keychain/], ['sticker', /sticker|calcoman|etiqueta/], ['microfibra', /microfibra|microfiber|paño|pano/], ['poster', /p[oó]ster|metal/], ['totebag', /tote|bolsa/], ['photocard', /photo ?card|fotocard|tarjeta/]];
const kindOf = txt => { txt = String(txt || '').toLowerCase(); const f = KIND_WORDS.find(([, re]) => re.test(txt)); return f ? f[0] : null; };

// Correos transaccionales de pedidos
const escH = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mxn = n => '$' + (Math.round(Number(n || 0) * 100) / 100).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' MXN';

function payInstructions(order, st) {
  const b = st.bank || {};
  if (order.payment === 'Transferencia bancaria') {
    const l = [b.name && 'Banco: ' + b.name, b.clabe && 'CLABE: ' + b.clabe, b.holder && 'A nombre de: ' + b.holder].filter(Boolean);
    return 'Para confirmar tu pedido haz tu transferencia SPEI por ' + mxn(order.total) + (l.length ? ' a estos datos:\n' + l.join('\n') : '' ) + (!l.length && st.bankInfo ? ' a estos datos: ' + st.bankInfo : '') + '\nUsa el número de pedido #' + order.number + ' como concepto y envíanos tu comprobante.';
  }
  if (order.payment === 'PayPal') return 'Para confirmar tu pedido paga ' + mxn(order.total) + (st.paypalUser ? ' en https://www.paypal.me/' + String(st.paypalUser).replace(/^.*paypal\.me\//i, '').replace(/[^A-Za-z0-9._-]/g, '') : ' por PayPal') + ' e indica el número de pedido #' + order.number + '.';
  if (order.payment === 'Contra entrega') return 'Pagarás ' + mxn(order.total) + ' en efectivo cuando recibas tu pedido.';
  return order.paid ? '¡Pago con tarjeta recibido! Ya estamos preparando tu pedido.' : 'Completa tu pago con tarjeta desde la página segura de pago para que podamos preparar tu pedido.';
}
const emailLayout = require('./emailLayout');
const mailLayout = (st, title, bodyHtml) => emailLayout.wrap(st, { title, body: bodyHtml, preheader: title });
const firstName = n => String(n || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase());
const brandOf = st => st.storeName || 'Pau & Kittens';

function orderTable(order) {
  const td = 'padding:9px 0;border-bottom:1px solid #e6ebf5;font-size:14px;color:#2b3a67';
  const rows = (order.items || []).map(i => `<tr><td style="${td}">${escH(i.qty)} × ${escH(i.name)}</td><td align="right" style="${td};white-space:nowrap">${escH(mxn(i.price * i.qty))}</td></tr>`).join('');
  const tot = (l, v, strong) => `<tr><td style="padding:5px 0;font-size:${strong ? 17 : 14}px;${strong ? 'font-weight:800;color:#ff4f9a' : 'color:#6c7aa5'}">${l}</td><td align="right" style="padding:5px 0;font-size:${strong ? 17 : 14}px;${strong ? 'font-weight:800;color:#ff4f9a' : 'color:#2b3a67'};white-space:nowrap">${v}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 4px">${rows}<tr><td colspan="2" style="height:8px;font-size:0;line-height:8px">&nbsp;</td></tr>${tot('Subtotal', escH(mxn(order.subtotal)))}${tot('Envío', order.shipping ? escH(mxn(order.shipping)) : 'Gratis')}${tot('Total', escH(mxn(order.total)), true)}</table>`;
}
const infoRow = (k, v) => `<tr><td style="padding:3px 0;font-size:13px;color:#6c7aa5;width:92px;vertical-align:top">${k}</td><td style="padding:3px 0;font-size:14px;color:#2b3a67">${v}</td></tr>`;
const site = () => String(process.env.PUBLIC_URL || '').replace(/\/+$/, '');

function orderMail(order, st) {
  const c = order.customer, items = order.items || [], brand = brandOf(st);
  const pay = payInstructions(order, st), addr = [c.address, c.muni, c.dept].filter(Boolean).join(', ');
  const intro = order.paid ? `Tu pago se recibió y tu pedido <b>#${order.number}</b> está confirmado. Ya lo estamos preparando.` : `Tu pedido <b>#${order.number}</b> quedó registrado.`;
  const body = `<p style="margin:0 0 12px">${emailLayout.pill(order.paid ? 'Pago recibido' : 'Pedido recibido', order.paid ? 'ok' : 'info')}</p>
<p style="margin:0 0 6px">${intro}</p>${orderTable(order)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 6px">${infoRow('Pago', escH(order.payment))}${infoRow('Enviar a', escH(addr))}${infoRow('Contacto', escH(c.phone || ''))}</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 4px"><tr><td style="background:${order.paid ? '#e5f6ec' : '#fff1f7'};border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.5;color:#2b3a67;white-space:pre-line">${escH(pay)}</td></tr></table>
${site() ? emailLayout.button('Visitar la tienda', site()) : ''}`;
  const text = `Hola ${firstName(c.name)}, ¡gracias por tu pedido en ${brand}!\n\nPedido #${order.number}${order.paid ? ' (pago recibido)' : ''}\n${items.map(i => `${i.qty} × ${i.name} — ${mxn(i.price * i.qty)}`).join('\n')}\n\nSubtotal: ${mxn(order.subtotal)}\nEnvío: ${order.shipping ? mxn(order.shipping) : 'Gratis'}\nTotal: ${mxn(order.total)}\nPago: ${order.payment}\n\n${pay}\n\nEnvío a: ${addr}\n`;
  return { subject: order.paid ? `Pago recibido · Pedido #${order.number} — ${brand}` : `Pedido #${order.number} recibido — ${brand}`, text,
    html: emailLayout.wrap(st, { title: `¡Gracias por tu pedido, ${firstName(c.name)}!`, preheader: `Pedido #${order.number} · Total ${mxn(order.total)}`, body }) };
}
const STATUS_MSG = {
  'En proceso': ['Estamos preparando tu pedido', 'Ya confirmamos tu pedido y lo estamos preparando. Te avisaremos cuando salga.', 'info'],
  'Enviado': ['Tu pedido va en camino', 'Tu pedido ya fue enviado. ¡Pronto estará contigo!', 'info'],
  'Completado': ['Pedido entregado', 'Tu pedido quedó completado. ¡Gracias por comprar con nosotros! Si algo no llegó bien, escríbenos dentro de los primeros 3 días.', 'ok'],
  'Cancelado': ['Pedido cancelado', 'Tu pedido fue cancelado. Si no lo solicitaste o tienes dudas, responde a este correo.', 'bad']
};
function statusMail(order, status, st) {
  const m = STATUS_MSG[status]; if (!m) return null;
  const name = firstName(order.customer.name), brand = brandOf(st);
  const body = `<p style="margin:0 0 12px">${emailLayout.pill(status, m[2])}</p><p style="margin:0 0 6px">Hola ${escH(name)},</p><p style="margin:0 0 6px">${escH(m[1])}</p>${orderTable(order)}${site() ? emailLayout.button('Visitar la tienda', site()) : ''}`;
  return { subject: `Pedido #${order.number}: ${m[0]} — ${brand}`,
    text: `Hola ${name},\n\n${m[1]}\n\nPedido #${order.number} · Total ${mxn(order.total)}\n`,
    html: emailLayout.wrap(st, { title: m[0], preheader: `Pedido #${order.number}`, body }) };
}
// Un fallo de envío no debe abortar el pedido: se registra y se continúa
const pendingMail = new Set();
const sendSafe = (to, msg) => {
  if (!msg || !emailOk(to)) return;
  const p = mailer.sendMail({ to, ...msg }).catch(e => console.error('No se pudo enviar el correo a', to, '-', e.message)).finally(() => pendingMail.delete(p));
  pendingMail.add(p);
};
// Drena los envíos pendientes (la función se congela al responder)
const drain = () => Promise.allSettled([...pendingMail]);

async function create(store, opts = {}) {
  const secure = opts.secure !== false;
  // Rate limit persistido en BD (las instancias no comparten memoria)
  const rl = { take: (k, windowMs, max) => store.rateTake(k, windowMs, max), clear: k => store.rateClear(k) };

  // Secretos y cuenta de administrador
  let secret = process.env.SESSION_SECRET || await store.kvGet('session_secret', null);
  if (!secret) { secret = crypto.randomBytes(32).toString('hex'); await store.kvSet('session_secret', secret); }

  let admin = await store.kvGet('admin', null);
  const envPass = process.env.ADMIN_PASSWORD, envUser = (process.env.ADMIN_USER || 'admin').trim() || 'admin';
  if (!admin || (envPass && process.env.ADMIN_FORCE_RESET === '1')) {
    let pw = envPass;
    if (!pw) {
      if (process.env.NODE_ENV === 'production') throw new Error('Falta la variable ADMIN_PASSWORD (la contraseña inicial del panel de administración). Defínela en el hosting.');
      pw = 'admin123'; console.warn('⚠  Modo local: administrador "admin" / "admin123". En producción define ADMIN_PASSWORD.');
    }
    if (pw.length < 8 && process.env.NODE_ENV === 'production') throw new Error('ADMIN_PASSWORD debe tener al menos 8 caracteres.');
    admin = { user: envUser, hash: auth.hashPassword(pw), ver: crypto.randomBytes(4).toString('hex') };
    await store.kvSet('admin', admin);
  }

  const clientIp = req => {
    const xf = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
    const vercel = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip']; // IP real del cliente tras el proxy de Vercel
    return (process.env.TRUST_PROXY === '0' ? null : (vercel || xf[xf.length - 1])) || req.socket.remoteAddress || '?';
  };

  // Utilidades de datos
  const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await store.kvGet('settings', {})) });
  const publicSettings = (s, isAdmin) => {
    const o = { ...s }; PRIVATE_SETTINGS.forEach(k => delete o[k]);
    o.cardOnline = stripe.enabled();
    if (isAdmin) o.adminUser = admin.user;
    return o;
  };
  const listDocs = async coll => { const l = await store.list(coll); return NEWEST_FIRST.has(coll) ? l.reverse() : l; };
  const findUserByEmail = async email => (await store.list('users')).find(u => u.email === email) || null;
  const nextOrderSeq = async () => { const n = (await store.kvGet('orderSeq', 1000)) + 1; await store.kvSet('orderSeq', n); return n; };

  // Limpieza de datos que llegan del navegador
  const cleanProduct = p => {
    const clean = {
      name: str(p.name, 200), desc: str(p.desc, 2000),
      price: Math.max(0, Number(p.price) || 0), stock: Math.max(0, parseInt(p.stock) || 0),
      category: str(p.category, 80), sub: str(p.sub, 40), emoji: str(p.emoji || '🐱', 16), image: typeof p.image === 'string' ? p.image : '',
      images: (Array.isArray(p.images) ? p.images : []).filter(x => typeof x === 'string' && x).slice(0, 3),
      details: str(p.details, 6000),
      features: (Array.isArray(p.features) ? p.features : String(p.features || '').split('\n')).map(s => str(s, 300)).filter(Boolean).slice(0, 12),
      featured: !!p.featured,
      models: (Array.isArray(p.models) ? p.models : []).filter(m => m && typeof m.id === 'string' && /^[A-Za-z0-9_.-]{1,120}$/.test(m.id)).map(m => {
        const o = { id: m.id, name: str(m.name || 'Modelo 3D', 60), size: Number(m.size) || 0 };
        if (m.print && typeof m.print === 'object') o.print = m.print;
        if (m.p && typeof m.p === 'object') o.p = { gloss: Number(m.p.gloss) || 0 };
        if (m.design && typeof m.design === 'object') o.design = m.design;
        return o;
      }).slice(0, 6),
      badge: ['Nuevo', 'Popular', 'Bestseller', 'Top ventas'].includes(p.badge) ? p.badge : '',
      active: p.active !== false,
      // modelo 3D automático (pin/sticker): { off: true } lo desactiva; sin valor se infiere de la categoría
      gen3d: (() => { const g = p.gen3d; if (!g || typeof g !== 'object') return undefined; if (g.off) return { off: true };
        return { kind: g.kind === 'sticker' ? 'sticker' : 'pin', shape: ['auto', 'redondo', 'cuadrado'].includes(g.shape) ? g.shape : 'auto',
          metal: ['blanco', 'plata', 'oro', 'negro'].includes(g.metal) ? g.metal : 'blanco', borde: Math.min(.12, Math.max(.01, Number(g.borde) || .04)),
          ...(g.kind !== 'sticker' && Number(g.tam) > 0 && Math.abs(Number(g.tam) - 1) > .001 ? { tam: Math.round(Math.min(2.5, Math.max(.3, Number(g.tam))) * 100) / 100 } : {}),
          ...(g.kind !== 'sticker' && Number(g.tarW) > 0 && Number(g.tarH) > 0 ? { tarW: Math.round(Math.min(30, Math.max(2, Number(g.tarW))) * 10) / 10, tarH: Math.round(Math.min(30, Math.max(2, Number(g.tarH))) * 10) / 10 } : {}) }; })()
    };
    if (!clean.name) throw bad('El producto necesita un nombre');
    return clean;
  };
  const cleanMold = m => {
    const name = str(m.name, 120);
    if (!name) throw bad('Ponle un nombre al molde');
    const isGlb = m.type === 'glb';
    if (!m.photo || (!isGlb && !m.mask)) throw bad('Falta la foto del producto');
    if (isGlb && !(m.glb && m.glb.id && /^[A-Za-z0-9_.-]{1,120}$/.test(m.glb.id))) throw bad('Falta el archivo del modelo 3D');
    const common = { info: str(m.info, 2000), price: Math.max(0, Number(m.price) || 0), active: m.active !== false };
    return isGlb
      ? { name, type: 'glb', photo: m.photo, glb: { id: m.glb.id, name: str(m.glb.name, 120), size: Number(m.glb.size) || 0 }, print: m.print || null, p: m.p || {}, refPhoto: typeof m.refPhoto === 'string' ? m.refPhoto : '', ...common }
      : { name, type: str(m.type, 20), photo: m.photo, mask: m.mask, zone: m.zone, cm: m.cm, p: m.p || {}, shots: Array.isArray(m.shots) ? m.shots.map(s => ({ photo: s.photo, mask: s.mask })) : undefined, dir: m.dir || 0, ...common };
  };

  // Precios válidos de un diseño personalizado (mismas reglas que el front: precio del molde o del ajuste,
  // producto de la categoría homónima o precio base global). Solo se acepta uno de estos valores.
  // null si no se puede determinar.
  async function customPrices(kind, st) {
    if (typeof kind !== 'string' || !kind) return null;
    const molds = await store.list('molds'), bm = await store.kvGet('basemods', {});
    let own = 0, k;
    if (kind.startsWith('m_')) { const m = molds.find(x => x.id === kind.slice(2)); if (!m) return null; own = Number(m.price) || 0; k = kindOf(m.name); }
    else { own = Number((bm[kind] || {}).price) || 0; k = kindOf(kind); }
    const cats = await store.list('categories'), prods = (await store.list('products')).filter(p => p.active !== false);
    const out = new Set();
    if (own > 0) out.add(own);
    if (k) {
      const catIds = cats.filter(c => kindOf(c.id + ' ' + c.name) === k).map(c => c.id);
      const inCat = prods.filter(p => catIds.includes(p.category)).map(p => p.price);
      if (inCat.length) out.add(Math.min(...inCat));
      for (const p of prods) { const pc = cats.find(c => c.id === p.category); if ((kindOf(p.name) || kindOf(pc && pc.name)) === k) out.add(p.price); }
    }
    if (!out.size) out.add(Number(st.customBase) || 50);
    return [...out];
  }

  // Pago con tarjeta (Stripe)
  const baseUrlOf = req => (process.env.PUBLIC_URL || ((secure ? 'https' : 'http') + '://' + req.headers.host)).replace(/\/+$/, '');
  const tokenOk = (o, t) => typeof t === 'string' && typeof o.payToken === 'string' && t.length === o.payToken.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(o.payToken));
  const cap = w => String(w || '').replace(/^./, c => c.toUpperCase()).replace('Amex', 'American Express');

  async function startPayment(order, req) {
    const sess = await stripe.createSession(order, { baseUrl: baseUrlOf(req), attempt: (order.payAttempts || 0) + 1 });
    await store.lock(async () => { const cur = await store.get('orders', order.id); if (!cur) return; cur.stripeSession = sess.id; cur.payAttempts = (cur.payAttempts || 0) + 1; await store.put('orders', cur.id, cur); });
    return sess;
  }
  // Cancela un pedido impago y repone stock (invocar dentro de store.lock)
  async function cancelUnpaidLocked(o, reason) {
    if (!o || o.paid || o.status === 'Cancelado') return false;
    if (!o.restocked) { for (const it of o.items) { if (!it.productId) continue; const p = await store.get('products', it.productId); if (p) { p.stock += it.qty; await store.put('products', p.id, p); } } o.restocked = true; }
    o.status = 'Cancelado'; o.cancelReason = reason; await store.put('orders', o.id, o); return true;
  }
  function notifyNewOrder(order) {
    getSettings().then(async st => {
      sendSafe(order.customer.email, orderMail(order, st));
      const own = (await store.kvGet('settings', {})).email;
      if (own && own !== order.customer.email) sendSafe(own, { subject: `Nuevo pedido #${order.number} — ${mxn(order.total)}${order.paid ? ' (pagado con tarjeta)' : ''}`, text: `Nuevo pedido #${order.number} de ${order.customer.name} (${order.customer.phone}).\nTotal: ${mxn(order.total)} · Pago: ${order.payment}${order.paid ? ' (ya pagado)' : ''}\nRevísalo en el panel de administración.`, html: mailLayout(st, 'Nuevo pedido #' + order.number, `<p><b>${escH(order.customer.name)}</b> · ${escH(order.customer.phone)}</p><p>Total: <b>${escH(mxn(order.total))}</b> · Pago: ${escH(order.payment)}${order.paid ? ' · <b>pagado ✓</b>' : ''}</p><p>Revísalo en el panel de administración.</p>`) });
    }).catch(e => console.error('Correo de pedido:', e.message));
  }
  // Marca el pedido como pagado solo si Stripe confirma el pago y el importe coincide
  async function settlePaid(orderId, sess) {
    let done = null;
    await store.lock(async () => {
      const o = await store.get('orders', orderId); if (!o || !o.online || o.paid) return;
      if (!sess || sess.payment_status !== 'paid') return;
      if (String(sess.currency).toLowerCase() !== 'mxn' || Number(sess.amount_total) !== Math.round(o.total * 100)) { console.error('Stripe: el monto no coincide con el pedido', o.number); return; }
      const pi = sess.payment_intent && typeof sess.payment_intent === 'object' ? sess.payment_intent : null, card = pi && pi.payment_method && pi.payment_method.card;
      o.paid = true; o.paidAt = new Date().toISOString(); o.stripePI = pi ? pi.id : (sess.payment_intent || '');
      if (card) o.paymentInfo = { brand: cap(card.brand), last4: String(card.last4 || '').replace(/\D/g, '').slice(-4) };
      if (o.status === 'Cancelado') { o.paidAfterCancel = true; console.error('⚠ El pedido #' + o.number + ' se pagó después de cancelarse: reembolsa en Stripe.'); }
      else if (o.status === 'Pendiente') o.status = 'En proceso';
      await store.put('orders', o.id, o); done = o;
    });
    if (done && !done.paidAfterCancel) notifyNewOrder(done);
    return !!done;
  }

  // Respuestas
  const send = (res, status, obj, headers) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(headers || {}) }); res.end(JSON.stringify(obj)); };
  const readBody = (req, limit) => new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { reject(bad('El archivo o los datos son demasiado grandes', 413)); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
  const readJson = async (req, limit = 15e6) => {
    const buf = await readBody(req, limit);
    if (!buf.length) return {};
    try { return JSON.parse(buf.toString('utf8')); } catch { throw bad('JSON no válido'); }
  };

  const delModel = async id => {
    await store.fileDel('model-' + id);
    const bl = await store.kvGet('modelblob:' + id, null);
    if (bl) { await store.kvDel('modelblob:' + id); await blob.remove(bl.url); }
  };

  // Principal
  async function handle(req, res, pathname) {
    if (!pathname.startsWith('/api/')) return false;
    const method = req.method, parts = pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent);
    const [a, b, c] = parts;
    const ip = clientIp(req);
    const session = auth.readSession(req, secret);
    const isAdmin = session.a === true && session.av === admin.ver;
    let me = null, meLoaded = false;
    const getMe = async () => { if (!meLoaded) { meLoaded = true; me = session.u ? ((await store.get('users', session.u)) || null) : null; } return me; };
    const needAdmin = () => { if (!isAdmin) throw bad('Necesitas iniciar sesión como administrador', 401); };
    const needUser = async () => { const u = await getMe(); if (!u) throw bad('Inicia sesión para continuar', 401); return u; };
    const setSession = (patch) => { const s = { ...(isAdmin ? { a: true, av: admin.ver } : {}), ...(session.u ? { u: session.u } : {}), ...patch }; Object.keys(s).forEach(k => s[k] == null && delete s[k]); return { 'Set-Cookie': auth.cookieHeader(secret, s, secure) }; };

    // CSRF: si el request trae Origin, debe coincidir con el host
    if (method !== 'GET' && method !== 'HEAD' && req.headers.origin) {
      let oh = ''; try { oh = new URL(req.headers.origin).host; } catch { }
      if (oh !== req.headers.host) { send(res, 403, { error: 'Origen no permitido' }); return true; }
    }

    try {
      // Salud
      if (a === 'health') { send(res, 200, { ok: true, store: store.kind }); return true; }

      // Verificación por correo (verify.js)
      if (a === 'verify') {
        return await verify.handle(req, res, pathname, {
          store,
          ip: clientIp,
          userExists: async email => !!(await findUserByEmail(email)),
          canSend: async (rq, email, purpose) => purpose !== 'change' || (!!me || !!(await getMe())) && me.email === email
        });
      }

      // Archivos
      if (a === 'files' && b && method === 'GET') {
        if (!media.FILE_URL.test('/api/files/' + b)) throw bad('No encontrado', 404);
        const f = await store.fileGet(b); if (!f) throw bad('No encontrado', 404);
        res.writeHead(200, { 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" });
        res.end(f.data); return true;
      }
      // Vercel Blob: upload directo de modelos .glb
      if (a === 'blob' && b === 'status' && method === 'GET') { send(res, 200, { enabled: blob.enabled() }); return true; }
      if (a === 'blob' && b === 'upload' && method === 'POST') {
        if (!blob.enabled()) throw bad('Vercel Blob no está activado', 501);
        const body = await readJson(req, 1e5);
        if (body && body.type === 'blob.generate-client-token') needAdmin(); // el callback «upload-completed» lo envía Vercel sin cookie; el SDK verifica su firma
        try { send(res, 200, await blob.handleUpload(req, body)); } catch (e) { throw bad(e.message || 'No se pudo preparar la subida', 400); }
        return true;
      }
      if (a === 'models' && b && c === 'blob' && method === 'POST') {
        needAdmin();
        if (!/^[A-Za-z0-9_.-]{1,120}$/.test(b)) throw bad('Id no válido');
        const url = (await readJson(req, 1e4)).url;
        const size = await blob.verifyGlb(url).catch(e => { throw bad(e.message, e.status || 400); });
        const old = await store.kvGet('modelblob:' + b, null);
        await store.kvSet('modelblob:' + b, { url, size });
        await store.fileDel('model-' + b);
        if (old && old.url !== url) await blob.remove(old.url);
        send(res, 200, { ok: true, size }); return true;
      }
      if (a === 'models' && b) {
        if (!/^[A-Za-z0-9_.-]{1,120}$/.test(b)) throw bad('Id no válido');
        const key = 'model-' + b;
        if (method === 'GET' || method === 'HEAD') {
          const bl = await store.kvGet('modelblob:' + b, null); // modelo en Blob: redirect (evita el límite de 4.5 MB por request)
          if (bl && blob.validUrl(bl.url)) { res.writeHead(302, { Location: bl.url, 'Cache-Control': 'no-cache' }); res.end(); return true; }
          const f = await store.fileGet(key); if (!f) { res.writeHead(404, { 'Cache-Control': 'no-store' }); res.end(); return true; }
          const etag = '"' + crypto.createHash('md5').update(f.data).digest('hex') + '"';
          if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag }); res.end(); return true; }
          res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Content-Length': f.data.length, 'Cache-Control': 'no-cache', ETag: etag, 'X-Content-Type-Options': 'nosniff' });
          res.end(method === 'HEAD' ? undefined : f.data); return true;
        }
        if (method === 'PUT') {
          needAdmin();
          const maxMb = Number(process.env.MAX_MODEL_MB) || (process.env.VERCEL ? 4 : 40); // límite de body en Vercel: 4.5 MB
          const buf = await readBody(req, maxMb * 1048576).catch(e => { throw e.status === 413 ? bad('El modelo pesa demasiado (máximo ' + maxMb + ' MB). Reduce los polígonos o las texturas en Blender.', 413) : e; });
          if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546C67) throw bad('El archivo no es un modelo .glb válido');
          await store.filePut(key, 'model/gltf-binary', buf);
          const old = await store.kvGet('modelblob:' + b, null); if (old) { await store.kvDel('modelblob:' + b); await blob.remove(old.url); }
          send(res, 200, { ok: true, size: buf.length }); return true;
        }
        if (method === 'DELETE') { needAdmin(); await delModel(b); send(res, 200, { ok: true }); return true; }
      }

      // Ajustes
      if (a === 'settings') {
        if (method === 'GET') { send(res, 200, publicSettings(await getSettings(), isAdmin)); return true; }
        if (method === 'PUT') {
          needAdmin();
          const body = await readJson(req); const patch = {}; let headers;
          for (const k of Object.keys(body)) if (!PRIVATE_SETTINGS.includes(k)) patch[k] = body[k];
          await media.externalize(store, patch);
          if (JSON.stringify(patch).length > 4e6) throw bad('Los ajustes son demasiado grandes. Usa imágenes más ligeras.');
          await store.kvSet('settings', { ...(await store.kvGet('settings', {})), ...patch });
          const newUser = str(body.adminUser, 60), newPass = typeof body.adminPass === 'string' ? body.adminPass : '';
          if (newPass && newPass.length < 8) throw bad('La contraseña del administrador debe tener mínimo 8 caracteres');
          if ((newUser && newUser !== admin.user) || newPass) {
            admin = { user: newUser || admin.user, hash: newPass ? auth.hashPassword(newPass) : admin.hash, ver: crypto.randomBytes(4).toString('hex') };
            await store.kvSet('admin', admin);
            headers = { 'Set-Cookie': auth.cookieHeader(secret, { ...(session.u ? { u: session.u } : {}), a: true, av: admin.ver }, secure) };
          }
          send(res, 200, { ok: true }, headers); return true;
        }
      }

      // Categorías
      if (a === 'categories') {
        if (method === 'GET' && !b) { send(res, 200, await listDocs('categories')); return true; }
        if (method === 'PUT' || method === 'POST') {
          needAdmin(); const body = await readJson(req);
          const name = str(body.name, 80); if (!name) throw bad('Escribe un nombre');
          const id = b || (method === 'PUT' && body.id) || '';
          await media.externalize(store, body);
          const cleanSubs = v => { const seen = new Set(); return (Array.isArray(v) ? v : []).map(x => ({ id: str(x && x.id, 40) || uid(), name: str(x && x.name, 60), image: (x && typeof x.image === 'string' && /^(\/api\/files\/|data:image\/)/.test(x.image) && x.image.length <= 2000) ? x.image : '' })).filter(x => x.name && !seen.has(x.id) && seen.add(x.id)).slice(0, 40); };
          if (id) {
            const cur = await store.get('categories', id); if (!cur) throw bad('Categoría no encontrada', 404);
            await store.put('categories', id, { ...cur, name, subs: body.subs !== undefined ? cleanSubs(body.subs) : (cur.subs || []), emoji: str(body.emoji, 16) || cur.emoji, image: body.image !== undefined ? (typeof body.image === 'string' ? body.image : '') : (cur.image || '') });
          } else { const nid = uid(); await store.put('categories', nid, { id: nid, name, subs: cleanSubs(body.subs), emoji: str(body.emoji, 16) || '🐾', image: typeof body.image === 'string' ? body.image : '' }); }
          send(res, 200, { ok: true }); return true;
        }
        if (method === 'DELETE' && b) {
          needAdmin();
          const used = (await store.list('products')).filter(p => p.category === b).length;
          if (used) throw bad(`Hay ${used} producto(s) en esta categoría. Muévelos o elimínalos primero.`);
          await store.del('categories', b); send(res, 200, { ok: true }); return true;
        }
      }

      // Productos
      if (a === 'products') {
        if (method === 'GET' && !b) { const l = await listDocs('products'); send(res, 200, isAdmin ? l : l.filter(p => p.active !== false)); return true; }
        if (method === 'GET' && b) { const p = await store.get('products', b); send(res, 200, p && (isAdmin || p.active !== false) ? p : null); return true; }
        if (method === 'POST' || (method === 'PUT' && b)) {
          needAdmin(); const body = await readJson(req); const clean = cleanProduct(body);
          await media.externalize(store, clean);
          if (b) { const cur = await store.get('products', b); if (!cur) throw bad('Producto no encontrado', 404); await store.put('products', b, { ...cur, ...clean }); }
          else { const id = uid(); await store.put('products', id, { id, created: new Date().toISOString(), ...clean }); }
          send(res, 200, { ok: true }); return true;
        }
        if (method === 'DELETE' && b) {
          needAdmin(); const p = await store.get('products', b); await store.del('products', b);
          for (const m of (p && p.models) || []) await delModel(m.id);
          send(res, 200, { ok: true }); return true;
        }
      }

      // Pedidos
      if (a === 'orders') {
        if (method === 'GET' && b === 'mine') { const u = await needUser(); send(res, 200, (await listDocs('orders')).filter(o => o.userId === u.id)); return true; }
        if (method === 'GET' && !b) { needAdmin(); send(res, 200, await listDocs('orders')); return true; }
        if (method === 'POST' && !b) {
          if (!(await rl.take('order|' + ip, 600e3, 12))) throw bad('Demasiados pedidos seguidos. Intenta en unos minutos.', 429);
          const o = await readJson(req, 25e6); const u = await getMe();
          const order = await store.lock(() => createOrder(o, u));
          if (order.online) { // tarjeta: redirect a Stripe Checkout; el correo de confirmación se envía al confirmarse el pago
            try { const sess = await startPayment(order, req); send(res, 200, { ...order, checkoutUrl: sess.url }); }
            catch (e) { console.error('No se pudo crear la sesión de pago:', e.message); await store.lock(async () => cancelUnpaidLocked(await store.get('orders', order.id), 'No se pudo iniciar el pago')); throw bad('No pudimos iniciar el pago con tarjeta. Inténtalo de nuevo o elige otro método de pago.', 502); }
            return true;
          }
          send(res, 200, order);
          notifyNewOrder(order);
          return true;
        }
        if (method === 'PUT' && b && c === 'status') {
          needAdmin(); const { status } = await readJson(req);
          if (!STATUSES.includes(status)) throw bad('Estado no válido');
          let notify = null, closeSess = null;
          await store.lock(async () => {
            const o = await store.get('orders', b); if (!o) return;
            if (o.status !== status) notify = o;
            if (status === 'Cancelado' && o.online && !o.paid && o.stripeSession) closeSess = o.stripeSession;
            if (status === 'Cancelado' && !o.restocked) {
              for (const it of o.items) { if (!it.productId) continue; const p = await store.get('products', it.productId); if (p) { p.stock += it.qty; await store.put('products', p.id, p); } }
              o.restocked = true;
            }
            o.status = status; await store.put('orders', b, o);
          });
          send(res, 200, { ok: true });
          if (closeSess && stripe.enabled()) stripe.expireSession(closeSess).catch(() => { });
          if (notify) getSettings().then(st => sendSafe(notify.customer.email, statusMail(notify, status, st))).catch(e => console.error('Correo de estado:', e.message));
          return true;
        }
        if (method === 'DELETE' && b) { needAdmin(); await store.del('orders', b); send(res, 200, { ok: true }); return true; }
      }

      // Pago con tarjeta (Stripe)
      if (a === 'stripe' && b === 'webhook' && method === 'POST') {
        const raw = await readBody(req, 1e6);
        const ev = stripe.verifyWebhook(raw, req.headers['stripe-signature']);
        if (!ev) { send(res, 400, { error: 'Firma no válida' }); return true; }
        const obj = (ev.data && ev.data.object) || {}, oid = String((obj.metadata && obj.metadata.order_id) || obj.client_reference_id || '');
        if (/^[a-z0-9]{6,40}$/.test(oid)) {
          if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') await settlePaid(oid, await stripe.getSession(obj.id));
          else if (ev.type === 'checkout.session.expired' || ev.type === 'checkout.session.async_payment_failed')
            await store.lock(async () => { const o = await store.get('orders', oid); if (o && o.online && !o.paid && o.stripeSession === obj.id) await cancelUnpaidLocked(o, 'Pago no completado'); });
        }
        send(res, 200, { received: true }); return true;
      }
      if (a === 'pay' && (b === 'status' || b === 'retry')) {
        if (!(await rl.take('pay|' + ip, 60e3, 60))) throw bad('Demasiadas consultas. Espera un momento.', 429);
        const q = b === 'status' ? new URL(req.url, 'http://x').searchParams : null;
        const body = b === 'retry' && method === 'POST' ? await readJson(req, 5e3) : {};
        const oid = String(q ? q.get('o') : body.o || ''), tok = String(q ? q.get('t') : body.t || '');
        let o = await store.get('orders', oid);
        if (!o || !o.online || !tokenOk(o, tok)) throw bad('No encontramos ese pedido', 404);
        if (!o.paid && o.status !== 'Cancelado' && o.stripeSession && stripe.enabled()) { // reconciliación por si el webhook se retrasó
          try { await settlePaid(o.id, await stripe.getSession(o.stripeSession)); o = await store.get('orders', oid); } catch (e) { console.error('Stripe:', e.message); }
        }
        if (b === 'status') { send(res, 200, { number: o.number, total: o.total, paid: !!o.paid, cancelled: o.status === 'Cancelado' }); return true; }
        if (method !== 'POST') throw bad('Método no permitido', 405);
        if (o.paid) { send(res, 200, { paid: true }); return true; }
        if (o.status === 'Cancelado') throw bad('Este pedido se canceló por falta de pago. Haz un pedido nuevo.', 409);
        if (!(await rl.take('payretry|' + oid, 600e3, 6))) throw bad('Demasiados intentos. Espera unos minutos.', 429);
        if (o.stripeSession && stripe.enabled()) await stripe.expireSession(o.stripeSession).catch(() => { }); // expira la sesión de Stripe para evitar pagos duplicados
        const sess = await startPayment(o, req);
        send(res, 200, { checkoutUrl: sess.url }); return true;
      }

      // Mensajes de contacto
      if (a === 'messages') {
        if (method === 'POST' && !b) {
          if (!(await rl.take('msg|' + ip, 600e3, 6))) throw bad('Enviaste varios mensajes seguidos. Intenta en unos minutos.', 429);
          const m = await readJson(req, 50e3);
          const name = str(m.name, 100), email = str(m.email, 120), text = str(m.text, 5000);
          if (!name || !text) throw bad('Completa tu nombre y tu mensaje');
          if (!emailOk(email)) throw bad('Escribe un correo válido');
          const id = uid(); await store.put('messages', id, { id, date: new Date().toISOString(), read: false, name, email, text });
          send(res, 200, { ok: true }); return true;
        }
        if (method === 'GET' && !b) { needAdmin(); send(res, 200, await listDocs('messages')); return true; }
        if (method === 'PUT' && b && c === 'read') { needAdmin(); const { read } = await readJson(req); const m = await store.get('messages', b); if (m) { m.read = !!read; await store.put('messages', b, m); } send(res, 200, { ok: true }); return true; }
        if (method === 'DELETE' && b) { needAdmin(); await store.del('messages', b); send(res, 200, { ok: true }); return true; }
      }

      // Moldes 3D
      if (a === 'molds') {
        if (method === 'GET') { const l = await listDocs('molds'); send(res, 200, isAdmin ? l : l.filter(m => m.active !== false)); return true; }
        if (method === 'POST' || (method === 'PUT' && b)) {
          needAdmin(); const body = await readJson(req, 25e6); const clean = cleanMold(body);
          await media.externalize(store, clean);
          const id = b || (body.id && String(body.id) !== 'draft' ? String(body.id) : '');
          if (id) { const cur = await store.get('molds', id); await store.put('molds', id, cur ? { ...cur, ...clean, id } : { ...clean, id, created: new Date().toISOString() }); }
          else { const nid = uid(); await store.put('molds', nid, { ...clean, id: nid, created: new Date().toISOString() }); }
          send(res, 200, { ok: true }); return true;
        }
        if (method === 'DELETE' && b) {
          needAdmin(); const m = await store.get('molds', b); await store.del('molds', b);
          if (m && m.glb) await delModel(m.glb.id);
          send(res, 200, { ok: true }); return true;
        }
      }
      if (a === 'basemods') {
        if (method === 'GET') { send(res, 200, await store.kvGet('basemods', {})); return true; }
        if (method === 'PUT' && b) {
          needAdmin(); const patch = await readJson(req, 25e6); await media.externalize(store, patch);
          const o = await store.kvGet('basemods', {}); o[b] = { ...(o[b] || {}), ...patch }; await store.kvSet('basemods', o); send(res, 200, { ok: true }); return true;
        }
      }
      if (a === 'moldorder') {
        if (method === 'GET') { send(res, 200, await store.kvGet('moldorder', [])); return true; }
        if (method === 'PUT') { needAdmin(); const { ids } = await readJson(req); await store.kvSet('moldorder', (Array.isArray(ids) ? ids : []).map(x => String(x)).slice(0, 500)); send(res, 200, { ok: true }); return true; }
      }

      // Clientes
      if (a === 'auth') return await authRoutes(req, res, method, b, ip, session, { getMe, needUser, setSession, isAdmin });

      // Administrador
      if (a === 'admin') {
        if (b === 'login' && method === 'POST') {
          if (!(await rl.take('adm|' + ip, 900e3, 6))) throw bad('Demasiados intentos. Espera unos minutos.', 429);
          const { user, password } = await readJson(req, 10e3);
          const okUser = crypto.timingSafeEqual(crypto.createHash('sha256').update(String(user || '')).digest(), crypto.createHash('sha256').update(admin.user).digest());
          if (!(auth.checkPassword(password, admin.hash) && okUser)) { await new Promise(r => setTimeout(r, 600)); throw bad('Usuario o contraseña incorrectos', 401); }
          await rl.clear('adm|' + ip);
          send(res, 200, { ok: true }, { 'Set-Cookie': auth.cookieHeader(secret, { ...(session.u ? { u: session.u } : {}), a: true, av: admin.ver }, secure) }); return true;
        }
        if (b === 'logout' && method === 'POST') { send(res, 200, { ok: true }, { 'Set-Cookie': auth.cookieHeader(secret, { ...(session.u ? { u: session.u } : {}) }, secure) }); return true; }
        if (b === 'me') { send(res, 200, { admin: isAdmin }); return true; }
        if (b === 'export' && method === 'GET') { needAdmin(); send(res, 200, await exportAll()); return true; }
        if (b === 'import' && method === 'POST') { needAdmin(); await importAll(await readJson(req, 250e6)); send(res, 200, { ok: true }); return true; }
      }
    } catch (e) {
      if (e && e.status) { send(res, e.status, { error: e.message }); return true; }
      console.error('Error en', method, pathname, e); send(res, 500, { error: 'Error del servidor' }); return true;
    }
    send(res, 404, { error: 'No encontrado' }); return true;
  }

  // Crear pedido (precios y stock se calculan aquí)
  async function createOrder(o, user) {
    if (!o || !Array.isArray(o.items) || !o.items.length || o.items.length > 60) throw bad('Tu carrito está vacío');
    const st = await getSettings();
    const payKey = PAY_KEY[o.payment];
    if (!payKey || (st.payOn && st.payOn[payKey] === false)) throw bad('Ese método de pago no está disponible');
    const cu = o.customer || {};
    const customer = { name: str(cu.name, 120), address: str(cu.address, 300), dept: str(cu.dept, 80), muni: str(cu.muni, 120), phone: str(cu.phone, 40), email: str(cu.email, 120) };
    if (!customer.name || !customer.address || !customer.phone || !emailOk(customer.email)) throw bad('Completa tus datos de envío (nombre, dirección, teléfono y un correo válido)');
    if (payKey === 'card' && !stripe.enabled()) throw bad('El pago con tarjeta no está disponible por ahora. Elige otro método de pago.');

    const products = new Map((await store.list('products')).map(p => [p.id, p]));
    let subtotal = 0; const items = [], want = new Map();
    for (const it of o.items) {
      const qty = Math.floor(Number(it.qty));
      if (!(qty >= 1 && qty <= 99)) throw bad('Cantidad no válida');
      if (it.custom) {
        let price = Math.round(Number(it.price) * 100) / 100;
        // Hoja de stickers: precio calculado en servidor = elementos × precio unitario
        const dz = it.design && typeof it.design === 'object' ? it.design : null;
        if (dz && dz.kind === 'sticker' && dz.o && dz.o.modo === 'hoja' && Array.isArray(dz.layers)) {
          const unit = Number(st.stickerPrice) > 0 ? Number(st.stickerPrice) : 5, n = dz.layers.length;
          if (!(n >= 1 && n <= 300)) throw bad('La hoja de stickers no es válida. Vuelve a agregarla al carrito.');
          price = Math.round(n * unit * 100) / 100;
          dz.sheet = { ...(dz.sheet && typeof dz.sheet === 'object' ? dz.sheet : {}), count: n, unit };
        }
        else if (dz && typeof dz.kind === 'string') {
          const ok = await customPrices(dz.kind, st);
          if (ok && !ok.some(v => Math.abs(v - price) < 0.005)) throw bad('El precio de "' + str(it.name, 80) + '" cambió. Quítalo del carrito y vuelve a agregarlo.');
        }
        if (!(price >= 1 && price <= 20000)) throw bad('Precio de diseño no válido. Vuelve a agregarlo al carrito.');
        subtotal += price * qty;
        items.push({ custom: true, name: str(it.name, 200), price, qty, image: typeof it.image === 'string' ? it.image : '', note: str(it.note, 1000), design: it.design && typeof it.design === 'object' ? it.design : null });
      } else {
        const p = products.get(String(it.productId));
        if (!p || p.active === false) throw bad(`"${str(it.name, 80)}" ya no está disponible`);
        want.set(p.id, (want.get(p.id) || 0) + qty);
        if (p.stock < want.get(p.id)) throw bad(`Solo quedan ${p.stock} unidad(es) de "${p.name}"`);
        subtotal += p.price * qty;
        items.push({ productId: p.id, name: p.name, price: p.price, qty });
      }
    }
    await media.externalize(store, items);
    for (const [id, q] of want) { const p = products.get(id); p.stock -= q; await store.put('products', id, p); }
    const shipping = st.freeFrom > 0 && subtotal >= st.freeFrom ? 0 : Number(st.shipping) || 0;
    const order = {
      id: uid(), number: await nextOrderSeq(), date: new Date().toISOString(), status: 'Pendiente',
      userId: user ? user.id : '', customer, payment: o.payment, paymentInfo: null,
      ...(payKey === 'card' ? { online: true, paid: false, payToken: crypto.randomBytes(16).toString('hex') } : {}),
      items, subtotal, shipping, total: subtotal + shipping
    };
    await store.put('orders', order.id, order);
    return order;
  }

  // Cuentas de clientes
  async function authRoutes(req, res, method, action, ip, session, h) {
    const sessionFor = u => h.setSession({ u: u ? u.id : null });
    if (action === 'me' && method === 'GET') {
      const u = await h.getMe(); send(res, 200, { user: u ? pubUser(u) : null, hasRecovery: !!(u && u.rc), admin: h.isAdmin }); return true;
    }
    if (method !== 'POST') throw bad('Método no permitido', 405);
    const logout = () => send(res, 200, { ok: true }, h.setSession({ u: null }));
    if (action === 'logout') { logout(); return true; }
    const b = await readJson(req, 20e3);
    const email = str(b.email, 120).toLowerCase();

    if (action === 'register') {
      if (!(await rl.take('reg|' + ip, 3600e3, 10))) throw bad('Demasiados registros desde esta conexión. Intenta más tarde.', 429);
      const name = str(b.name, 100), pw = String(b.password || '');
      if (!name || !emailOk(email) || pw.length < 8 || pw.length > 200) throw bad('Completa los datos (contraseña mínimo 8 caracteres)');
      return await store.lock(async () => {
        if (await findUserByEmail(email)) throw bad('Ese correo ya está registrado', 409);
        const code = newRecCode(), u = { id: uid(), name, email, pass: auth.hashPassword(pw), rc: sha256(normCode(code)), created: new Date().toISOString() };
        await store.put('users', u.id, u);
        send(res, 200, { ...pubUser(u), recovery: code }, h.setSession({ u: u.id })); return true;
      });
    }
    if (action === 'login') {
      const key = 'login|' + ip + '|' + email;
      if (!(await rl.take(key, 900e3, 8))) throw bad('Demasiados intentos. Espera unos minutos.', 429);
      const u = await findUserByEmail(email);
      if (!u || !auth.checkPassword(b.password, u.pass)) { await new Promise(r => setTimeout(r, 500)); throw bad('Correo o contraseña incorrectos', 401); }
      await rl.clear(key); send(res, 200, pubUser(u), h.setSession({ u: u.id })); return true;
    }
    if (action === 'recover') {
      if (!(await rl.take('rec|' + ip, 900e3, 8)) || !(await rl.take('rec|' + email, 3600e3, 10))) throw bad('Demasiados intentos. Espera unos minutos.', 429);
      const pw = String(b.password || ''); if (pw.length < 8) throw bad('La contraseña nueva debe tener mínimo 8 caracteres');
      const u = await findUserByEmail(email);
      if (!u || !u.rc || u.rc !== sha256(normCode(b.code))) { await new Promise(r => setTimeout(r, 500)); throw bad('El correo o el código de recuperación no coinciden', 401); }
      const fresh = newRecCode(); u.pass = auth.hashPassword(pw); u.rc = sha256(normCode(fresh)); await store.put('users', u.id, u);
      send(res, 200, { ...pubUser(u), recovery: fresh }, h.setSession({ u: u.id })); return true;
    }
    if (action === 'reset') {
      const pw = String(b.password || ''); if (pw.length < 8) throw bad('La contraseña nueva debe tener mínimo 8 caracteres');
      if (!(await verify.useTicket(store, email, 'reset', b.ticket))) throw bad('ticket', 400);
      const u = await findUserByEmail(email); if (!u) throw bad('No encontramos una cuenta con ese correo', 404);
      const fresh = newRecCode(); u.pass = auth.hashPassword(pw); u.rc = sha256(normCode(fresh)); await store.put('users', u.id, u);
      send(res, 200, { ...pubUser(u), recovery: fresh }, h.setSession({ u: u.id })); return true;
    }

    // Rutas que requieren sesión
    const u = await h.needUser();
    if (action === 'verify-password') {
      if (!(await rl.take('vp|' + u.id, 900e3, 10))) throw bad('Demasiados intentos. Espera unos minutos.', 429);
      send(res, 200, { ok: auth.checkPassword(b.password, u.pass) }); return true;
    }
    if (action === 'change-password') {
      if (!(await rl.take('cp|' + u.id, 900e3, 8))) throw bad('Demasiados intentos. Espera unos minutos.', 429);
      const next = String(b.next || ''); if (next.length < 8) throw bad('La contraseña nueva debe tener mínimo 8 caracteres');
      if (!auth.checkPassword(b.current, u.pass)) throw bad('La contraseña actual no es correcta', 401);
      u.pass = auth.hashPassword(next); await store.put('users', u.id, u); send(res, 200, { ok: true }); return true;
    }
    if (action === 'set-password') {
      const next = String(b.password || ''); if (next.length < 8) throw bad('La contraseña nueva debe tener mínimo 8 caracteres');
      if (!(await verify.useTicket(store, u.email, 'change', b.ticket))) throw bad('ticket', 400);
      u.pass = auth.hashPassword(next); await store.put('users', u.id, u); send(res, 200, { ok: true }); return true;
    }
    if (action === 'recovery-code') {
      if (!(await rl.take('rc|' + u.id, 900e3, 8))) throw bad('Demasiados intentos. Espera unos minutos.', 429);
      if (!auth.checkPassword(b.password, u.pass)) throw bad('La contraseña no es correcta', 401);
      const code = newRecCode(); u.rc = sha256(normCode(code)); await store.put('users', u.id, u); send(res, 200, { code }); return true;
    }
    if (action === 'recovery-code-verified') {
      if (!(await verify.useTicket(store, u.email, 'change', b.ticket))) throw bad('ticket', 400);
      const code = newRecCode(); u.rc = sha256(normCode(code)); await store.put('users', u.id, u); send(res, 200, { code }); return true;
    }
    throw bad('No encontrado', 404);
  }

  // Respaldo completo
  async function exportAll() {
    const out = { version: 2, exported: new Date().toISOString() };
    out.settings = { ...(await store.kvGet('settings', {})), orderSeq: await store.kvGet('orderSeq', 1000) };
    for (const c of COLLS) out[c] = await listDocs(c);
    out.basemods = await store.kvGet('basemods', {}); out.moldorder = await store.kvGet('moldorder', []);
    await media.inline(store, out);
    out.models = {};
    const ids = new Set();
    out.molds.forEach(m => m.glb && ids.add(m.glb.id)); out.products.forEach(p => (p.models || []).forEach(m => ids.add(m.id)));
    out.modelUrls = {}; // modelos en Blob: se respalda la URL, no el archivo
    for (const id of ids) {
      const bl = await store.kvGet('modelblob:' + id, null); if (bl) { out.modelUrls[id] = bl.url; continue; }
      const f = await store.fileGet('model-' + id); if (f) out.models[id] = Buffer.from(f.data).toString('base64');
    }
    return out;
  }
  async function importAll(obj) {
    if (!obj || typeof obj !== 'object') throw bad('Archivo no válido');
    await media.externalize(store, obj);
    if (obj.settings && typeof obj.settings === 'object') {
      const s = { ...obj.settings }; const seq = Number(s.orderSeq);
      PRIVATE_SETTINGS.forEach(k => delete s[k]); // las credenciales de admin se excluyen del backup (se gestionan con ADMIN_PASSWORD)
      await store.kvSet('settings', s);
      if (seq > 0) await store.kvSet('orderSeq', Math.max(seq, await store.kvGet('orderSeq', 0)));
    }
    for (const c of COLLS) {
      if (!Array.isArray(obj[c])) continue;
      let list = obj[c].filter(x => x && typeof x === 'object');
      if (NEWEST_FIRST.has(c)) list = list.slice().reverse();
      await store.clear(c);
      for (const d of list) {
        const id = String(d.id || uid());
        if (c === 'users') { // backups antiguos traen «pass» en claro: se rehashea al importar
          const email = str(d.email, 120).toLowerCase(); if (!emailOk(email)) continue;
          const u = { id, name: str(d.name, 100), email, pass: d.pass && String(d.pass).startsWith('s1$') ? d.pass : auth.hashPassword(String(d.pass || crypto.randomBytes(9).toString('hex'))), rc: d.rc || '', created: d.created || new Date().toISOString() };
          await store.put(c, id, u);
        } else await store.put(c, id, { ...d, id });
      }
    }
    if (obj.basemods && typeof obj.basemods === 'object') await store.kvSet('basemods', obj.basemods);
    if (Array.isArray(obj.moldorder)) await store.kvSet('moldorder', obj.moldorder.map(String));
    if (obj.modelUrls && typeof obj.modelUrls === 'object') for (const [id, url] of Object.entries(obj.modelUrls)) {
      if (/^[A-Za-z0-9_.-]{1,120}$/.test(id) && blob.validUrl(url)) await store.kvSet('modelblob:' + id, { url });
    }
    if (obj.models && typeof obj.models === 'object') for (const [id, b64] of Object.entries(obj.models)) {
      if (!/^[A-Za-z0-9_.-]{1,120}$/.test(id)) continue;
      const buf = Buffer.from(String(b64), 'base64'); if (buf.length > 20 && buf.readUInt32LE(0) === 0x46546C67) await store.filePut('model-' + id, 'model/gltf-binary', buf);
    }
  }

  return { handle };
}
module.exports = { create, drain };