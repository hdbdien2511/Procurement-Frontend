import { ask } from './dialog';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Số lệnh đọc đang chờ, để bảng hiện khung tải thay vì "Chưa có dữ liệu".
let reading = 0;
const listeners = new Set();
const track = (delta) => { reading += delta; listeners.forEach((notify) => notify()); };
export const onReading = (notify) => { listeners.add(notify); return () => listeners.delete(notify); };
export const isReading = () => reading > 0;

export async function api(path, opts = {}) {
  if (opts.method && opts.method !== 'GET') return request(path, opts);
  track(1);
  try {
    return await request(path, opts);
  } finally {
    track(-1);
  }
}

async function request(path, opts) {
  // Còn ô tiền gõ sai thì không gửi lệnh ghi: ô đó đang được hiểu là trống, gửi đi sẽ mất số.
  if (opts.method && opts.method !== 'GET' && document.querySelector('input.money[data-bad]')) {
    throw new ApiError(0, 'BAD_AMOUNT', 'Có ô số tiền chưa đúng định dạng. Sửa ô đó rồi thử lại.');
  }
  const token = sessionStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }).catch(() => {
    throw new ApiError(0, 'NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login') && token) {
      sessionStorage.removeItem('token');
      window.location.reload();
    }
    // Quyết định trên bản cũ: mời tải lại để xem bản mới. Lưu phiếu thì không, kẻo mất chữ đang nhập.
    if (data?.error?.code === 'STALE' && opts.method === 'POST' && !path.endsWith('/fad-adjust')
      && await ask(data.error.message)) window.location.reload();
    throw new ApiError(res.status, data?.error?.code || 'ERROR', data?.error?.message || res.statusText);
  }
  return data;
}

export const money = (n) => new Intl.NumberFormat('vi-VN').format(n);
