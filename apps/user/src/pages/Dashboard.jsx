import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { api, money } from '../api';
import { Icon } from '../icons';
import { Skeleton } from '../ui';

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

const percent = (value, total) => (total > 0 ? Math.round((value / total) * 100) : 0);

function compact(n) {
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;
  return money(n);
}

function Donut({ total }) {
  const used = total.actual + total.reserved;
  const base = Math.max(total.budget, used);
  const parts = [
    ['Thực chi', total.actual, 'actual'],
    ['Tạm giữ', total.reserved, 'reserved'],
    ['Còn lại', Math.max(total.remaining, 0), 'remaining'],
  ];
  const radius = 62;
  const length = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" role="img" aria-label={`Đã dùng ${percent(used, total.budget)}% dự toán`}>
        <g transform="rotate(-90 80 80)">
          {parts.map(([name, value, key]) => {
            const size = base > 0 ? (value / base) * length : 0;
            const arc = (
              <circle key={key} className={`arc ${key}`} cx="80" cy="80" r={radius} strokeDasharray={`${Math.max(size - 2, 0)} ${length}`} strokeDashoffset={-offset}>
                <title>{`${name}: ${money(value)} VND`}</title>
              </circle>
            );
            offset += size;
            return arc;
          })}
        </g>
        <text x="80" y="82" className="big">{percent(used, total.budget)}%</text>
        <text x="80" y="102" className="small">đã dùng</text>
      </svg>
      <ul className="legend">
        {parts.map(([name, value, key]) => (
          <li key={key}><i className={key} />{name}<b>{compact(value)}</b></li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ items }) {
  const max = Math.max(...items.map((g) => Math.max(g.budget, g.actual + g.reserved)), 1);
  return (
    <div>
      {items.map((g) => {
        const used = percent(g.actual + g.reserved, g.budget);
        const tip = `${g.name} - Dự toán ${money(g.budget)}, thực chi ${money(g.actual)}, tạm giữ ${money(g.reserved)}, còn lại ${money(g.remaining)} VND`;
        return (
          <div className="bar-row" key={g.name} title={tip}>
            <span>{g.name}</span>
            <div className="track">
              <div className="total" style={{ width: `${(g.budget / max) * 100}%` }} />
              <div className="stack">
                <i className="actual" style={{ width: `${(g.actual / max) * 100}%` }} />
                <i className="reserved" style={{ width: `${(g.reserved / max) * 100}%` }} />
              </div>
            </div>
            <small className={used >= WARN_PERCENT ? 'neg' : 'muted'}>{used >= WARN_PERCENT ? '⚠ ' : ''}{used}%</small>
          </div>
        );
      })}
      <div className="keys"><i className="actual" />Thực chi<i className="reserved" />Tạm giữ<i className="remaining" />Dự toán</div>
    </div>
  );
}

export default function Dashboard({ todo = [] }) {
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [pending, setPending] = useState([]);
  const [year, setYear] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/budget-control')
      .then(setData)
      .catch((e) => setError(e.message));
    Promise.all([api('/budget-plans?status=PENDING'), can('budget_adjustment.view') ? api('/budget-adjustments') : []])
      .then(([plans, adjustments]) => setPending([
        ...plans.filter((p) => p.canDecide).map((p) => ({ key: `p${p.id}`, to: `/plans/${p.id}`, title: `Dự toán ${p.division} ${p.year}`, note: `${money(p.total)} VND` })),
        ...adjustments.filter((a) => a.canDecide).map((a) => ({ key: `a${a.id}`, to: '/adjustments', title: `Điều chỉnh #${a.id}`, note: `${money(a.amount)} VND` })),
      ]))
      .catch(() => setPending([]));
  }, []);

  if (error) return <div className="alert error">{error}</div>;
  if (!data) return <Skeleton />;

  // Phiếu và điều chỉnh đã liệt kê từng cái; các việc khác gộp theo loại, giống chuông.
  const others = todo.filter(([to]) => !['/plans', '/adjustments', '/quan-tri/roadmap'].includes(to))
    .map(([to, title, n]) => ({ key: to, to, title, note: `${n} việc` }));
  const waiting = [...pending, ...others];
  const years = [...new Set(data.rows.map((r) => r.year))].sort((a, b) => b - a);
  const current = Number(year) || years[0];
  const rows = data.rows.filter((r) => r.year === current).map((r) => ({ ...r, project: r.projectCode || '(không dự án)' }));
  const total = rows.length ? groupBy(rows, 'year')[0] : { budget: 0, reserved: 0, actual: 0, remaining: 0 };
  const cards = [
    ['Dự toán', total.budget, 'wallet', 'blue', 'ngân sách đang hiệu lực'],
    ['Tạm giữ', total.reserved, 'lock', 'violet', `${percent(total.reserved, total.budget)}% dự toán`],
    ['Thực chi', total.actual, 'check', 'teal', `${percent(total.actual, total.budget)}% dự toán`],
    ['Còn lại', total.remaining, 'gauge', total.remaining < 0 ? 'red' : 'amber', `${percent(total.remaining, total.budget)}% dự toán`],
  ];

  return (
    <>
      <div className="page-head">
        <h2>Tổng quan ngân sách {current || ''}</h2>
        {years.length > 0 && (
          <select aria-label="Năm" value={current} onChange={(e) => setYear(e.target.value)}>
            {years.map((y) => <option key={y} value={y}>Năm {y}</option>)}
          </select>
        )}
      </div>
      <div className="stats">
        {cards.map(([name, value, icon, tone, note]) => (
          <div className="card stat" key={name}>
            <span className={`chip ${tone}`}><Icon name={icon} size={22} /></span>
            <div>
              <small>{name}</small>
              <strong title={`${money(value)} VND`}>{compact(value)}</strong>
              <small>{note}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="grid-3">
        <div className="card">
          <h3>Cơ cấu sử dụng</h3>
          {rows.length ? <Donut total={total} /> : <p className="muted">Chưa có ngân sách đang hiệu lực.</p>}
        </div>
        {rows.length > 0 && <div className="card"><h3>Theo Phòng ban</h3><Bars items={groupBy(rows, 'division')} /></div>}
        <div className="card">
          <h3>Việc chờ bạn <span className="count">{pending.length + todo.filter(([to]) => !['/plans', '/adjustments', '/quan-tri/roadmap'].includes(to)).reduce((s, [, , n]) => s + n, 0)}</span></h3>
          {waiting.map((p) => (
            <Link className="todo" key={p.key} to={p.to}>
              <span className="chip blue"><Icon name="file" size={18} /></span>
              <span>{p.title}<small>{p.note}</small></span>
              <b>›</b>
            </Link>
          ))}
          {!waiting.length && <p className="muted">Không có hồ sơ nào đang chờ bạn.</p>}
        </div>
      </div>

      {rows.length > 0 && (
        <>
          <div className="grid-2">
            <div className="card"><h3>Theo BAU / NEW</h3><Bars items={groupBy(rows, 'expenseType')} /></div>
            <div className="card"><h3>Theo dự án (L10)</h3><Bars items={groupBy(rows, 'project')} /></div>
          </div>
          <div className="grid-1-2">
            <div className="card"><h3>Theo mã chi phí (L8)</h3><Bars items={groupBy(rows, 'costCode')} /></div>
          <div className="card">
            <h3>Chi tiết theo Phòng ban (VND)</h3>
            <table>
              <thead><tr><th>Phòng ban</th><th className="num">Dự toán</th><th className="num">Tạm giữ</th><th className="num">Thực chi</th><th className="num">Còn lại</th></tr></thead>
              <tbody>
                {groupBy(rows, 'division').map((g) => (
                  <tr key={g.name}>
                    <td>{g.name}</td><td className="num">{money(g.budget)}</td><td className="num">{money(g.reserved)}</td>
                    <td className="num">{money(g.actual)}</td><td className={`num ${g.remaining < 0 ? 'neg' : ''}`}>{money(g.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </>
      )}
    </>
  );
}
