import { money } from '../../api';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

// Bảng mã chi phí x 12 tháng. rows: [{costCode, name, month, amount}].
export default function MonthGrid({ rows }) {
  const codes = new Map();
  for (const r of rows) {
    const item = codes.get(r.costCode) || { name: r.name, months: {}, total: 0 };
    item.months[r.month] = (item.months[r.month] || 0) + r.amount;
    item.total += r.amount;
    codes.set(r.costCode, item);
  }
  const sum = (m) => [...codes.values()].reduce((s, x) => s + (x.months[m] || 0), 0);
  return (
    <div className="table-scroll tall">
      <table className="month-grid">
        <thead><tr><th>Mã chi phí</th>{MONTHS.map((m) => <th key={m} className="num">{`T${m}`}</th>)}<th className="num">Cả năm (VND)</th></tr></thead>
        <tbody>
          {[...codes].sort(([a], [b]) => a.localeCompare(b)).map(([code, item]) => (
            <tr key={code}>
              <th scope="row">{code}{item.name && <small>{item.name}</small>}</th>
              {MONTHS.map((m) => <td key={m} className="num">{item.months[m] ? money(item.months[m]) : '-'}</td>)}
              <td className="num"><b>{money(item.total)}</b></td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><th scope="row">Tổng</th>{MONTHS.map((m) => <td key={m} className="num">{sum(m) ? money(sum(m)) : '-'}</td>)}<td className="num"><b>{money(rows.reduce((s, r) => s + r.amount, 0))}</b></td></tr></tfoot>
      </table>
    </div>
  );
}
