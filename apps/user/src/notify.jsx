// Bấm lệnh mà không chạy tiếp được thì phải có thông báo.
import { useEffect, useState } from 'react';
import { ApiError } from './api';
import { Icon } from './icons';

const listeners = new Set();
export const notify = (text, kind = 'warn') => listeners.forEach((add) => add(text, kind));

const GENERIC = 'Không thực hiện được. Vui lòng thử lại, nếu vẫn lỗi hãy gửi báo lỗi.';

// Lý do nút đang mờ: ghi sẵn trên nút, hoặc suy ra từ các mục bắt buộc còn trống.
function reasonOf(button) {
  if (/Đang |\.\.\./.test(button.textContent)) return 'Đang xử lý, vui lòng chờ.';
  const own = button.dataset.why || button.title;
  if (own) return own;
  const scope = button.closest('form, .modal-body, .card');
  const missing = Array.from(scope?.querySelectorAll('input, select, textarea') || [])
    .filter((el) => el.required && !el.disabled && !el.value)
    .map((el) => el.closest('label')?.textContent.split('*')[0].trim())
    .filter(Boolean);
  if (missing.length) return `Cần nhập: ${missing.join(', ')}`;
  return 'Chưa thực hiện được: chưa đủ thông tin hoặc chưa đúng trạng thái.';
}

export function Notifier() {
  const [items, setItems] = useState([]);
  const drop = (id) => setItems((list) => list.filter((x) => x.id !== id));

  useEffect(() => {
    let next = 0;
    const timers = new Set();
    const add = (text, kind) => {
      next += 1;
      const id = next;
      setItems((list) => [...list.filter((x) => x.text !== text), { id, text, kind }].slice(-4));
      // Nhắc nhở tự ẩn; lỗi giữ đến khi người dùng đóng.
      if (kind !== 'error') timers.add(setTimeout(() => drop(id), kind === 'ok' ? 3500 : 6000));
    };
    // Nút bị mờ không phát sự kiện click, nhưng vẫn phát pointerup.
    const onPointer = (e) => {
      const button = e.button === 0 && e.target.closest?.('button:disabled');
      if (button) add(reasonOf(button), 'warn');
    };
    const fail = (error) => add(error instanceof ApiError ? error.message : GENERIC, 'error');
    const onRejection = (e) => fail(e.reason);
    const onError = (e) => { if (e.error) fail(e.error); };
    listeners.add(add);
    document.addEventListener('pointerup', onPointer, true);
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener('error', onError);
    return () => {
      listeners.delete(add);
      timers.forEach(clearTimeout);
      document.removeEventListener('pointerup', onPointer, true);
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('error', onError);
    };
  }, []);

  return (
    <div className="toasts" aria-live="polite">
      {items.map((x) => (
        <div key={x.id} className={`alert ${x.kind} toast`} role="alert">
          <span>{x.text}</span>
          <button type="button" className="icon-btn" onClick={() => drop(x.id)} aria-label="Đóng" title="Đóng"><Icon name="close" size={16} /></button>
        </div>
      ))}
    </div>
  );
}
