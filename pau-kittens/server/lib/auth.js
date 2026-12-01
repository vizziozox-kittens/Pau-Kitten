// Hash de contraseñas (scrypt, nativo de Node) y sesiones en cookie firmada. Sin dependencias. El rate limit está en store.rateTake
const crypto = require('crypto');

// Contraseñas
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(pw), salt, 64, { N: 16384, r: 8, p: 1 });
  return 's1$' + salt.toString('hex') + '$' + key.toString('hex');
}
function checkPassword(pw, stored) {
  try {
    const [v, saltHex, keyHex] = String(stored).split('$');
    if (v !== 's1') return false;
    const key = crypto.scryptSync(String(pw), Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
    const want = Buffer.from(keyHex, 'hex');
    return key.length === want.length && crypto.timingSafeEqual(key, want);
  } catch { return false; }
}

// Sesiones: cookie «pk_s» = base64url(json).firma (HMAC)
const COOKIE = 'pk_s';
const b64 = b => Buffer.from(b).toString('base64url');
function sign(secret, payload) {
  const body = b64(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return body + '.' + sig;
}
function unsign(secret, token) {
  if (typeof token !== 'string') return null;
  const i = token.lastIndexOf('.'); if (i < 1) return null;
  const body = token.slice(0, i), sig = token.slice(i + 1);
  const want = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return p && p.exp > Date.now() ? p : null; } catch { return null; }
}
function parseCookies(req) {
  const out = {}; String(req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
// session = { u: userId | null, a: boolean (admin) }; independientes para poder cerrar cada una por separado
function readSession(req, secret) { return unsign(secret, parseCookies(req)[COOKIE]) || {}; }
function cookieHeader(secret, session, secure) {
  const days = session.a ? 1 : 30;
  const empty = !session.u && !session.a;
  const val = empty ? '' : sign(secret, { ...session, exp: Date.now() + days * 864e5 });
  return `${COOKIE}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${empty ? 0 : days * 86400}${secure ? '; Secure' : ''}`;
}

module.exports = { hashPassword, checkPassword, readSession, cookieHeader };
