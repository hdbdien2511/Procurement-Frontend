import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { dateTime } from './review';
import { Icon } from './icons';

// items: [[đường dẫn, nhãn, số việc]]; news: thông báo trong app của hồ sơ rà soát.
export default function Bell({ items, news, onRead }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const { pathname } = useLocation();
  const tasks = items.reduce((sum, [, , n]) => sum + n, 0);
  const total = tasks + (news?.unread || 0);
  const label = `Thông báo: ${tasks} việc chờ bạn xử lý, ${news?.unread || 0} tin chưa đọc`;

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="bell-wrap" ref={box}>
      <button type="button" className="icon-btn bell" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={label} title={label}>
        <Icon name="bell" />{total > 0 && <b>{total}</b>}
      </button>
      {open && (
        <div className="bell-menu">
          <h4>Việc chờ bạn xử lý</h4>
          {items.map(([to, text, n]) => (
            <Link key={to} to={to} onClick={() => setOpen(false)}><span>{text}</span><strong>{n}</strong></Link>
          ))}
          {!items.length && <p>Không có việc nào đang chờ bạn.</p>}
          {news?.items.length > 0 && (
            <>
              <h4>Thông báo</h4>
              {news.unread > 0 && <button type="button" className="link-btn" onClick={() => onRead(null)}>Đánh dấu đã đọc tất cả</button>}
              {news.items.map((x) => (
                <Link key={x.id} className={`news ${x.readAt ? '' : 'unread'}`} to={x.link || (x.caseId ? `/review/cases/${x.caseId}` : '/review')}
                  onClick={() => { setOpen(false); if (!x.readAt) onRead(x.id); }}>
                  <b>{x.title}</b><small>{x.body.split('\n')[0]}</small><small>{dateTime(x.createdAt)}</small>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
