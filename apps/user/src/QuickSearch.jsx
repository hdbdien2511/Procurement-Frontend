import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { Icon } from './icons';
import { Modal } from './ui';

const MAX_RESULTS = 20;
const HINT = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
// Gõ không dấu vẫn tìm được.
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();

// Chỉ tải những danh sách người dùng có quyền xem; máy chủ tự lọc theo phạm vi.
function useRecords() {
  const { can } = useAuth();
  const [records, setRecords] = useState([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const pick = (on, path, make) => (on ? api(path).then((list) => list.map(make)).catch(() => { setFailed(true); return []; }) : []);
    const review = can('review.submit', 'review.submit_contract');
    const queue = can('review.finance', 'review.legal', 'review.coordinate', 'review.confirm', 'review.confirm_contract', 'review_case.approve');
    const caseOf = (c) => ({ to: `/review/cases/${c.id}`, label: `${c.code} ${c.title}`, type: 'Hồ sơ rà soát' });
    Promise.all([
      pick(can('budget_plan.view'), '/budget-plans', (p) => ({ to: `/plans/${p.id}`, label: `#${p.id} ${p.division} ${p.year}`, type: 'Phiếu dự toán' })),
      pick(review, '/review/cases?scope=mine', caseOf),
      pick(queue, '/review/cases?scope=queue', caseOf),
      pick(can('supplier.view'), '/suppliers', (s) => ({ to: '/suppliers', label: s.legalName, extra: s.taxCode, type: 'Nhà cung cấp', id: s.id })),
    ]).then((lists) => setRecords([...new Map(lists.flat().map((r) => [`${r.to}|${r.id || ''}`, r])).values()]));
  }, []);
  return { records, failed };
}

function SearchBox({ screens, onClose }) {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const { records, failed } = useRecords();
  const q = fold(text.trim());
  const pages = screens.map(([to, label]) => ({ to, label, type: 'Màn hình' }));
  const found = (q ? [...pages, ...records].filter((r) => fold(`${r.label} ${r.extra || ''}`).includes(q)) : pages).slice(0, MAX_RESULTS);
  const active = Math.min(at, found.length - 1);
  const go = (r) => {
    onClose();
    navigate(r.to);
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (found.length) setAt((active + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length);
    } else if (e.key === 'Enter' && found[active]) {
      e.preventDefault();
      go(found[active]);
    }
  };
  return (
    <Modal title="Tìm nhanh" onClose={onClose}>
      <input autoFocus className="quick-input" value={text} placeholder="Tên màn hình, mã hồ sơ, Phòng ban, nhà cung cấp" aria-label="Tìm nhanh"
        onChange={(e) => { setText(e.target.value); setAt(0); }} onKeyDown={onKeyDown} />
      {failed && <p className="muted">Không tải được một số danh sách, kết quả có thể thiếu.</p>}
      {!found.length && <p className="muted">Không tìm thấy kết quả.</p>}
      <ul className="quick-list">
        {found.map((r, i) => (
          <li key={`${r.type}${r.to}${r.id || r.label}`}>
            <button type="button" className={`quick-row ${i === active ? 'on' : ''}`} onMouseEnter={() => setAt(i)} onClick={() => go(r)}>
              <span>{r.label}</span><small>{r.type}</small>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

export default function QuickSearch({ screens }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button type="button" className="quick-btn" onClick={() => setOpen(true)} aria-label="Tìm nhanh" title="Tìm nhanh">
        <Icon name="search" size={16} /><span>Tìm</span><kbd>{HINT}</kbd>
      </button>
      {open && <SearchBox screens={screens} onClose={close} />}
    </>
  );
}
