// Estado compartido sin librerías: carrito, favoritos, filtros y contador de carga.
// Carrito y favoritos en localStorage (pk_cart, pk_favs), claves compartidas con las páginas legacy (checkout, cuenta).
import { useSyncExternalStore } from 'react';

function localStore(key, def) {
  let raw, val = def;
  const subs = new Set();
  const emit = () => subs.forEach(f => f());
  const get = () => {
    let r = null; try { r = localStorage.getItem('pk_' + key); } catch { }
    if (r !== raw) { raw = r; try { val = r ? JSON.parse(r) : def; } catch { val = def; } }
    return val;
  };
  window.addEventListener('storage', emit);
  window.addEventListener('pk:storage', emit);
  return {
    get,
    set(v) { try { localStorage.setItem('pk_' + key, JSON.stringify(v)); } catch { } emit(); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); }
  };
}

function memStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set(patch) { state = { ...state, ...patch }; subs.forEach(f => f()); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); }
  };
}

const cartStore = localStore('cart', []);
const favStore = localStore('favs', []);
export const filters = memStore({ cat: '', sub: '', q: '', sort: 'pop', fav: false });

let pendingN = 1;
const pendingSubs = new Set();
export const pending = {
  inc() { pendingN++; pendingSubs.forEach(f => f()); },
  dec() { pendingN = Math.max(0, pendingN - 1); pendingSubs.forEach(f => f()); },
  get: () => pendingN,
  subscribe(f) { pendingSubs.add(f); return () => pendingSubs.delete(f); }
};
export const usePending = () => useSyncExternalStore(pending.subscribe, pending.get) > 0;

export function useCart() {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.get);
  return {
    items,
    count: items.reduce((a, i) => a + i.qty, 0),
    set: cartStore.set,
    clear: () => cartStore.set([]),
    add(it) {
      const c = cartStore.get().map(x => ({ ...x }));
      const f = c.find(x => x.key === it.key);
      if (f) f.qty += it.qty; else c.push(it);
      cartStore.set(c);
    }
  };
}
export const getCart = () => cartStore.get();
export const addToCartRaw = it => { const c = cartStore.get().map(x => ({ ...x })); const f = c.find(x => x.key === it.key); if (f) f.qty += it.qty; else c.push(it); cartStore.set(c); };

export function useFavs() {
  const ids = useSyncExternalStore(favStore.subscribe, favStore.get);
  return {
    ids,
    has: id => ids.includes(id),
    toggle(id) { favStore.set(ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]); }
  };
}

export const useFilters = () => useSyncExternalStore(filters.subscribe, filters.get);
