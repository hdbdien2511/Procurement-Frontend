import { useEffect, useState } from 'react';
import { api, money } from '../../api';
import { Icon } from '../../icons';

const PAGE = 10;
const signed = (n) => `${n > 0 ? '+' : ''}${money(n)}`;
const percent = (n) => `${n > 0 ? '+' : ''}${n.toLocaleString('vi-VN')}%`;

// Bảng đối chiếu theo mã L8: số dự toán, thực chi năm trước, biến động và số tệp minh chứng.
// Biến động và ngưỡng lấy từ máy chủ (d.comparison), không tính lại theo quy tắc khác.
export default function CompareGrid({ d, division }) {
  const [files, setFiles] = useState(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    api(`/budget-attachments?planId=${d.id}`).then(setFiles).catch(() => setFiles(null));
  }, [d.id, d.revision]);

  const pct = d.comparison?.variancePct;
  const actuals = new Map((d.comparison?.rows || []).map((r) => [r.costCode, r]));
  const codes = new Map();
  for (const l of d.lines) {
    const row = codes.get(l.costCode) || { costCode: l.costCode, name: l.costName, amount: 0 };
    row.amount += l.amount;
    codes.set(l.costCode, row);
  }
  const rows = [...codes.values()].map((r) => {
    const c = actuals.get(r.costCode);
    // Nhiều phiên bản của một tệp chỉ đếm một.
    const evidence = files && new Set(files.filter((f) => f.category === 'EVIDENCE' && f.costCode === r.costCode).map((f) => f.fileGroup)).size;
    return { ...r, actual: c ? c.actual : null, change: c ? c.changePct : null, evidence };
  });
  const over = rows.filter((r) => r.change !== null && r.change > pct);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const actualTotal = d.comparison?.rows ? rows.reduce((s, r) => s + (r.actual || 0), 0) : null;
  const totalChange = actualTotal > 0 ? Math.round(((total - actualTotal) / actualTotal) * 1000) / 10 : null;
  const first = d.versions[d.versions.length - 1];
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);

  const state = (r) => {
    if (!d.comparison?.rows) return null;
    if (r.change === null) return <span className="badge PENDING">Mã mới</span>;
    return r.change > pct ? <span className="badge PENDING">Cần rà soát</span> : <span className="badge APPROVED">Trong ngưỡng</span>;
  };

  return (
    <section className="card">
      {!d.comparison?.rows && <div className="alert warn">Chưa có thực chi năm trước để so sánh.</div>}
      {(over.length > 0 || first) && (
        <div className="alert warn compare-note">
          <b>{first ? `So sánh v${first.version} với số hiện tại` : `So với thực chi ${d.year - 1}`}</b>
          {over.length > 0 && <span>{`${over.length} mã L8 tăng quá ${pct}% so với thực chi năm trước.`}</span>}
          {first && <span>{`Tổng chênh lệch: ${signed(total - first.total)} VND`}</span>}
        </div>
      )}
      <div className="table-scroll compare-grid">
        <table>
          <thead>
            <tr>
              <th>Mã L8_Code</th><th>Phòng ban / Hạng mục</th>
              <th className="num">{`Dự toán ${d.year} (VND)`}</th>
              <th className="num">{`Thực chi ${d.year - 1} (VND)`}{d.reference && <small>{`${d.reference.months} tháng`}</small>}</th>
              <th className="num">Biến động %</th><th className="num">Bằng chứng</th><th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(at * PAGE, (at + 1) * PAGE).map((r) => (
              <tr key={r.costCode}>
                <td className="l8">{r.costCode}</td>
                <td>{`${division} - ${r.name || r.costCode}`}</td>
                <td className="num">{money(r.amount)}</td>
                <td className="num">{r.actual === null ? '-' : money(r.actual)}</td>
                <td className={`num ${r.change > pct ? 'neg' : ''}`}>{r.change === null ? '-' : percent(r.change)}</td>
                <td className="num">{r.evidence === null ? '-' : <><Icon name="clip" size={14} /> {r.evidence}</>}</td>
                <td>{state(r)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="empty">Chưa có dòng ngân sách.</td></tr>}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}><strong>Tổng cộng</strong></td>
              <td className="num"><strong>{money(total)}</strong></td>
              <td className="num"><strong>{actualTotal === null ? '-' : money(actualTotal)}</strong></td>
              <td className="num">{totalChange === null ? '-' : percent(totalChange)}</td>
              <td /><td />
            </tr>
          </tfoot>
        </table>
      </div>
      {pages > 1 && (
        <div className="row pager">
          <button type="button" className="outline" disabled={at === 0} data-why="Đang ở trang đầu." onClick={() => setPage(at - 1)}>Trang trước</button>
          <span>{`Trang ${at + 1}/${pages}`}</span>
          <button type="button" className="outline" disabled={at === pages - 1} data-why="Đang ở trang cuối." onClick={() => setPage(at + 1)}>Trang sau</button>
        </div>
      )}
    </section>
  );
}
