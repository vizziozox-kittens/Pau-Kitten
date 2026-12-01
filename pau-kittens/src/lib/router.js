// Router por hash (#/productos, #/producto?id=…): se mantiene porque correos, Stripe y las páginas legacy enlazan con este formato
import { useMemo, useSyncExternalStore } from 'react';

const subscribe = f => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
const snapshot = () => location.hash;

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, snapshot);
  return useMemo(() => {
    const [path, qs = ''] = hash.replace(/^#\/?/, '').split('?');
    return { hash, name: path || 'inicio', params: new URLSearchParams(qs) };
  }, [hash]);
}
export const navigate = to => { location.hash = to.startsWith('#') ? to : '#' + to; };
