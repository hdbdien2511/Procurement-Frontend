// Khung 3 phần của mọi màn: thẻ KPI, việc được giao kèm lưu đồ, rồi tới khu làm việc.
import { createContext, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { money } from './api';
import { Icon } from './icons';

const MAX_KPIS = 5;
const SHOWN_TASKS = 3;

export const KpiSlot = createContext(null);
export const RailSlot = createContext(null);

// Khối phụ của màn (mốc hạn...) đặt xuống cuối cột phải.
export function Rail({ children }) {
  const slot = useContext(RailSlot);
  return slot ? createPortal(children, slot) : null;
}

export function compact(n) {
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;
  return money(n);
}

export function KpiCards({ items }) {
  return (
    <div className="kpi-row">
      {items.slice(0, MAX_KPIS).map((k) => {
        const Tag = k.onClick ? 'button' : 'div';
        return (
          <Tag key={k.label} {...(k.onClick ? { type: 'button', onClick: k.onClick, 'aria-pressed': k.on } : {})} className={`card kpi ${k.on ? 'on' : ''}`} title={k.title}>
            <small>{k.label}</small>
            <h2 className={k.bad ? 'bad' : ''}>{k.value}</h2>
            {k.note && <small>{k.note}</small>}
            {k.meter !== undefined && <progress className="kpi-meter" max="100" value={Math.max(0, Math.min(k.meter, 100))} aria-hidden="true" />}
          </Tag>
        );
      })}
    </div>
  );
}

// Màn nào có số liệu riêng thì đặt <Kpis>; thẻ hiện ở đầu trang, thay cho thẻ mặc định.
export function Kpis({ items }) {
  const slot = useContext(KpiSlot);
  return slot ? createPortal(<KpiCards items={items} />, slot) : null;
}

// Thẻ mặc định: số việc đang chờ người dùng theo loại.
export function taskKpis(tasks) {
  const groups = new Map();
  tasks.forEach((t) => groups.set(t.type, (groups.get(t.type) || 0) + 1));
  return [
    { label: 'Việc đang chờ bạn', value: tasks.length },
    ...[...groups].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
  ];
}

// Cột phải hẹp: chỉ ghi bước đang đứng và vị trí của nó trong luồng.
function MiniFlow({ task }) {
  const at = task.steps?.findIndex((s) => s.state === 'current') ?? -1;
  if (at < 0) return null;
  return (
    <ol className="mini-flow">
      <li className="current"><span>{task.steps[at].name}</span></li>
      {task.steps.length > 1 && <li>{`Bước ${at + 1}/${task.steps.length}`}</li>}
    </ol>
  );
}

const readOpen = () => {
  try { return localStorage.getItem('myWork') !== 'closed'; } catch { return true; }
};

export function MyWork({ tasks }) {
  const [open, setOpen] = useState(readOpen);
  const [all, setAll] = useState(false);
  if (!tasks) return null;
  const toggle = () => {
    try { localStorage.setItem('myWork', open ? 'closed' : 'open'); } catch { /* trình duyệt chặn lưu: chỉ không nhớ */ }
    setOpen(!open);
  };
  const shown = all ? tasks : tasks.slice(0, SHOWN_TASKS);
  return (
    <section className="card my-work">
      <div className="my-work-head">
        <h3>Việc được giao cho bạn <span className="count">{tasks.length}</span></h3>
        {tasks.length > 0 && <button type="button" className="link-btn" aria-expanded={open} onClick={toggle}>{open ? 'Thu gọn' : 'Mở rộng'}</button>}
      </div>
      {!tasks.length && <p className="muted">Không có việc đang chờ bạn.</p>}
      {open && shown.map((t) => (
        <div className="my-work-row" key={t.key}>
          <div className="my-work-title">
            <Link to={t.to}>{t.title}</Link>
            <small className="muted">{t.type}</small>
          </div>
          <MiniFlow task={t} />
        </div>
      ))}
      {open && tasks.length > SHOWN_TASKS && (
        <button type="button" className="link-btn" onClick={() => setAll(!all)}>{all ? 'Thu bớt danh sách' : `Xem tất cả ${tasks.length} việc`}</button>
      )}
    </section>
  );
}
