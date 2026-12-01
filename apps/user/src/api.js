export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api(path, opts = {}) {
  const token = sessionStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login') && token) {
      sessionStorage.removeItem('token');
      window.location.reload();
    }
    throw new ApiError(res.status, data?.error?.code || 'ERROR', data?.error?.message || res.statusText);
  }
  return data;
}

export const money = (n) => new Intl.NumberFormat('vi-VN').format(n);
