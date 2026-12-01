// Carga diferida de los scripts legacy (public/js) pendientes de migrar a React; el motor 3D solo se descarga cuando una ruta lo requiere
import { useSyncExternalStore } from 'react';

const loaded = new Map();
const J = f => '/js/' + f;

export function loadScript(src) {
  if (loaded.has(src)) return loaded.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => { loaded.delete(src); reject(new Error('No se pudo cargar ' + src)); };
    document.head.appendChild(s);
  });
  loaded.set(src, p);
  return p;
}
// Orden relevante: cada script depende del anterior
export async function loadScripts(list) { for (const s of list) await loadScript(s); }

export const loadViewer3d = () => loadScripts(['db.js', 'multiview.js', 'glb.js', 'viewer3d.js'].map(J));
// Las clases del visor (const en db.js y viewer3d.js) no son propiedades de `window`: se resuelven aquí tras la carga
export const viewerLib = () => ({ Viewer3D, Gen3D, Util, DB });

// Scripts decorativos (mascotas, redes, animaciones): se cargan tras montar el layout porque consultan el DOM
let decoState = false;
const subs = new Set();
export function loadDecor() {
  return Promise.all(['socials.js', 'cats.js', 'benefit-icons.js', 'fx.js', 'logo-fx.js', 'mascot.js'].map(f => loadScript(J(f))))
    .catch(e => console.warn(e.message))
    .then(() => { decoState = true; subs.forEach(f => f()); });
}
export const useDecorReady = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => decoState);
