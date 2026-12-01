// Capa de persistencia. Con DATABASE_URL: PostgreSQL (Supabase, Render, Neon…). Sin ella: archivos en ./data (solo desarrollo).
// Esquema común:
//   docs(coll, id, data)  una fila por registro (productos, pedidos, usuarios…); seq preserva el orden de inserción
//   kv(key, value)        pares clave-valor (ajustes, admin, orden de modelos…)
//   files(id, mime, data) blobs: imágenes y modelos .glb
const fs = require('fs');
const path = require('path');

function makeLock() {
  let tail = Promise.resolve();
  return fn => { const run = tail.then(fn, fn); tail = run.catch(() => { }); return run; };
}

function memoryRate() {
  const hits = new Map();
  return {
    async rateTake(key, windowMs, max) {
      const now = Date.now(), arr = (hits.get(key) || []).filter(t => now - t < windowMs);
      if (arr.length >= max) { hits.set(key, arr); return false; }
      arr.push(now); hits.set(key, arr); return true;
    },
    async rateClear(key) { hits.delete(key); }
  };
}

const LOCK_KEY = 727001;

// PostgreSQL
async function pgStore(url) {
  const { Pool } = require('pg');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || process.env.PGSSL === 'off';
  // Serverless: muchas instancias concurrentes, así que el pool es pequeño por instancia (usar el pooler de Supabase)
  const serverless = !!process.env.VERCEL;
  const pool = new Pool({
    connectionString: url, ssl: local ? false : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX) || (serverless ? 3 : 8),
    idleTimeoutMillis: serverless ? 10000 : 30000, connectionTimeoutMillis: 10000, allowExitOnIdle: serverless
  });
  const localLock = makeLock();
  const q = (text, params) => pool.query(text, params);
  await q(`CREATE TABLE IF NOT EXISTS docs (
    coll text NOT NULL, id text NOT NULL, data jsonb NOT NULL, seq serial,
    PRIMARY KEY (coll, id))`);
  await q(`CREATE INDEX IF NOT EXISTS docs_coll_seq ON docs (coll, seq)`);
  await q(`CREATE TABLE IF NOT EXISTS kv (key text PRIMARY KEY, value jsonb NOT NULL)`);
  await q(`CREATE TABLE IF NOT EXISTS rate_hits (key text NOT NULL, ts bigint NOT NULL)`);
  await q(`CREATE INDEX IF NOT EXISTS rate_hits_key ON rate_hits (key, ts)`);
  await q(`CREATE TABLE IF NOT EXISTS files (
    id text PRIMARY KEY, mime text NOT NULL, size integer NOT NULL, data bytea NOT NULL, created timestamptz NOT NULL DEFAULT now())`);
  return {
    kind: 'postgres',
    // Secciones críticas (pedidos, stock): serializadas en la instancia (cola) y entre instancias (advisory lock de PostgreSQL).
    // El lock es transaccional (pg_advisory_xact_lock): compatible con el pooler en modo transaction y se libera ante cualquier error.
    lock: fn => localLock(async () => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
        const r = await fn();
        await c.query('COMMIT');
        return r;
      } catch (e) { try { await c.query('ROLLBACK'); } catch { } throw e; }
      finally { c.release(); }
    }),
    async rateTake(key, windowMs, max) {
      const now = Date.now();
      await q('DELETE FROM rate_hits WHERE key=$1 AND ts<$2', [key, now - windowMs]);
      const n = Number((await q('SELECT count(*) AS n FROM rate_hits WHERE key=$1', [key])).rows[0].n);
      if (n >= max) return false;
      await q('INSERT INTO rate_hits (key, ts) VALUES ($1,$2)', [key, now]);
      if (Math.random() < 0.02) q('DELETE FROM rate_hits WHERE ts<$1', [now - 3600e3 * 2]).catch(() => { });
      return true;
    },
    async rateClear(key) { await q('DELETE FROM rate_hits WHERE key=$1', [key]); },
    async kvDel(key) { await q('DELETE FROM kv WHERE key=$1', [key]); },
    async list(coll) { return (await q('SELECT data FROM docs WHERE coll=$1 ORDER BY seq', [coll])).rows.map(r => r.data); },
    async get(coll, id) { const r = await q('SELECT data FROM docs WHERE coll=$1 AND id=$2', [coll, id]); return r.rows[0] ? r.rows[0].data : null; },
    async put(coll, id, data) {
      await q('INSERT INTO docs (coll,id,data) VALUES ($1,$2,$3::jsonb) ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data', [coll, id, JSON.stringify(data)]);
    },
    async del(coll, id) { await q('DELETE FROM docs WHERE coll=$1 AND id=$2', [coll, id]); },
    async clear(coll) { await q('DELETE FROM docs WHERE coll=$1', [coll]); },
    async kvGet(key, def) { const r = await q('SELECT value FROM kv WHERE key=$1', [key]); return r.rows[0] ? r.rows[0].value : def; },
    async kvSet(key, value) { await q('INSERT INTO kv (key,value) VALUES ($1,$2::jsonb) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value', [key, JSON.stringify(value)]); },
    async fileGet(id) { const r = await q('SELECT mime, data FROM files WHERE id=$1', [id]); return r.rows[0] ? { mime: r.rows[0].mime, data: r.rows[0].data } : null; },
    async fileHas(id) { return (await q('SELECT 1 FROM files WHERE id=$1', [id])).rows.length > 0; },
    async filePut(id, mime, buf) {
      await q('INSERT INTO files (id,mime,size,data) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET mime=EXCLUDED.mime, size=EXCLUDED.size, data=EXCLUDED.data', [id, mime, buf.length, buf]);
    },
    async fileDel(id) { await q('DELETE FROM files WHERE id=$1', [id]); },
    async fileIds() { return (await q('SELECT id FROM files')).rows.map(r => r.id); },
    async close() { await pool.end(); }
  };
}

// Backend de archivos (desarrollo)
async function fileStore(dir) {
  fs.mkdirSync(path.join(dir, 'files'), { recursive: true });
  const dbFile = path.join(dir, 'db.json');
  let db = { docs: {}, kv: {} };
  try { db = JSON.parse(fs.readFileSync(dbFile, 'utf8')); db.docs = db.docs || {}; db.kv = db.kv || {}; } catch { }
  let saving = Promise.resolve();
  const save = () => { saving = saving.then(() => new Promise(res => { const tmp = dbFile + '.tmp'; fs.writeFile(tmp, JSON.stringify(db), err => { if (err) { console.error('No se pudo guardar data/db.json', err.message); return res(); } fs.rename(tmp, dbFile, () => res()); }); })); return saving; };
  const coll = c => db.docs[c] || (db.docs[c] = []);
  const safeId = id => /^[A-Za-z0-9_.-]{1,120}$/.test(id) ? id : null;
  const fp = id => { const s = safeId(id); if (!s) throw new Error('id de archivo no válido'); return path.join(dir, 'files', s); };
  const clone = x => x === undefined ? x : JSON.parse(JSON.stringify(x));
  return {
    kind: 'archivos locales (./data)',
    lock: makeLock(),
    ...memoryRate(),
    async kvDel(key) { delete db.kv[key]; await save(); },
    async list(c) { return coll(c).map(r => clone(r.data)); },
    async get(c, id) { const r = coll(c).find(x => x.id === id); return r ? clone(r.data) : null; },
    async put(c, id, data) { const l = coll(c), r = l.find(x => x.id === id); if (r) r.data = clone(data); else l.push({ id, data: clone(data) }); await save(); },
    async del(c, id) { db.docs[c] = coll(c).filter(x => x.id !== id); await save(); },
    async clear(c) { db.docs[c] = []; await save(); },
    async kvGet(key, def) { return key in db.kv ? clone(db.kv[key]) : def; },
    async kvSet(key, value) { db.kv[key] = clone(value); await save(); },
    async fileGet(id) { try { const meta = JSON.parse(fs.readFileSync(fp(id) + '.json', 'utf8')); return { mime: meta.mime, data: fs.readFileSync(fp(id)) }; } catch { return null; } },
    async fileHas(id) { try { return fs.existsSync(fp(id)); } catch { return false; } },
    async filePut(id, mime, buf) { fs.writeFileSync(fp(id), buf); fs.writeFileSync(fp(id) + '.json', JSON.stringify({ mime })); },
    async fileDel(id) { try { fs.unlinkSync(fp(id)); fs.unlinkSync(fp(id) + '.json'); } catch { } },
    async fileIds() { return fs.readdirSync(path.join(dir, 'files')).filter(f => !f.endsWith('.json')); },
    async close() { await saving; }
  };
}

async function openStore() {
  const url = process.env.DATABASE_URL;
  if (url) return pgStore(url);
  return fileStore(process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data'));
}
module.exports = { openStore, pgStore, fileStore };
