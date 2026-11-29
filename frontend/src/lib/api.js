/**
 * Talks to the Laravel API (Vite proxies /api to http://127.0.0.1:8000).
 * - Adds the Sanctum bearer token (kept in localStorage as "bf_token").
 * - Signs the user out on 401.
 * - Throws ApiError with Laravel's field errors so forms can show them inline.
 */
const TOKEN_KEY = 'bf_token';
let token = localStorage.getItem(TOKEN_KEY);

export const auth = {
  has: () => !!token,
  set(t) {
    token = t;
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  },
};

export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message);
    this.status = status;
    /** { field: 'first message' } — e.g. errors.amount */
    this.errors = Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  }
}

const FRIENDLY = {
  403: 'You do not have permission to do that.',
  404: 'That record was not found.',
  419: 'Your session expired. Please sign in again.',
  429: 'Too many attempts. Please wait a minute and try again.',
  500: 'Something went wrong on the server. Please try again.',
};

function query(params) {
  if (!params) return '';
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? '?' + new URLSearchParams(entries).toString() : '';
}

async function request(method, url, body, { raw = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch('/api' + url, { method, headers, body: payload });
  } catch {
    throw new ApiError('Cannot reach the server. Is "php artisan serve" running?', 0);
  }

  if (res.status === 401 && token) {
    auth.set(null);
    window.dispatchEvent(new Event('bf-logout'));
  }
  if (raw && res.ok) return res;

  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = data.errors && Object.values(data.errors)[0]?.[0];
    throw new ApiError(first || data.message || FRIENDLY[res.status] || 'Request failed.', res.status, data.errors);
  }
  return data;
}

export const api = {
  get: (url, params) => request('GET', url + query(params)),
  post: (url, body) => request('POST', url, body ?? {}),
  put: (url, body) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
  /** multipart/form-data (file uploads) */
  upload: (url, formData) => request('POST', url, formData),
  /** Download a protected file (e.g. a receipt) and return a temporary object URL. */
  async blobUrl(url) {
    const res = await request('GET', url.replace(/^\/api/, ''), undefined, { raw: true });
    return URL.createObjectURL(await res.blob());
  },
};
