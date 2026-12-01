// Cliente HTTP de /api/*. Los errores se propagan como Error con mensaje localizado (es)
async function request(method, url, body, fallback) {
  let r;
  try {
    r = await fetch(url, {
      method, credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch { throw new Error('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'); }
  let j = null; try { j = await r.json(); } catch { }
  if (!r.ok) {
    const e = new Error((j && j.error) || fallback || (r.status === 413 ? 'El archivo es demasiado grande' : 'Error del servidor (' + r.status + ')'));
    e.status = r.status; if (j && j.error === 'ticket') e.code = 'ticket'; throw e;
  }
  return j;
}

// Caché de corta duración con deduplicación de requests en vuelo
const memo = new Map();
function cached(key, ttl, fn) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.p;
  const p = fn().catch(e => { memo.delete(key); throw e; });
  memo.set(key, { at: Date.now(), p });
  return p;
}

export const getSettings = () => cached('settings', 20e3, () => request('GET', '/api/settings'));
export const listCategories = () => cached('categories', 20e3, () => request('GET', '/api/categories'));
export const listProducts = () => cached('products', 20e3, () => request('GET', '/api/products'));
export const getProduct = id => request('GET', '/api/products/' + encodeURIComponent(id));
export const getSession = fresh => (fresh ? request('GET', '/api/auth/me') : cached('me', 5e3, () => request('GET', '/api/auth/me')));
export const sendMessage = m => request('POST', '/api/messages', m);

// Pedidos
export const createOrder = o => request('POST', '/api/orders', o);
export const myOrders = () => request('GET', '/api/orders/mine');
export const payStatus = (o, t) => request('GET', '/api/pay/status?o=' + encodeURIComponent(o) + '&t=' + encodeURIComponent(t), undefined, 'No encontramos ese pedido');
export const payRetry = (o, t) => request('POST', '/api/pay/retry', { o, t }, 'No se pudo iniciar el pago');

// Personalizar (moldes 3D)
export const listMolds = () => request('GET', '/api/molds');
export const getBaseMods = () => request('GET', '/api/basemods');
export const getModelOrder = () => request('GET', '/api/moldorder');

// Clientes
const need = (v, n = 6) => { if (String(v).length < n) throw new Error(`La contraseña nueva debe tener mínimo ${n} caracteres`); };
export const login = (email, password) => request('POST', '/api/auth/login', { email, password });
export const register = async ({ name, email, password }) => {
  if (!name || !email || String(password).length < 6) throw new Error('Completa los datos (contraseña mínimo 6 caracteres)');
  return request('POST', '/api/auth/register', { name, email, password });
};
export const logout = () => request('POST', '/api/auth/logout', {}).catch(() => { });
export const recoverPassword = async (email, code, password) => { need(password); return request('POST', '/api/auth/recover', { email, code, password }); };
export const resetPasswordVerified = async (email, password, ticket) => { need(password); return request('POST', '/api/auth/reset', { email, password, ticket }); };
export const setPasswordVerified = async (password, ticket) => { need(password); await request('POST', '/api/auth/set-password', { password, ticket }); };
export const verifyPassword = async password => { try { return !!(await request('POST', '/api/auth/verify-password', { password })).ok; } catch { return false; } };
export const changePassword = async (current, next) => { need(next); await request('POST', '/api/auth/change-password', { current, next }); };
export const newRecoveryCode = async password => (await request('POST', '/api/auth/recovery-code', { password })).code;
export const newRecoveryCodeVerified = async ticket => (await request('POST', '/api/auth/recovery-code-verified', { ticket })).code;

// Verificación por correo (server/lib/verify.js). Los errores exponen `code` (offline, wait, limit, mail, invalid, bad, locked, expired…) y `data` (retryAfter, left…)
async function verifyCall(action, body) {
  let r;
  try { r = await fetch('/api/verify/' + action, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { const e = new Error('offline'); e.code = 'offline'; throw e; }
  let j = {}; try { j = await r.json(); } catch { }
  if (!r.ok) { const e = new Error(j.error || 'server'); e.code = (r.status === 404 || r.status === 405) ? 'offline' : (j.error || 'server'); e.data = j; throw e; }
  return j;
}
export const mailSend = (email, purpose) => verifyCall('send', { email, purpose });
export const mailCheck = (email, purpose, code) => verifyCall('check', { email, purpose, code });

// Administración (sesión independiente de la de clientes)
export const listProductsFresh = () => request('GET', '/api/products');
export const listOrders = () => request('GET', '/api/orders');
export const setOrderStatus = (id, status) => request('PUT', '/api/orders/' + encodeURIComponent(id) + '/status', { status });
export const deleteOrder = id => request('DELETE', '/api/orders/' + encodeURIComponent(id));
export const listMessages = () => request('GET', '/api/messages');
export const markMessage = (id, read) => request('PUT', '/api/messages/' + encodeURIComponent(id) + '/read', { read });
export const deleteMessage = id => request('DELETE', '/api/messages/' + encodeURIComponent(id));
export const listCategoriesFresh = () => request('GET', '/api/categories');
export const saveCategory = async cat => {
  if (!String(cat.name || '').trim()) throw new Error('Escribe un nombre');
  return cat.id ? request('PUT', '/api/categories/' + encodeURIComponent(cat.id), cat) : request('POST', '/api/categories', cat);
};
export const deleteCategory = id => request('DELETE', '/api/categories/' + encodeURIComponent(id));
export const saveProduct = async p => {
  if (!String(p.name || '').trim()) throw new Error('El producto necesita un nombre');
  return p.id ? request('PUT', '/api/products/' + encodeURIComponent(p.id), p) : request('POST', '/api/products', p);
};
export const deleteProduct = id => request('DELETE', '/api/products/' + encodeURIComponent(id));
export const getSettingsFresh = () => request('GET', '/api/settings');
export const saveSettings = s => request('PUT', '/api/settings', s);
export const exportAll = () => request('GET', '/api/admin/export');
export const importAll = obj => request('POST', '/api/admin/import', obj);
