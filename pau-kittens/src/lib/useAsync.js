import { useEffect, useState } from 'react';
import { pending } from './stores';

export function useAsync(fn, deps = []) {
  const [s, set] = useState({ loading: true, data: undefined, error: null });
  useEffect(() => {
    let on = true;
    set(p => (p.loading && !p.error ? p : { ...p, loading: true, error: null }));
    pending.inc();
    Promise.resolve().then(fn).then(
      data => on && set({ loading: false, data, error: null }),
      error => { console.error(error); on && set({ loading: false, data: undefined, error }); }
    ).finally(() => pending.dec());
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}
