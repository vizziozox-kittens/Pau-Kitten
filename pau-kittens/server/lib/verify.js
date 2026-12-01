// Verificación por correo (OTP de 6 dígitos). Sin dependencias.
//   POST /api/verify/send     { email, purpose }         envía el código
//   POST /api/verify/check    { email, purpose, code }   valida el código y emite un ticket
//   POST /api/verify/consume  { email, purpose, ticket } valida el ticket (el de «reset» es de un solo uso)
// purpose: «reset» (recuperación) | «change» (cambio de contraseña con sesión)
// Seguridad: código hasheado, TTL 10 min, 5 intentos, cooldown 60 s entre envíos, rate limit por correo e IP
// y comparación en tiempo constante. Códigos y tickets se persisten en kv: en serverless cada request
// puede caer en otra instancia. Si la cuenta no existe se responde igual sin enviar (evita enumeración de cuentas).
const crypto = require('crypto');
const { sendMail, mode } = require('./mailer');

const TTL = (Number(process.env.CODE_TTL_SECONDS) || 600) * 1000;
const COOLDOWN = (Number(process.env.RESEND_COOLDOWN_SECONDS) || 60) * 1000;
const MAX_TRIES = 5, MAX_PER_EMAIL_HOUR = 6, MAX_PER_IP_15MIN = 12, TICKET_TTL = 5 * 60 * 1000;
const PURPOSES = ['reset', 'change'];

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const emailOk = e => typeof e === 'string' && e.length <= 120 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(e);
const keyOf = (email, purpose) => purpose + '|' + email;
const codeKey = k => 'vcode:' + sha(k), ticketKey = t => 'vticket:' + sha(String(t));

function template(code, purpose, settings) {
  const minutes = Math.round(TTL / 60000);
  const why = purpose === 'reset' ? 'recuperar tu contraseña' : 'cambiar tu contraseña';
  const subject = `Tu código de verificación de Pau & Kittens: ${code}`;
  const text = `Hola 🐾\n\nTu código para ${why} es:\n\n    ${code}\n\nVence en ${minutes} minutos. Si tú no lo pediste, ignora este correo: tu contraseña sigue segura.\n\nNunca compartas este código con nadie.\n— Pau & Kittens`;
  const E = require('./emailLayout');
  const body = `<p style="margin:0 0 10px">Usa este código para <b>${why}</b>:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:10px 0 14px"><div style="display:inline-block;letter-spacing:10px;font-size:34px;font-weight:800;color:#ff4f9a;background:#fff1f7;border:2px dashed #ffb3d3;border-radius:16px;padding:14px 22px 14px 32px">${code}</div></td></tr></table>
<p style="margin:0 0 8px;font-size:14px;color:#6c7aa5">Vence en <b>${minutes} minutos</b>. Si tú no lo pediste, ignora este correo: tu contraseña sigue segura.</p>
<p style="margin:0 0 6px;font-size:13px;color:#6c7aa5">Nunca compartas este código con nadie.</p>`;
  const html = E.wrap(settings || {}, { title: 'Tu código de verificación', preheader: 'Código: ' + code, body });
  return { subject, text, html };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let d = '', big = false;
    req.on('data', c => { d += c; if (d.length > 4096) { big = true; req.destroy(); } });
    req.on('end', () => { if (big) return reject(new Error('big')); try { resolve(d ? JSON.parse(d) : {}); } catch { reject(new Error('json')); } });
    req.on('error', reject);
  });
}
const send = (res, status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

async function handle(req, res, pathname, ctx = {}) {
  if (!pathname.startsWith('/api/verify/')) return false;
  if (req.method !== 'POST') { send(res, 405, { error: 'method' }); return true; }
  let b; try { b = await readJson(req); } catch { send(res, 400, { error: 'json' }); return true; }
  const email = String(b.email || '').trim().toLowerCase(), purpose = String(b.purpose || '');
  if (!emailOk(email) || !PURPOSES.includes(purpose)) { send(res, 400, { error: 'invalid' }); return true; }
  const store = ctx.store, ip = (ctx.ip ? ctx.ip(req) : req.socket.remoteAddress) || '?', k = keyOf(email, purpose), ck = codeKey(k);
  const action = pathname.slice('/api/verify/'.length);

  if (action === 'send') {
    const prev = await store.kvGet(ck, null), now = Date.now();
    if (prev && now - prev.sentAt < COOLDOWN) { send(res, 429, { error: 'wait', retryAfter: Math.ceil((COOLDOWN - (now - prev.sentAt)) / 1000) }); return true; }
    if (!(await store.rateTake('vs-ip|' + ip, 15 * 60e3, MAX_PER_IP_15MIN)) || !(await store.rateTake('vs-em|' + email, 3600e3, MAX_PER_EMAIL_HOUR))) { send(res, 429, { error: 'limit', retryAfter: 600 }); return true; }
    if (ctx.canSend && !(await ctx.canSend(req, email, purpose))) { send(res, 403, { error: 'forbidden' }); return true; }
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0'), salt = crypto.randomBytes(8).toString('hex');
    if (ctx.userExists && purpose === 'reset' && !(await ctx.userExists(email))) {
      // Cuenta inexistente: no se envía, pero la respuesta es indistinguible y la verificación falla como un código inválido
      await new Promise(r => setTimeout(r, 400 + Math.random() * 500));
      await store.kvSet(ck, { hash: sha(salt + crypto.randomBytes(8).toString('hex') + email), salt, exp: now + TTL, sentAt: now, tries: 0 });
      send(res, 200, { ok: true, mode: mode(), resendIn: Math.round(COOLDOWN / 1000), expiresIn: Math.round(TTL / 1000) });
      return true;
    }
    const msg = template(code, purpose);
    try { await sendMail({ to: email, ...msg }); }
    catch (e) { console.error('✖ No se pudo enviar el correo:', e.message); send(res, 502, { error: 'mail' }); return true; }
    await store.kvSet(ck, { hash: sha(salt + code + email), salt, exp: now + TTL, sentAt: now, tries: 0 });
    send(res, 200, { ok: true, mode: mode(), resendIn: Math.round(COOLDOWN / 1000), expiresIn: Math.round(TTL / 1000) });
    return true;
  }

  if (action === 'check') {
    const code = String(b.code || '').replace(/\D/g, ''), c = await store.kvGet(ck, null);
    if (!c) { send(res, 410, { error: 'expired' }); return true; }
    if (Date.now() > c.exp) { await store.kvDel(ck); send(res, 410, { error: 'expired' }); return true; }
    if (c.tries >= MAX_TRIES) { await store.kvDel(ck); send(res, 429, { error: 'locked' }); return true; }
    if (code.length !== 6 || !same(sha(c.salt + code + email), c.hash)) {
      c.tries++; const left = MAX_TRIES - c.tries;
      if (left <= 0) { await store.kvDel(ck); send(res, 429, { error: 'locked' }); } else { await store.kvSet(ck, c); send(res, 400, { error: 'bad', left }); }
      return true;
    }
    await store.kvDel(ck);
    const ticket = crypto.randomBytes(24).toString('hex');
    await store.kvSet(ticketKey(ticket), { email, purpose, exp: Date.now() + TICKET_TTL });
    send(res, 200, { ok: true, ticket, expiresIn: Math.round(TICKET_TTL / 1000) });
    return true;
  }

  if (action === 'consume') {
    const t = b.ticket ? await store.kvGet(ticketKey(b.ticket), null) : null;
    if (!t || t.exp < Date.now() || t.email !== email || t.purpose !== purpose) { send(res, 400, { error: 'ticket' }); return true; }
    if (purpose === 'reset') await store.kvDel(ticketKey(b.ticket));
    send(res, 200, { ok: true });
    return true;
  }
  send(res, 404, { error: 'notfound' });
  return true;
}
async function useTicket(store, email, purpose, ticket) {
  if (!ticket) return false;
  const key = ticketKey(ticket), t = await store.kvGet(key, null);
  if (!t || t.exp < Date.now() || t.email !== String(email).trim().toLowerCase() || t.purpose !== purpose) return false;
  await store.kvDel(key);
  return true;
}
module.exports = { handle, useTicket };