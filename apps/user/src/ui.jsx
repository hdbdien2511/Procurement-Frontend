import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { SCREEN_ABOUT } from './about';
import { tr } from './i18n';
import { isReading, onReading } from './api';
import { ColumnMenu, useColumns, usePinned } from './columns';
import { Icon } from './icons';

const THEME_KEY = 'theme';
const savedTheme = () => localStorage.getItem(THEME_KEY)
  || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
document.documentElement.dataset.theme = savedTheme();

export function useTheme() {
  const [theme, setTheme] = useState(savedTheme);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };
  return [theme, toggle];
}

export function Modal({ title, wide, drawer, onClose, children }) {
  const box = useRef(null);
  // Đưa bàn phím vào cửa sổ khi mở, trả về chỗ cũ khi đóng.
  useEffect(() => {
    const before = document.activeElement;
    if (!box.current.contains(before)) box.current.focus();
    return () => before?.focus?.();
  }, []);
  // Tab chỉ đi vòng trong cửa sổ.
  const trapTab = (e) => {
    if (e.key !== 'Tab') return;
    const list = [...box.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary')];
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const own = box.current.parentElement;
      const top = document.querySelector('.overlay.top') || [...document.querySelectorAll('.overlay')].pop();
      if (own === top) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Gắn thẳng vào body để luôn nằm giữa màn hình, không bị tiêu đề trang đứng yên che.
  return createPortal(
    <div className={`overlay ${drawer ? 'side' : ''}`}>
      <div ref={box} tabIndex={-1} onKeyDown={trapTab} className={`modal ${wide ? 'wide' : ''} ${drawer ? 'drawer' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// Chặn công thức khi mở CSV bằng Excel.
const csvCell = (v) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function downloadCsv(name, header, rows) {
  const text = '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const PAGE_SIZES = [15, 30, 50, 100];
const SIZE_KEY = 'pageSize';

export const Skeleton = () => (
  <div className="card skeleton" role="status" aria-label="Đang tải"><i /><i /><i /><i /></div>
);

export const Req = () => <b className="req" title="Bắt buộc nhập"> *</b>;
const raw = (col, row) => (col.value ? col.value(row) : row[col.key]);

// Bảng chuẩn: tìm kiếm, sắp xếp theo cột, phân trang, xuất CSV.
export function DataTable({ columns, rows, rowKey = 'id', actions, filters, exportName, rowClass, empty = 'Chưa có dữ liệu.' }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(() => Number(localStorage.getItem(SIZE_KEY)) || PAGE_SIZES[0]);

  const loading = useSyncExternalStore(onReading, isReading) && !rows.length;
  const { pathname } = useLocation();
  // Bỏ năm trong tên tệp để mỗi năm không phải cấu hình lại.
  const config = useColumns(`columns:${pathname}:${exportName?.replace(/-\d{4}$/, '') || columns[0].key}`, columns);
  const shownColumns = config.visible;
  const [tableRef, pin] = usePinned(config.pinned);
  const keyword = search.trim().toLowerCase();
  let list = keyword
    ? rows.filter((r) => columns.some((c) => String(raw(c, r) ?? '').toLowerCase().includes(keyword) || tr(String(raw(c, r) ?? '')).toLowerCase().includes(keyword)))
    : rows;
  const sortCol = sort && columns.find((c) => c.key === sort.key);
  if (sortCol) {
    list = [...list].sort((a, b) => {
      const x = raw(sortCol, a) ?? '';
      const y = raw(sortCol, b) ?? '';
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'vi', { numeric: true });
      return order * sort.dir;
    });
  }
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(page, pages - 1);
  const shown = list.slice(current * size, (current + 1) * size);
  const sortBy = (key) => setSort(sort?.key === key ? { key, dir: -sort.dir } : { key, dir: 1 });

  return (
    <div className="card table-card">
      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={16} />
          <input aria-label="Tìm kiếm" placeholder="Tìm kiếm..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
        {filters}
        <span className="spacer" />
        <ColumnMenu columns={config} />
        {exportName && (
          <button type="button" className="outline" onClick={() => downloadCsv(exportName, shownColumns.map((c) => tr(c.label)), list.map((r) => shownColumns.map((c) => tr(raw(c, r)))))}>
            <Icon name="download" size={16} /> Xuất CSV
          </button>
        )}
      </div>
      <div className="table-scroll">
        <table className="data-table" ref={tableRef}>
          <thead>
            <tr>
              {shownColumns.map((c) => (
                <th key={c.key} data-col={c.key} {...pin(c.key, c.num ? 'num' : '')} aria-sort={sort?.key === c.key ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" className="th-btn" onClick={() => sortBy(c.key)}>
                    {c.label}<span>{sort?.key === c.key ? (sort.dir > 0 ? '▲' : '▼') : ''}</span>
                  </button>
                </th>
              ))}
              {actions && <th />}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r[rowKey]} className={rowClass?.(r) || undefined}>
                {shownColumns.map((c) => <td key={c.key} {...pin(c.key, c.num ? 'num' : c.wrap ? 'wrap' : '')}>{c.render ? c.render(r) : raw(c, r)}</td>)}
                {actions && <td className="actions">{actions(r)}</td>}
              </tr>
            ))}
            {loading && [0, 1, 2].map((i) => (
              <tr key={i}>{Array.from({ length: shownColumns.length + (actions ? 1 : 0) }, (_, j) => <td key={j}><span className="bone" /></td>)}</tr>
            ))}
            {!loading && !shown.length && <tr><td colSpan={shownColumns.length + (actions ? 1 : 0)} className="empty">{empty}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <span>{list.length ? `${current * size + 1}-${current * size + shown.length} / ${list.length} dòng` : '0 dòng'}</span>
        <span className="spacer" />
        <select aria-label="Số dòng mỗi trang" value={size} onChange={(e) => { setSize(Number(e.target.value)); localStorage.setItem(SIZE_KEY, e.target.value); setPage(0); }}>
          {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} dòng/trang</option>)}
        </select>
        <button type="button" className="outline" disabled={current === 0} data-why="Đang ở trang đầu." onClick={() => setPage(0)} aria-label="Trang đầu">«</button>
        <button type="button" className="outline" disabled={current === 0} data-why="Đang ở trang đầu." onClick={() => setPage(current - 1)} aria-label="Trang trước">‹</button>
        <span>Trang {current + 1}/{pages}</span>
        <button type="button" className="outline" disabled={current >= pages - 1} data-why="Đang ở trang cuối." onClick={() => setPage(current + 1)} aria-label="Trang sau">›</button>
        <button type="button" className="outline" disabled={current >= pages - 1} data-why="Đang ở trang cuối." onClick={() => setPage(pages - 1)} aria-label="Trang cuối">»</button>
      </div>
    </div>
  );
}

export function PageHead({ title, note, children }) {
  const { pathname } = useLocation();
  const text = note || SCREEN_ABOUT[pathname];
  return (
    <div className="page-head">
      <div><h2>{title}</h2>{text && <small>{text}</small>}</div>
      <div className="head-actions">{children}</div>
    </div>
  );
}

export function Alerts({ error, msg }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [error, msg]);
  return (
    <>
      {error && <div ref={ref} className="alert error" role="alert">{error}</div>}
      {msg && <div ref={error ? null : ref} className="alert ok">{msg}</div>}
    </>
  );
}
