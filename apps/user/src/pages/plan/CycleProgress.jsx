import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../../api';
import { Badge } from '../../status';
import { LEVEL_LABEL } from './PackagePanel';

const DEADLINES = [
  ['departmentSubmit', 'Phòng ban nộp'],
  ['fadReview', 'FAD rà soát'],
  ['groupApproval', 'Khối duyệt'],
  ['seniorApproval', 'Phê duyệt cấp cao'],
];
const day = (s) => s.split('-').reverse().join('/');

const change = (v) => (v === null ? '-' : `${v > 0 ? '+' : ''}${v.toLocaleString('vi-VN')}%`);
const stat = (label, value, note, bad) => <div className="card kpi"><small>{label}</small><h2 className={bad ? 'bad' : ''}>{value}</h2><small>{note}</small></div>;
// Còn từ 7 ngày trở xuống.
const soon = (date, today) => date >= today && (Date.parse(date) - Date.parse(today)) / 86400000 <= 7;

function Changes({ title, rows }) {
  return (
    <div>
      <h4>{title}</h4>
      <table>
        <thead><tr><th>Main Item</th><th className="num">Kế hoạch</th><th className="num">Thực chi năm trước</th><th className="num">Chênh lệch</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}><td>{r.name}</td><td className="num">{money(r.planned)}</td><td className="num">{money(r.actual)}</td><td className={`num ${r.diff < 0 ? 'neg' : ''}`}>{money(r.diff)}</td></tr>
          ))}
          {!rows.length && <tr><td colSpan="4" className="empty">Không có.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

// Tiến độ kỳ ngân sách trong phạm vi người xem.
export default function CycleProgress() {
  const [cycles, setCycles] = useState([]);
  const [year, setYear] = useState(null);
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/budget-cycles').then((list) => {
      setCycles(list);
      setYear((list.find((c) => c.status === 'OPEN') || list[0])?.year || null);
    }).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!year) return;
    setD(null);
    api(`/budget-dashboard?year=${year}`).then(setD).catch((e) => setError(e.message));
  }, [year]);

  if (error) return <div className="alert error" role="alert">{error}</div>;
  if (!d) return null;
  const today = new Date().toLocaleDateString('en-CA');

  const f = d.figures;

  return (
    <div className="card">
      <h3>{`Tiến độ kỳ ngân sách ${year}`} {d.cycle && <Badge status={d.cycle.status} />}</h3>
      <div className="head-actions">
        <select aria-label="Kỳ ngân sách" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {cycles.map((c) => <option key={c.year} value={c.year}>{`Năm ${c.year}`}</option>)}
        </select>
      </div>
      <p className="muted">
        {DEADLINES.filter(([k]) => d.cycle?.deadlines[k]).map(([k, label]) => (
          <span key={k} className={d.cycle.status === 'OPEN' && d.cycle.deadlines[k] < today ? 'neg' : ''}>
            {d.cycle.status === 'OPEN' && soon(d.cycle.deadlines[k], today) && <b>Sắp đến hạn: </b>}
            <span>{label}</span>{`: ${day(d.cycle.deadlines[k])} · `}
          </span>
        ))}
        {d.pack && <span>{`Gói trình v${d.pack.version}, ${LEVEL_LABEL[d.pack.level]}: `}<Badge status={d.pack.status} /></span>}
        {d.pack?.status === 'PENDING' && <span className="neg">{` · Chờ bằng chứng ký duyệt của ${LEVEL_LABEL[d.pack.level]}`}</span>}
      </p>
      <p>
        {Object.entries(d.counts).map(([status, n]) => <span key={status}><Badge status={status} />{` ${n}  `}</span>)}
        {d.notStarted.length > 0 && <span>{`Chưa lập: ${d.notStarted.join(', ')}`}</span>}
      </p>
      {f.rows.length > 0 && (
        <>
          <div className="stats">
            {stat('Tổng ngân sách (VND)', money(f.total), `Thực chi năm trước ${money(f.actual)} (${f.actualMonths} tháng)`)}
            {stat('So với thực chi năm trước', change(f.changePct), 'Tính trên các phiếu đã lập')}
            {stat('Phòng ban đã nộp', `${f.submitted}/${d.divisionCount}`, `${f.returned} phiếu bị trả lại`)}
            {stat('Dòng chưa giải trình', f.missingNotes, 'Lệch quá ngưỡng hoặc mã mới', f.missingNotes > 0)}
            {stat('Phiếu chưa có minh chứng', f.withoutEvidence, `Trên ${f.rows.length} phiếu`, f.withoutEvidence > 0)}
            {stat('Phần ủy quyền đã nộp', `${f.partsSubmitted}/${f.parts}`, 'Theo Main Item hoặc mã chi phí')}
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Phiếu</th><th>Trạng thái</th><th className="num">Kế hoạch</th><th className="num">Thực chi năm trước</th><th className="num">Chênh lệch</th><th className="num">Chưa giải trình</th><th className="num">Minh chứng</th><th className="num">Ủy quyền đã nộp</th></tr></thead>
              <tbody>
                {f.rows.map((r) => (
                  <tr key={r.id}>
                    <td><Link to={`/plans/${r.id}`}>{`#${r.id} ${r.division}`}</Link></td>
                    <td><Badge status={r.status} /></td>
                    <td className="num">{money(r.total)}</td>
                    <td className="num">{money(r.actual)}</td>
                    <td className="num">{change(r.changePct)}</td>
                    <td className={`num ${r.missingNotes ? 'neg' : ''}`}>{r.missingNotes}</td>
                    <td className="num">{r.evidence}</td>
                    <td className="num">{r.parts ? `${r.partsSubmitted}/${r.parts}` : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid-2">
            <Changes title="Main Item tăng nhiều nhất" rows={f.up} />
            <Changes title="Main Item giảm nhiều nhất" rows={f.down} />
          </div>
        </>
      )}
      {d.mine.length > 0 && (
        <p>
          <b>Chờ bạn: </b>
          {d.mine.map((p) => <span key={p.id}><Link to={`/plans/${p.id}`}>{`#${p.id} ${p.division}`}</Link>{'  '}</span>)}
        </p>
      )}
    </div>
  );
}
