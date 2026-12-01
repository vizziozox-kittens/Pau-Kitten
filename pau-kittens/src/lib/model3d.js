// Modelos 3D de un producto (los de la ficha); los usa el panel de pedidos para renderizar cada artículo.
// Requiere viewer3d.js ya cargado (lo hace admin.html).
import { viewerLib } from './scripts';
import { genKind } from './format';

export function productModels(p, catName) {
  const gk = genKind(p, catName);
  return [...(p.models || []).filter(x => x && x.id), ...(gk ? [{ gen: { kind: gk }, name: gk === 'sticker' ? 'Sticker 3D' : 'Pin 3D' }] : [])];
}

export async function applyModel(view, x, p, catName) {
  const { Viewer3D, Gen3D } = viewerLib();
  if (x.gen) { await Gen3D.apply(view, Gen3D.config(p, catName), p.image); return; }
  const key = 'pm' + x.id;
  await Viewer3D.registerMolds([{ id: key, type: 'glb', name: x.name, glb: { id: x.id, size: x.size }, print: x.print || null, p: x.p }], { strict: true });
  view.setPlain(!x.design); view.setKind('m_' + key); view.reset();
  if (x.design) await view.setDesign({ ...x.design, kind: 'm_' + key });
}
