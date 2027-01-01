// "Mở trong tab mới": tab mới xin phiên đăng nhập của tab vừa bấm liên kết. Không ghi token xuống đĩa.
// Tự gõ địa chỉ vào tab mới thì vẫn đăng nhập riêng, nên dùng song song được nhiều tài khoản.
const ACTIVE = 'hsc-active-tab';
const id = Math.random().toString(36).slice(2);
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('hsc-session') : null;

if (channel) {
  // Chỉ nhớ tab nào được bấm gần nhất, để đúng tab đó trả lời.
  document.addEventListener('pointerdown', () => localStorage.setItem(ACTIVE, id), true);
  channel.addEventListener('message', (e) => {
    const token = sessionStorage.getItem('token');
    if (e.data?.ask && token && localStorage.getItem(ACTIVE) === id) channel.postMessage({ to: e.data.ask, token });
  });
}

export function borrowSession() {
  // Chỉ tab mở từ liên kết trong ứng dụng, và chưa từng đăng xuất ở tab này.
  if (!channel || sessionStorage.getItem('loggedOut') || !document.referrer.startsWith(`${window.location.origin}/`)) return Promise.resolve(false);
  return new Promise((resolve) => {
    const done = (ok) => {
      clearTimeout(timer);
      channel.removeEventListener('message', onMessage);
      resolve(ok);
    };
    const onMessage = (e) => {
      if (e.data?.to !== id) return;
      sessionStorage.setItem('token', e.data.token);
      done(true);
    };
    const timer = setTimeout(() => done(false), 400);
    channel.addEventListener('message', onMessage);
    channel.postMessage({ ask: id });
  });
}
