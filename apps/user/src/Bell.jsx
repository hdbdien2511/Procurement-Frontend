import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from './icons';

// items: [[đường dẫn, nhãn, số việc]]
export default function Bell({ items }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const { pathname } = useLocation();
  const total = items.reduce((sum, [, , n]) => sum + n, 0);
  const label = `Thông báo: ${total} việc chờ bạn xử lý`;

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
        </div>
      )}
    </div>
  );
}
