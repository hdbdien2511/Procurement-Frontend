import { useEffect, useState } from 'react';
import { api, money } from '../../api';
import { Skeleton } from '../../ui';

const change = (r) => (r.planned === null || !r.actual ? '-' : `${r.planned >= r.actual ? '+' : ''}${(((r.planned - r.actual) / r.actual) * 100).toFixed(1)}%`);

// Từng mã chi phí: thực chi năm trước cạnh số dự kiến đang có trong phiếu.
export default function DivisionDetail({ cycle, code }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/budget-cycles/${cycle.id}/divisions/${encodeURIComponent(code)}`).then(setRows).catch((e) => setError(e.message));
  }, [cycle.id, code]);

  if (error) return <div className="alert error">{error}</div>;
  if (!rows) return <Skeleton />;
  if (!rows.length) return <p className="muted">Chưa có thực chi và chưa có số dự kiến. Phát hành thì Phòng ban nhận phiếu trống.</p>;
  return (
    <div className="table-scroll tall">
      <table>
        <thead><tr><th>Mã chi phí</th><th className="num">{`Thực chi ${cycle.year - 1}`}</th><th className="num">{`Dự kiến ${cycle.year}`}</th><th className="num">Chênh lệch</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.costCode}>
              <td>{r.costCode}{r.name && <small>{r.name}</small>}</td>
              <td className="num">{money(r.actual)}</td>
              <td className="num">{r.planned === null ? 'Chưa nhập' : money(r.planned)}</td>
              <td className="num">{change(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
