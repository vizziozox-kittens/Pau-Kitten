import { getProduct } from '../api/client';
import { addToCartRaw, getCart } from './stores';
import { toast } from './toast';

export async function addToCart(id, qty = 1) {
  let p;
  try { p = await getProduct(id); } catch (e) { toast(e.message); return false; }
  if (!p || !p.active || p.stock < 1) { toast('Producto agotado'); return false; }
  const inCart = (getCart().find(i => i.key === id) || {}).qty || 0;
  if (inCart + qty > p.stock) { toast(inCart ? `Ya tienes ${inCart} en el carrito; solo hay ${p.stock} disponibles` : `Solo hay ${p.stock} disponibles`); return false; }
  addToCartRaw({ key: id, productId: id, qty });
  toast(qty > 1 ? `Agregaste ${qty} al carrito` : 'Agregado al carrito');
  return true;
}

export function resolveItems(cartItems, prods) {
  const out = [];
  for (const it of cartItems) {
    if (it.custom) { out.push(it); continue; }
    const p = prods.find(x => x.id === it.productId && x.active);
    if (p) out.push({ ...it, name: p.name, price: p.price, emoji: p.emoji, image: p.image, stock: p.stock });
  }
  return out;
}
