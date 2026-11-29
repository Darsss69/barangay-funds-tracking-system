import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, auth } from '@/lib/api';

/**
 * Who is signed in, plus lookup data (/api/meta) and the selected fiscal year.
 * Use it in any component with: const { user, meta, year } = useAuth();
 */
const AuthContext = createContext(null);
const YEAR_KEY = 'bf_year';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState(null);
  const [ready, setReady] = useState(false);
  const [year, setYearState] = useState(() => Number(localStorage.getItem(YEAR_KEY)) || null);

  const loadSession = useCallback(async () => {
    const [me, m] = await Promise.all([api.get('/auth/me'), api.get('/meta')]);
    setUser(me);
    setMeta(m);
    setYearState((y) => (y && m.fiscal_years.includes(y) ? y : m.current_year));
  }, []);

  useEffect(() => {
    if (!auth.has()) {
      setReady(true);
      return;
    }
    loadSession().catch(() => auth.set(null)).finally(() => setReady(true));
  }, [loadSession]);

  // api.js fires this when the server answers 401 (expired or deactivated)
  useEffect(() => {
    const onLogout = () => { setUser(null); setMeta(null); };
    window.addEventListener('bf-logout', onLogout);
    return () => window.removeEventListener('bf-logout', onLogout);
  }, []);

  const value = useMemo(() => ({
    user,
    meta,
    ready,
    year,
    setYear(y) {
      localStorage.setItem(YEAR_KEY, String(y));
      setYearState(y);
    },
    /** Step 2 of sign-in succeeded: store the token and load the session. */
    async completeSignIn(token) {
      auth.set(token);
      await loadSession();
    },
    async signOut() {
      try { await api.post('/auth/logout'); } catch { /* token may already be gone */ }
      auth.set(null);
      setUser(null);
      setMeta(null);
    },
    refreshMeta: () => api.get('/meta').then(setMeta),
    hasRole: (...roles) => !!user && roles.includes(user.role),
  }), [user, meta, ready, year, loadSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
