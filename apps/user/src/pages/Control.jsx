import { useEffect, useState } from 'react';
import { api, money } from '../api';

export default function Control() {
  const [data, setData] = useState(null);
  const [year, setYear] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/budget-control' + (year ? `?year=${year}` : ''))
      .then(setData)
      .catch((e) => setError(e.message));
  }, [year]);

  return (
    <>
      <h2>Budget Control</h2>
      <div className="row">
        <label>Năm<input value={year} onChange={(e) => setYear(e.target.value)} placeholder="tất cả" /></label>
      </div>
      {error && <div className="error">{error}</div>}
      <table>
        <thead>
          <tr>
            <th>Năm</th><th>Khối</th><th>Code chi phí</th><th>Cost Center</th><th>Dự án</th>
            <th className="num">Dự toán</th><th className="num">Tạm giữ</th><th className="num">Thực chi</th><th className="num">Còn lại</th>
          </tr>
        </thead>
        <tbody>
          {data?.rows.map((r) => (
            <tr key={r.lineId}>
              <td>{r.year}</td><td>{r.division}</td><td>{r.costCode}</td><td>{r.costCenter}</td><td>{r.projectCode || 'BAU'}</td>
              <td className="num">{money(r.budget)}</td><td className="num">{money(r.reserved)}</td>
              <td className="num">{money(r.actual)}</td>
              <td className={`num ${r.remaining < 0 ? 'neg' : ''}`}>{money(r.remaining)}</td>
            </tr>
          ))}
          {data && data.rows.length === 0 && <tr><td colSpan={9} className="muted">Chưa có ngân sách đang hiệu lực.</td></tr>}
        </tbody>
        {data && data.rows.length > 0 && (
          <tfoot>
            <tr>
              <td colSpan={5}><strong>Tổng</strong></td>
              <td className="num"><strong>{money(data.totals.budget)}</strong></td>
              <td className="num"><strong>{money(data.totals.reserved)}</strong></td>
              <td className="num"><strong>{money(data.totals.actual)}</strong></td>
              <td className="num"><strong>{money(data.totals.remaining)}</strong></td>
            </tr>
          </tfoot>
        )}
      </table>
    </>
  );
}
