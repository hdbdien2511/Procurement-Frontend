import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { Badge } from '../../status';
import { LEVEL_LABEL } from './PackagePanel';

const DEADLINES = [
  ['departmentSubmit', 'Phòng ban nộp'],
  ['fadReview', 'FAD rà soát'],
  ['groupApproval', 'Khối duyệt'],
  ['seniorApproval', 'Phê duyệt cấp cao'],
];
const day = (s) => s.split('-').reverse().join('/');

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
            <span>{label}</span>{`: ${day(d.cycle.deadlines[k])} · `}
          </span>
        ))}
        {d.pack && <span>{`Gói trình v${d.pack.version}, ${LEVEL_LABEL[d.pack.level]}: `}<Badge status={d.pack.status} /></span>}
      </p>
      <p>
        {Object.entries(d.counts).map(([status, n]) => <span key={status}><Badge status={status} />{` ${n}  `}</span>)}
        {d.notStarted.length > 0 && <span>{`Chưa lập: ${d.notStarted.join(', ')}`}</span>}
      </p>
      {d.mine.length > 0 && (
        <p>
          <b>Chờ bạn: </b>
          {d.mine.map((p) => <span key={p.id}><Link to={`/plans/${p.id}`}>{`#${p.id} ${p.division}`}</Link>{'  '}</span>)}
        </p>
      )}
    </div>
  );
}
