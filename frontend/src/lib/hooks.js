import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';

/**
 * Load data from the API.
 *   const { data, loading, error, reload } = useApi('/projects', { status: 'ongoing' });
 * Pass a null path to skip loading. Old data stays visible while reloading.
 */
export function useApi(path, params) {
  const key = path ? path + JSON.stringify(params ?? {}) : null;
  const [state, setState] = useState({ data: null, loading: !!path, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api.get(path, params)
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((error) => alive && setState({ data: null, loading: false, error }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/**
 * Form state with Laravel validation errors.
 *   const f = useForm({ name: '' });
 *   <Input value={f.values.name} onChange={f.set('name')} />  {f.errors.name}
 *   f.submit((v) => api.post('/projects', v), { success: 'Project created' })
 */
export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = useCallback((name) => (e) => {
    const v = e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setValues((x) => ({ ...x, [name]: v }));
    setErrors((x) => {
      if (!x[name]) return x;
      const next = { ...x };
      delete next[name];
      return next;
    });
  }, []);

  async function submit(fn, { success } = {}) {
    setBusy(true);
    setErrors({});
    try {
      const result = await fn(values);
      if (success) toast.success(success);
      return result ?? true;
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.errors).length) setErrors(e.errors);
      else toast.error(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    values, setValues, set, errors, setErrors, busy, submit,
    reset: (next = initial) => { setValues(next); setErrors({}); },
  };
}

/** Run a one-click action with a toast: await act(() => api.post(...), 'Project submitted') */
export async function act(fn, success) {
  try {
    const r = await fn();
    if (success) toast.success(success);
    return r ?? true;
  } catch (e) {
    toast.error(e.message);
    return false;
  }
}
