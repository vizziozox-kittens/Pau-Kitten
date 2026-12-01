// Extrae las imágenes data: URI de los registros y las persiste como archivos (tabla files).
// El registro guarda solo /api/files/<hash>.<ext>: reduce el tamaño de las filas y permite caché HTTP.
const crypto = require('crypto');

const RX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\r\n]+)$/;
const EXT = { png: 'png', jpeg: 'jpg', jpg: 'jpg', webp: 'webp', gif: 'gif' };
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const MIN_LEN = 1500;
const FILE_URL = /^\/api\/files\/([a-f0-9]{32}\.(?:png|jpg|webp|gif))$/;

async function externalize(store, node) {
  const jobs = [];
  const walk = (o, key, parent) => {
    if (typeof o === 'string') {
      if (o.length < MIN_LEN || o.charCodeAt(0) !== 100 ) return;
      const m = RX.exec(o); if (!m) return;
      const buf = Buffer.from(m[2], 'base64');
      const ext = EXT[m[1]], id = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32) + '.' + ext;
      jobs.push((async () => { if (!(await store.fileHas(id))) await store.filePut(id, MIME[ext], buf); })());
      parent[key] = '/api/files/' + id;
    } else if (Array.isArray(o)) o.forEach((v, i) => walk(v, i, o));
    else if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], k, o);
  };
  if (node && typeof node === 'object') walk(node, null, null);
  await Promise.all(jobs);
  return node;
}

async function inline(store, node) {
  const cache = new Map(), jobs = [];
  const walk = (o, key, parent) => {
    if (typeof o === 'string') {
      const m = FILE_URL.exec(o); if (!m) return;
      const id = m[1];
      jobs.push((async () => {
        if (!cache.has(id)) { const f = await store.fileGet(id); cache.set(id, f ? 'data:' + f.mime + ';base64,' + Buffer.from(f.data).toString('base64') : o); }
        parent[key] = cache.get(id);
      })());
    } else if (Array.isArray(o)) o.forEach((v, i) => walk(v, i, o));
    else if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], k, o);
  };
  if (node && typeof node === 'object') walk(node, null, null);
  await Promise.all(jobs);
  return node;
}

module.exports = { externalize, inline, FILE_URL };
