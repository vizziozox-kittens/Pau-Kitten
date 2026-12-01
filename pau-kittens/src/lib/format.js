export const money = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n || 0));
export const fmtDate = iso => new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const pluralDis = n => (n === 1 ? '1 diseño' : `${n} diseños`);

// Badge de la card: el definido en el producto o, si no hay, «¡Últimas N!» con stock bajo o «Nuevo» si tiene menos de una semana
export const badgeOf = p => {
  if (p.badge && p.badge !== 'none') return p.badge;
  if (p.stock > 0 && p.stock <= 3) return `¡Últimas ${p.stock}!`;
  if (p.created && Date.now() - new Date(p.created).getTime() < 7 * 864e5) return 'Nuevo';
  return '';
};
export const badgeClass = t => (t === 'Top ventas' ? 'b-blue' : t === 'Popular' ? 'b-violet' : t.startsWith('¡') ? 'b-warn' : 'b-pink');

// Métodos de pago. value: lo que se persiste en el pedido; key: flag de habilitación en Ajustes
export const PAYMENTS = [
  { key: 'transfer', short: 'SPEI', value: 'Transferencia bancaria', icon: 'bank', name: 'Transferencia SPEI', desc: 'Paga desde tu app bancaria, sin comisiones' },
  { key: 'card', short: 'tarjeta', value: 'Tarjeta de crédito/débito', icon: 'card', name: 'Tarjeta de crédito o débito', desc: 'Visa, Mastercard y American Express' },
  { key: 'paypal', short: 'PayPal', value: 'PayPal', icon: 'paypal', name: 'PayPal', desc: 'Paga con tu cuenta o tarjeta desde PayPal' },
  { key: 'cod', short: 'contra entrega', value: 'Contra entrega', icon: 'cash', name: 'Pago contra entrega', desc: 'Pagas en efectivo cuando recibes tu pedido' }
];
export const payMethods = st => {
  const on = st.payOn || {};
  const ok = PAYMENTS.filter(p => p.key !== 'card' || st.cardOnline);
  const l = ok.filter(p => on[p.key] !== false);
  return l.length ? l : ok;
};

export function totals(items, st) {
  const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
  const shipping = !items.length ? 0 : (st.freeFrom > 0 && subtotal >= st.freeFrom ? 0 : st.shipping);
  return { subtotal, shipping, total: subtotal + shipping };
}

const KIND_WORDS = [['portavasos', /portavaso|posavaso|coaster/], ['termo', /termo|tumbler|botella/], ['vaso', /vaso|copa|libbey/], ['taza', /taza|mug/], ['mousepad', /mouse|pad\b|tapete/], ['pin', /\bpin|botón|boton|insignia/], ['llavero', /llavero|keychain/], ['sticker', /sticker|calcoman|etiqueta/], ['microfibra', /microfibra|microfiber|paño|pano/], ['poster', /p[oó]ster|metal/], ['totebag', /tote|bolsa/], ['photocard', /photo ?card|fotocard|tarjeta/]];
export const kindOfText = txt => { txt = String(txt || '').toLowerCase(); const f = KIND_WORDS.find(([, re]) => re.test(txt)); return f ? f[0] : null; };
export const genKind = (p, catName) => {
  const g = p && p.gen3d;
  if (!p || !p.image || (g && g.off)) return null;
  if (g && ['pin', 'sticker'].includes(g.kind)) return g.kind;
  const ok = k => (k === 'pin' || k === 'sticker' ? k : null);
  const a = kindOfText(catName); if (a) return ok(a);
  return ok(kindOfText(p.name));
};

export const safeColor = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : undefined);
export const fitStyle = (f, legacyX) => {
  if (!f) return undefined;
  if (f.free) return { objectPosition: '50% 50%', transform: `translate(${(+f.x || 0) - 50}%,${(f.y == null ? 50 : +f.y) - 50}%) scale(${+f.z || 1},${(+f.z || 1) * (+f.sy || 1)})`, transformOrigin: '50% 50%' };
  const x = isNaN(+f.x) ? legacyX : +f.x, y = f.y == null || isNaN(+f.y) ? 50 : +f.y;
  return { objectPosition: `${x}% ${y}%`, transform: `scale(${+f.z || 1})`, transformOrigin: `${x}% ${y}%` };
};
export const layerStyle = l => ({ left: `${+l.x}%`, top: `${+l.y}%`, width: `${+l.w}%`, transform: `translate(-50%,-50%) rotate(${+l.r || 0}deg)${+l.sy && +l.sy !== 1 ? ` scale(1,${+l.sy})` : ''}` });

export const fixSlide = sl => {
  sl = { ...sl }; const t = String(sl.title || '').trim(), h = String(sl.highlight || '').trim();
  if (t === 'Expresa lo que' && h === 'único') sl.title = 'Expresa lo que te hace';
  return sl;
};
