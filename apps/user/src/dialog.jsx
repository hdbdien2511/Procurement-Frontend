// Hộp xác nhận và nhập lý do ở giữa màn hình, thay hộp mặc định của trình duyệt.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

let show = null;
const open = (request) => new Promise((resolve) => show({ ...request, resolve }));

// Đúng/sai như window.confirm; chuỗi hoặc null (bấm Hủy) như window.prompt.
export const ask = (message) => open({ message });
export const askText = (message, initial = '') => open({ message, input: true, initial });

// Nút xác nhận ghi đúng hành động, lấy từ động từ đầu câu hỏi.
const VERB = /^(Xóa hẳn|Xóa|Từ chối|Thu hồi|Vô hiệu hóa|Hủy|Bỏ|Phát hành|Áp dụng|Duyệt|Nộp|Chốt|Lập|Ghi nhận|Thay|Chuyển)/;
const DANGER = /^(Xóa|Từ chối|Thu hồi|Vô hiệu hóa|Hủy|Bỏ|Khóa|Lý do từ chối|Lý do hủy)/;

function Dialog({ message, input, initial, onDone }) {
  const [value, setValue] = useState(initial || '');
  const field = useRef(null);
  const cancel = useRef(null);
  const confirm = useRef(null);
  const danger = DANGER.test(message);
  const long = /lý do/i.test(message);
  const label = input ? 'Xác nhận' : message.match(VERB)?.[1] || 'Đồng ý';
  const close = () => onDone(input ? null : false);
  const accept = () => onDone(input ? value : true);

  useEffect(() => {
    const before = document.activeElement;
    (field.current || (danger ? cancel : confirm).current)?.focus();
    // Bắt ở pha capture để Esc chỉ đóng hộp này, không đóng cả cửa sổ bên dưới.
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      before?.focus?.();
    };
  }, []);

  return (
    <div className="overlay top">
      <form className="modal dialog" role="alertdialog" aria-modal="true" aria-label={message} onSubmit={(e) => { e.preventDefault(); accept(); }}>
        <div className="modal-body">
          <p className="dialog-message">{message}</p>
          {input && (long
            ? <textarea ref={field} rows={3} maxLength={1000} aria-label={message} value={value} onChange={(e) => setValue(e.target.value)} />
            : <input ref={field} maxLength={200} aria-label={message} value={value} onChange={(e) => setValue(e.target.value)} />)}
        </div>
        <div className="dialog-actions">
          <button ref={cancel} type="button" className="outline" onClick={close}>Hủy</button>
          <button ref={confirm} type="submit" className={danger ? 'danger' : ''}>{label}</button>
        </div>
      </form>
    </div>
  );
}

export function Dialogs() {
  const [request, setRequest] = useState(null);
  useEffect(() => {
    show = setRequest;
    return () => { show = null; };
  }, []);
  if (!request) return null;
  const done = (result) => {
    setRequest(null);
    request.resolve(result);
  };
  return createPortal(<Dialog key={request.message} {...request} onDone={done} />, document.body);
}
