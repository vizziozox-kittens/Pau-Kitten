// Bootstrap único por instancia de store y API; compartido por api/[...path].js y server/dev.js
const { openStore } = require('./lib/store');
const apiLib = require('./lib/api');

const PROD = process.env.NODE_ENV === 'production';
let booting = null;

// Una instancia sirve múltiples requests: la inicialización se memoiza en la primera
function getApp() {
  if (!booting) {
    booting = (async () => {
      const store = await openStore();
      const api = await apiLib.create(store, { secure: PROD });
      return { store, api };
    })().catch(err => { booting = null; throw err; }); // si falla (p. ej. variable de entorno ausente) se descarta la promesa y el siguiente request reintenta
  }
  return booting;
}

// Despacha /api/*. Retiene res.end() hasta drenar los envíos de correo pendientes:
// la función se congela tras responder y un envío en curso se perdería.
async function handleApi(req, res, pathname) {
  const realEnd = res.end.bind(res);
  let held = null;
  res.end = (...args) => { held = args; return res; };
  try {
    const { api } = await getApp();
    const done = await api.handle(req, res, pathname);
    if (!done) { res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' }); res.end('{"error":"notfound"}'); }
  } catch (err) {
    console.error('Error en la API:', err);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    held = ['{"error":"server"}'];
  }
  await apiLib.drain();
  realEnd(...(held || []));
}

module.exports = { getApp, handleApi };
