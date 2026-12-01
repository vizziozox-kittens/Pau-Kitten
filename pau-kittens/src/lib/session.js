// Estado de sesión (cookie del servidor): se consulta una vez y se actualiza en login, logout y registro
import { useSyncExternalStore } from 'react';
import { getSession } from '../api/client';

let state = { ready: false, user: null, hasRecovery: false, admin: false };
const subs = new Set();
const set = patch => { state = { ...state, ...patch }; subs.forEach(f => f()); };

export const useSession = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state);

export const setUser = (u, hasRecovery = !!u) => set({ ready: true, user: u ? { id: u.id, name: u.name, email: u.email } : null, hasRecovery });
export const setAdmin = admin => set({ ready: true, admin });
export const setHasRecovery = hasRecovery => set({ hasRecovery });

export async function refreshSession() {
  try { const j = await getSession(true); set({ ready: true, user: j.user || null, hasRecovery: !!j.hasRecovery, admin: !!j.admin }); }
  catch { set({ ready: true }); }
}
let first = null;
export const loadSession = () => (state.ready ? Promise.resolve() : (first ||= refreshSession()));
