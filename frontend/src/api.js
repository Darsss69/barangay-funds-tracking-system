let token = localStorage.getItem('bf_token');
export const auth = {
  has: () => !!token,
  set(t) {
    token = t;
    if (t) localStorage.setItem('bf_token', t);
    else localStorage.removeItem('bf_token');
  },
};
const call = async (url, opt = {}) => {
  const res = await fetch('/api' + url, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    ...opt,
  });
  if (res.status === 401 && token) {
    auth.set(null);
    window.dispatchEvent(new Event('bf-logout'));
  }
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = data.errors && Object.values(data.errors)[0][0];
    throw new Error(first || data.message || 'Request failed');
  }
  return data;
};
export const api = {
  get: (u) => call(u),
  post: (u, b) => call(u, { method: 'POST', body: JSON.stringify(b) }),
  put: (u, b) => call(u, { method: 'PUT', body: JSON.stringify(b) }),
  del: (u) => call(u, { method: 'DELETE' }),
};
export const peso = (n) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(n || 0);
