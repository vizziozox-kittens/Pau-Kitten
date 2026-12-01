// Modelos .glb en Vercel Blob. Vercel limita el body a 4.5 MB, así que el cliente sube el .glb directo a Blob
// y notifica la URL al servidor. Aquí se valida autorización, origen de la URL y que sea un .glb.
// Se habilita solo si existe BLOB_READ_WRITE_TOKEN.

const URL_RX = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/models\/[A-Za-z0-9_.-]{1,160}$/i;
const PATH_RX = /^models\/[A-Za-z0-9_.-]{1,120}\.glb$/;
const MODEL_TYPES = ['model/gltf-binary', 'application/octet-stream'];

const enabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const validUrl = u => typeof u === 'string' && URL_RX.test(u);
const maxBytes = () => (Number(process.env.MAX_MODEL_MB) || 60) * 1048576;

// import() dinámico: compatible con SDK CJS o solo-ESM y evita cargarlo si Blob no está habilitado
const client = () => import('@vercel/blob/client');
const server = () => import('@vercel/blob');

async function handleUpload(req, body) {
  const { handleUpload: hu } = await client();
  return hu({
    body, request: req,
    onBeforeGenerateToken: async pathname => {
      if (!PATH_RX.test(pathname)) throw new Error('Nombre de archivo no válido');
      return { allowedContentTypes: MODEL_TYPES, maximumSizeInBytes: maxBytes(), addRandomSuffix: true };
    },
    onUploadCompleted: async () => { } // el registro lo hace el cliente vía /api/models/:id/blob (el callback de Vercel no alcanza localhost)
  });
}

async function verifyGlb(url) {
  if (!validUrl(url)) throw Object.assign(new Error('Dirección del modelo no válida'), { status: 400 });
  let r;
  try { r = await fetch(url, { headers: { Range: 'bytes=0-3' }, redirect: 'error' }); }
  catch { throw Object.assign(new Error('No se pudo leer el modelo subido. Inténtalo de nuevo.'), { status: 400 }); }
  if (!r.ok) throw Object.assign(new Error('No se encontró el modelo subido. Inténtalo de nuevo.'), { status: 400 });
  const head = Buffer.from(await r.arrayBuffer());
  if (head.length < 4 || head.readUInt32LE(0) !== 0x46546C67) throw Object.assign(new Error('El archivo no es un modelo .glb válido'), { status: 400 });
  const total = /\/(\d+)\s*$/.exec(r.headers.get('content-range') || '');
  return total ? Number(total[1]) : Number(r.headers.get('content-length')) || 0;
}

// Borra el objeto en Blob; un fallo deja un huérfano, no es fatal
async function remove(url) {
  if (!enabled() || !validUrl(url)) return;
  try { const { del } = await server(); await del(url); } catch (e) { console.warn('Blob: no se pudo borrar', e.message); }
}

module.exports = { enabled, validUrl, handleUpload, verifyGlb, remove };
