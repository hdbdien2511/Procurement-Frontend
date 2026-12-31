import { useState } from 'react';
import { money } from '../../api';
import { tr } from '../../i18n';
import { Icon } from '../../icons';
import { notify } from '../../notify';
import { saveFile } from '../../review';
import { downloadCsv } from '../../ui';

const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
const AMOUNTS = ['actual', 'adjust', 'original', 'total', 'next', 'diff'];

// lines: [{costCode, expenseType, amount VND}] đang có trong phiếu. onAdd: chỉ có khi đang sửa phiếu.
export default function BudgetReference({ planId, reference, year, division, lines, onAdd, canAdd }) {
  const [search, setSearch] = useState('');
  const [onlyUsed, setOnlyUsed] = useState(false);
  const planned = new Map();
  for (const l of lines) {
    const p = planned.get(l.costCode) || { amount: 0, type: l.expenseType };
    p.amount += l.amount;
    planned.set(l.costCode, p);
  }
  const all = reference.rows.map((r) => {
    const p = planned.get(r.costCode);
    const type = p?.type || r.expenseType;
    const total = r.original + r.adjust;
    const next = p?.amount || 0;
    return { ...r, type, owner: type === 'NEW' ? `${division}_New` : division, total, next, diff: next - total, inPlan: Boolean(p) };
  });
  const keyword = search.trim().toLowerCase();
  const rows = all.filter((r) => (!onlyUsed || r.inPlan || r.actual || r.total)
    && (!keyword || [r.budgetLevel, r.costCode, r.costName].some((v) => String(v || '').toLowerCase().includes(keyword))));

  const head = ['Budget Control', 'Main Items', 'L8_Code', 'L8_Name', 'BAU/NEW',
    `Actual ${year - 1} (${reference.months}T)`, `Budget ${year - 1} (Adjust)`, `Budget ${year - 1} (Original)`,
    `Total Budget ${year - 1}`, `Budget ${year}`, `B${year} vs B${year - 1}`];
  const cells = (r) => [r.owner, r.budgetLevel || '', r.costCode, r.costName, r.type, ...AMOUNTS.map((k) => r[k])];

  return (
    <div className="card">
      <h3>{tr('Bảng lập ngân sách theo Danh mục')}</h3>
      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={16} />
          <input aria-label="Tìm kiếm" placeholder="Tìm kiếm..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label className="inline"><input type="checkbox" checked={onlyUsed} onChange={(e) => setOnlyUsed(e.target.checked)} /> Chỉ mã có số liệu</label>
        <span className="spacer" />
        <button type="button" className="outline" onClick={() => saveFile(`/budget-plans/${planId}/worksheet`).catch((e) => notify(e.message))}>
          <Icon name="download" size={16} /> Tải file tổng hợp (Excel)
        </button>
        <button type="button" className="outline" onClick={() => downloadCsv(`ngan-sach-${division}-${year}`, head, rows.map(cells))}>
          <Icon name="download" size={16} /> Xuất CSV
        </button>
      </div>
      <div className="table-scroll tall">
        <table>
          <thead>
            <tr>
              {head.map((h, i) => <th key={h} className={i >= 5 ? 'num' : undefined}>{h}</th>)}
              {onAdd && <th />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.costCode}>
                {cells(r).map((v, i) => <td key={head[i]} className={i >= 5 ? 'num' : undefined}>{i >= 5 ? money(v) : v || '-'}</td>)}
                {onAdd && (
                  <td>
                    {!r.inPlan && r.pickable && (!canAdd || canAdd(r.costCode)) && (
                      <button type="button" className="outline" onClick={() => onAdd(r.costCode)}>Thêm</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={12} className="empty">Chưa có dữ liệu.</td></tr>}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}><strong>Tổng cộng</strong></td>
              {AMOUNTS.map((k) => <td key={k} className="num"><strong>{money(sum(rows, k))}</strong></td>)}
              {onAdd && <td />}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
