// Servidor HTTP de desarrollo (:3001); Vite hace proxy de /api. Sin DATABASE_URL persiste en ./data; con ella usa Postgres. Uso: npm run dev:api
const fs = require('fs');
const path = require('path');
const http = require('http');

try {
  fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/).forEach(line => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (!m || line.trim().startsWith('#')) return;
    let v = m[2];
if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
else v = v.replace(/\s+#.*$/, '').trim();   
    if (process.env[m[1]] === undefined && v !== '') process.env[m[1]] = v;
  });
} catch { }

const { getApp, handleApi } = require('./app');
const PORT = Number(process.env.API_PORT) || 3001;

http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400); return res.end('Solicitud no válida'); }
  if (!pathname.startsWith('/api/')) { res.writeHead(404); return res.end('Solo /api/*'); }
  handleApi(req, res, pathname);
}).listen(PORT, async () => {
  console.log(`\n🐾 API de Pau & Kittens en http://localhost:${PORT}  (la tienda se ve en http://localhost:5173)`);
  try {
    const { store } = await getApp();
    console.log('   Datos: ' + store.kind);
    console.log('   Correos: ' + (require('./lib/mailer').mode() === 'console' ? 'MODO CONSOLA (los códigos salen aquí)' : require('./lib/mailer').mode().toUpperCase()));
  } catch (e) { console.error('✖ No se pudo iniciar:', e.message); process.exit(1); }
});
