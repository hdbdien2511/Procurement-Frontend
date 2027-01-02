import { useState } from 'react';
import { money } from '../../api';
import { MONTHS } from '../../budgetTemplate';
import { Icon } from '../../icons';

// Dòng chưa có trạng thái riêng nên lấy theo trạng thái phiếu.
const LINE_STATE = {
  DRAFT: ['DRAFT', 'Nháp'], PENDING: ['PENDING', 'Chờ rà soát'], RETURNED: ['RETURNED', 'Trả lại'],
  CHO_KY: ['DAT', 'Đã rà soát'], APPROVED: ['APPROVED', 'Đã duyệt'], ACTIVE: ['ACTIVE', 'Hiệu lực'], CANCELLED: ['CANCELLED', 'Đã hủy'], REJECTED: ['REJECTED', 'Từ chối'],
};

// onPick(line): bấm mã để xem lịch sử thay đổi số của dòng.
export default function L8AllocationTable({ status, lines, total, onPick }) {
  const [full, setFull] = useState(false);
  const [search, setSearch] = useState('');
  const monthly = full && lines.some((l) => l.months);
  const extra = full ? [...new Set(lines.flatMap((l) => Object.keys(l.attributes || {})))] : [];
  const keyword = search.trim().toLowerCase();
  const shown = keyword
    ? lines.filter((l) => [l.costCode, l.costName, l.budgetLevel, l.costCenter, l.projectCode].some((v) => String(v || '').toLowerCase().includes(keyword)))
    : lines;
  const [badge, label] = LINE_STATE[status] || [status, status];
  const before = 2 + (full ? 4 + extra.length + (monthly ? 12 : 0) : 0);

  return (
    <section className="card table-card">
      <div className="toolbar">
        <h3>Chi tiết phân bổ ngân sách (L8)</h3>
        <span className="spacer" />
        <div className="search">
          <Icon name="search" size={16} />
          <input aria-label="Tìm mã hoặc diễn giải" placeholder="Tìm mã hoặc diễn giải" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button type="button" className="outline" aria-pressed={full} onClick={() => setFull(!full)}>{full ? 'Thu gọn cột' : 'Xem đủ cột'}</button>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Mã (L8)</th><th>Diễn giải / Nội dung</th>
              {full && <><th>Cost Center</th><th>Dự án (L10)</th><th>Loại</th></>}
              {extra.map((k) => <th key={k}>{k}</th>)}
              {monthly && MONTHS.map((m) => <th key={m} className="num">{m}</th>)}
              {full && <th className="num">Nguyên tệ</th>}
              <th className="num">Số ngân sách (VND)</th><th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((l) => (
              <tr key={l.id}>
                <td className="l8">{onPick ? <button type="button" className="link-btn" title="Lịch sử thay đổi số" onClick={() => onPick(l)}>{l.costCode}</button> : l.costCode}</td>
                <td>{l.costName || '-'}<small>{[l.budgetLevel, !full && l.costCenter, !full && l.projectCode].filter(Boolean).join(' · ')}</small></td>
                {full && <><td>{l.costCenter}</td><td>{l.projectCode || '-'}</td><td>{l.expenseType}</td></>}
                {extra.map((k) => <td key={k}>{l.attributes[k]}</td>)}
                {monthly && MONTHS.map((m, n) => <td key={m} className="num">{l.months ? money(l.months[n]) : '-'}</td>)}
                {full && <td className="num">{`${money(l.originalAmount)} ${l.currency}`}</td>}
                <td className="num">{money(l.amount)}{!full && l.currency !== 'VND' && <small>{`${money(l.originalAmount)} ${l.currency}`}</small>}</td>
                <td><span className={`badge ${badge}`}>{label}</span></td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={before + (full ? 3 : 2)} className="empty">Không có dòng phù hợp.</td></tr>}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={before + (full ? 1 : 0)}><strong>Tổng cộng</strong> <span className="muted">{`${lines.length} dòng`}</span></td>
              <td className="num"><strong>{money(total)}</strong></td><td />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
