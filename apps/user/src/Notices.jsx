// Thông báo chung: hiện cảnh báo và tin mới nhất, phần còn lại thu gọn; tin thường đóng được trên máy này.
import { useState } from 'react';
import { Icon } from './icons';

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
};

export default function Notices({ items, userId }) {
  const key = `notices-closed-${userId}`;
  const [closed, setClosed] = useState(() => read(key));
  const [all, setAll] = useState(false);
  const open = items.filter((n) => n.level === 'WARNING' || !closed.includes(n.id));
  const newest = open.find((n) => n.level !== 'WARNING');
  const shown = all ? open : open.filter((n) => n.level === 'WARNING' || n === newest);
  const close = (id) => {
    const next = [...closed, id].slice(-500);
    setClosed(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch { /* trình duyệt chặn lưu: chỉ đóng cho phiên này */ }
  };
  return (
    <>
      {shown.map((n) => (
        <div key={n.id} className={`notice ${n.level}`}>
          <Icon name="megaphone" size={16} /><b>{n.title}</b><span>{n.body}</span>
          {n.level !== 'WARNING' && <button type="button" className="link-btn notice-close" aria-label="Đóng thông báo" onClick={() => close(n.id)}>✕</button>}
        </div>
      ))}
      {open.length > shown.length && <button type="button" className="link-btn notice-more" onClick={() => setAll(true)}>{`Xem thêm ${open.length - shown.length} thông báo`}</button>}
      {all && open.length > 1 && <button type="button" className="link-btn notice-more" onClick={() => setAll(false)}>Thu gọn</button>}
    </>
  );
}
