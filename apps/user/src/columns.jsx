// Cấu hình cột dùng chung cho bảng danh sách: ẩn/hiện, đổi thứ tự, ghim trái, khôi phục. Lưu theo trình duyệt.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons';

const EMPTY = { order: [], hidden: [], pinned: [] };

const read = (storageKey) => {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(storageKey)) };
  } catch {
    return EMPTY;
  }
};

// Cột không có nhãn (nút lệnh) luôn nằm cuối, không cấu hình.
export function useColumns(storageKey, columns) {
  const [cache, setCache] = useState({});
  const prefs = cache[storageKey] || read(storageKey);
  const named = columns.filter((c) => c.label);
  const keys = named.map((c) => c.key);

  // Cột mới thêm sau khi người dùng đã lưu thứ tự thì chèn sau cột đứng trước nó.
  const order = prefs.order.filter((k) => keys.includes(k));
  keys.forEach((k, i) => {
    if (!order.includes(k)) order.splice(i ? order.indexOf(keys[i - 1]) + 1 : 0, 0, k);
  });
  const pinned = order.filter((k) => prefs.pinned.includes(k));
  const all = [...pinned, ...order.filter((k) => !pinned.includes(k))].map((k) => named.find((c) => c.key === k));
  let visible = all.filter((c) => !prefs.hidden.includes(c.key));
  if (!visible.length) visible = all.slice(0, 1);

  const save = (next) => {
    const value = { ...prefs, order, ...next };
    localStorage.setItem(storageKey, JSON.stringify(value));
    setCache({ ...cache, [storageKey]: value });
  };
  const flip = (list, key) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  const moveTo = (key, target) => {
    if (key === target || pinned.includes(key) !== pinned.includes(target)) return;
    const next = order.filter((k) => k !== key);
    next.splice(next.indexOf(target) + (order.indexOf(key) < order.indexOf(target) ? 1 : 0), 0, key);
    save({ order: next });
  };

  return {
    all,
    visible: [...visible, ...columns.filter((c) => !c.label)],
    pinned: visible.filter((c) => pinned.includes(c.key)).map((c) => c.key),
    isPinned: (key) => pinned.includes(key),
    isShown: (key) => visible.some((c) => c.key === key),
    toggle: (key) => {
      if (visible.length === 1 && visible[0].key === key) return;
      save({ hidden: flip(prefs.hidden, key) });
    },
    togglePin: (key) => save({ pinned: flip(prefs.pinned, key) }),
    moveTo,
    move: (key, step) => {
      const list = all.map((c) => c.key);
      const target = list[list.indexOf(key) + step];
      if (target) moveTo(key, target);
    },
    reset: () => {
      localStorage.removeItem(storageKey);
      setCache({ ...cache, [storageKey]: EMPTY });
    },
  };
}

// Vị trí trái của từng cột ghim, đo theo bề rộng thật. Ô đầu bảng cần data-col; cột cố định đứng trước dùng data-lead.
export function usePinned(pinned) {
  const ref = useRef(null);
  const [offsets, setOffsets] = useState({});
  const measure = () => {
    const table = ref.current;
    if (!table) return;
    const next = {};
    let left = 0;
    if (pinned.length) {
      table.querySelectorAll('th[data-lead]').forEach((th) => { left += th.offsetWidth; });
      pinned.forEach((key) => {
        next[key] = left;
        left += table.querySelector(`th[data-col="${key}"]`)?.offsetWidth || 0;
      });
    }
    setOffsets((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  };
  useLayoutEffect(measure);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  const cell = (key, className = '') => (key in offsets
    ? { className: `${className} pinned`.trim(), style: { left: offsets[key] } }
    : { className: className || undefined });
  return [ref, cell];
}

export function ColumnMenu({ columns }) {
  const [open, setOpen] = useState(false);
  const [dragged, setDragged] = useState(null);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);
  const { all } = columns;
  const samePin = (a, b) => Boolean(b) && columns.isPinned(a.key) === columns.isPinned(b.key);
  return (
    <span className={`columns-menu ${open ? 'open' : ''}`} ref={box}>
      <button type="button" className="outline" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="true">
        <Icon name="panel" size={16} /> <span>Cấu hình cột</span>
      </button>
      {open && (
        <div className="popover" role="group" aria-label="Cấu hình cột">
          <small>Kéo thả hoặc dùng mũi tên để đổi thứ tự</small>
          <ul>
            {all.map((c, i) => (
              <li
                key={c.key}
                draggable
                className={dragged === c.key ? 'dragging' : ''}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.key); setDragged(c.key); }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); if (dragged) columns.moveTo(dragged, c.key); setDragged(null); }}
                onDragEnd={() => setDragged(null)}
              >
                <span className="grip" aria-hidden="true">⋮⋮</span>
                <label className="tick">
                  <input type="checkbox" checked={columns.isShown(c.key)} onChange={() => columns.toggle(c.key)} />
                  <span>{c.label}</span>
                </label>
                <button type="button" className="icon-btn" disabled={!samePin(c, all[i - 1])} data-why="Cột đang ở đầu nhóm." onClick={() => columns.move(c.key, -1)} aria-label="Chuyển cột lên" title="Chuyển cột lên"><Icon name="up" size={16} /></button>
                <button type="button" className="icon-btn" disabled={!samePin(c, all[i + 1])} data-why="Cột đang ở cuối nhóm." onClick={() => columns.move(c.key, 1)} aria-label="Chuyển cột xuống" title="Chuyển cột xuống"><Icon name="down" size={16} /></button>
                <button type="button" className={`icon-btn ${columns.isPinned(c.key) ? 'on' : ''}`} aria-pressed={columns.isPinned(c.key)} onClick={() => columns.togglePin(c.key)} aria-label="Ghim cột bên trái" title="Ghim cột bên trái"><Icon name="pin" size={16} /></button>
              </li>
            ))}
          </ul>
          <button type="button" className="outline" onClick={columns.reset}>Khôi phục mặc định</button>
        </div>
      )}
    </span>
  );
}
