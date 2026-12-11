import { useEffect, useState } from 'react';
import { api, money } from '../api';

// Ngưỡng cảnh báo tạm, chờ FAD xác nhận.
const WARN_PERCENT = 90;

function groupBy(rows, key) {
  const groups = new Map();
  rows.forEach((r) => {
    const g = groups.get(r[key]) || { name: r[key], budget: 0, reserved: 0, actual: 0, remaining: 0 };
    ['budget', 'reserved', 'actual', 'remaining'].forEach((k) => { g[k] += r[k]; });
    groups.set(r[key], g);
  });
  return [...groups.values()].sort((a, b) => b.budget - a.budget);
}

const percent = (g) => (g.budget > 0 ? Math.round(((g.reserved + g.actual) / g.budget) * 100) : 0);

function Usage({ title, label, items }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <table>
        <thead>
          <tr>
            <th>{label}</th><th className="num">Dự toán</th><th className="num">Tạm giữ</th><th className="num">Thực chi</th>
            <th className="num">Còn lại</th><th>Đã dùng</th>
          </tr>
        </thead>
        <tbody>
          {items.map((g) => (
            <tr key={g.name}>
              <td>{g.name}</td>
              <td className="num">{money(g.budget)}</td>
              <td className="num">{money(g.reserved)}</td>
              <td className="num">{money(g.actual)}</td>
              <td className={`num ${g.remaining < 0 ? 'neg' : ''}`}>{money(g.remaining)}</td>
              <td>
                <div className="meter">
                  <span className={percent(g) >= WARN_PERCENT ? 'warn' : ''} style={{ width: `${Math.min(percent(g), 100)}%` }} />
                </div>
                <small className={percent(g) >= WARN_PERCENT ? 'neg' : 'muted'}>
                  {percent(g)}%{percent(g) >= WARN_PERCENT ? ' - cảnh báo' : ''}
                </small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [year, setYear] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/budget-control')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="error">{error}</div>;
  if (!data) return <p>Đang tải...</p>;

  const years = [...new Set(data.rows.map((r) => r.year))].sort((a, b) => b - a);
  const current = Number(year) || years[0];
  const rows = data.rows.filter((r) => r.year === current);
  if (!rows.length) return <p className="muted">Chưa có ngân sách đang hiệu lực.</p>;

  const total = groupBy(rows, 'year')[0];
  const cards = [
    ['Dự toán', total.budget],
    ['Tạm giữ', total.reserved],
    ['Thực chi', total.actual],
    ['Còn lại', total.remaining],
  ];

  return (
    <>
      <h2>Tổng quan ngân sách {current}</h2>
      <div className="row">
        <label>
          Năm
          <select value={current} onChange={(e) => setYear(e.target.value)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      <div className="stats">
        {cards.map(([name, value]) => (
          <div className="card" key={name}>
            <div className="muted">{name} (VND)</div>
            <strong>{money(value)}</strong>
          </div>
        ))}
      </div>
      <Usage title="Theo Khối" label="Khối" items={groupBy(rows, 'division')} />
      <Usage title="Theo mã chi phí" label="Mã chi phí" items={groupBy(rows, 'costCode')} />
    </>
  );
}
