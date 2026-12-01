// Stripe Checkout (página de pago hospedada por Stripe). Sin dependencias, vía REST.
// Los datos de tarjeta se capturan en Stripe; el servidor no los recibe ni los almacena.
// Env: STRIPE_SECRET_KEY (sk_test_… | sk_live_…) y STRIPE_WEBHOOK_SECRET (whsec_…, firma del webhook).
// Para mockear Stripe en desarrollo: STRIPE_API_BASE=http://localhost:PUERTO
const https = require('https');
const http = require('http');
const crypto = require('crypto');

const env = process.env;
const enabled = () => /^sk_(test|live)_/.test(env.STRIPE_SECRET_KEY || '');
const webhookReady = () => !!env.STRIPE_WEBHOOK_SECRET;

// Stripe espera form-encoding anidado: a[b][0]=x
function encode(obj, prefix, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v == null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => (x && typeof x === 'object') ? encode(x, `${key}[${i}]`, out) : out.push(encodeURIComponent(`${key}[${i}]`) + '=' + encodeURIComponent(x)));
    else if (typeof v === 'object') encode(v, key, out);
    else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(v));
  }
  return out;
}

function call(method, path, params, idem) {
  return new Promise((resolve, reject) => {
    const base = new URL(env.STRIPE_API_BASE || 'https://api.stripe.com');
    const body = method === 'POST' ? encode(params || {}).join('&') : '';
    const qs = method === 'GET' && params ? '?' + encode(params).join('&') : '';
    const headers = { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Stripe-Version': '2024-06-20' };
    if (method === 'POST') { headers['Content-Type'] = 'application/x-www-form-urlencoded'; headers['Content-Length'] = Buffer.byteLength(body); if (idem) headers['Idempotency-Key'] = idem; }
    const lib = base.protocol === 'http:' ? http : https;
    const req = lib.request({ method, hostname: base.hostname, port: base.port || undefined, path: path + qs, headers, timeout: 20000 }, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => {
        let j = {}; try { j = JSON.parse(d); } catch { }
        if (res.statusCode >= 200 && res.statusCode < 300) return resolve(j);
        const e = new Error('Stripe ' + res.statusCode + ': ' + ((j.error && j.error.message) || d.slice(0, 160))); e.status = res.statusCode; reject(e);
      });
    });
    req.on('timeout', () => req.destroy(new Error('Stripe: tiempo agotado')));
    req.on('error', reject); req.end(body);
  });
}

const cents = n => Math.round(Number(n) * 100);

async function createSession(order, { baseUrl, attempt = 1 }) {
  const ret = r => `${baseUrl}/#/pedido?o=${encodeURIComponent(order.id)}&t=${order.payToken}&r=${r}`;
  const lines = order.items.map(i => ({ quantity: i.qty, price_data: { currency: 'mxn', unit_amount: cents(i.price), product_data: { name: String(i.name || 'Producto').slice(0, 120) } } }));
  if (order.shipping > 0) lines.push({ quantity: 1, price_data: { currency: 'mxn', unit_amount: cents(order.shipping), product_data: { name: 'Envío' } } });
  const s = await call('POST', '/v1/checkout/sessions', {
    mode: 'payment', 'payment_method_types': ['card'], locale: 'es-419',
    success_url: ret('ok'), cancel_url: ret('cancel'),
    client_reference_id: order.id, customer_email: order.customer.email,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    metadata: { order_id: order.id, order_number: String(order.number) },
    payment_intent_data: { description: 'Pedido #' + order.number, metadata: { order_id: order.id, order_number: String(order.number) } },
    line_items: lines
  }, 'pk-' + order.id + '-' + attempt);
  return { id: s.id, url: s.url };
}

const getSession = id => call('GET', '/v1/checkout/sessions/' + encodeURIComponent(id), { expand: ['payment_intent.payment_method'] });
const expireSession = id => call('POST', '/v1/checkout/sessions/' + encodeURIComponent(id) + '/expire', {});

// Verifica Stripe-Signature (t=…,v1=…) contra el cuerpo crudo recibido
function verifyWebhook(rawBody, header, secret = env.STRIPE_WEBHOOK_SECRET, toleranceSec = 300) {
  if (!secret || !header) return null;
  const parts = String(header).split(',').map(p => p.split('='));
  const t = (parts.find(p => p[0] === 't') || [])[1], sigs = parts.filter(p => p[0] === 'v1').map(p => p[1]);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) return null;
  const want = crypto.createHmac('sha256', secret).update(t + '.').update(rawBody).digest('hex');
  const ok = sigs.some(s => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
  if (!ok) return null;
  try { return JSON.parse(rawBody.toString('utf8')); } catch { return null; }
}

module.exports = { enabled, webhookReady, createSession, getSession, expireSession, verifyWebhook };