// Thanh tiến độ 11 bước: 4 thẻ giai đoạn, một dải trạng thái, bảng chi tiết. Dữ liệu từ /budget-plans/progress.
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { day } from './flow';
import './history.css';

const PHASES = [
  { name: 'Phát hành', steps: [1, 2] },
  { name: 'Khối lập ngân sách', steps: [3, 4, 5] },
  { name: 'Rà soát và chốt số', steps: [6, 7, 8] },
  { name: 'Trình và ban hành', steps: [9, 10, 11] },
];
const PHASE_STATE = { done: 'Xong', current: 'Đang làm', todo: 'Chưa tới' };

const phaseState = (steps) => {
  if (steps.every((s) => s.state === 'done')) return 'done';
  return steps.some((s) => s.state !== 'todo') ? 'current' : 'todo';
};

const remaining = (n) => {
  if (n > 0) return `còn ${n} ngày`;
  return n === 0 ? 'đến hạn hôm nay' : `quá hạn ${-n} ngày`;
};

// Chữ và ngày tách nhau để chữ được dịch.
const withDate = (label, date) => <><span>{label}</span>{date ? ` ${day(date)}` : ''}</>;
const progressText = (s) => {
  if (s.state === 'done') return withDate('Xong', s.doneAt);
  if (s.state === 'current') return withDate(s.dueAt ? 'Đang làm, hạn' : 'Đang làm', s.dueAt);
  return withDate(s.dueAt ? 'Chưa tới, hạn' : 'Chưa tới', s.dueAt);
};

export default function StageProgress({ year, division, refreshKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setError('');
    api(`/budget-plans/progress?year=${year}&division=${encodeURIComponent(division)}`)
      .then((r) => { if (live) setData(r); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [year, division, refreshKey]);

  if (error) return <div className="alert error" role="alert">{error}</div>;
  if (!data || data.division !== division || data.year !== Number(year)) return <p className="muted">Đang tải tiến độ...</p>;
  const now = data.steps.find((s) => s.state === 'current');

  return (
    <nav className="stage-progress" aria-label="Tiến độ quy trình">
      <ol className="sp-phases">
        {PHASES.map((phase, i) => {
          const steps = data.steps.filter((s) => phase.steps.includes(s.step));
          const state = phaseState(steps);
          return (
            <li key={phase.name} className={`is-${state}`}>
              <div className="sp-head"><b>{`${i + 1}. `}<span>{phase.name}</span></b><small>{PHASE_STATE[state]}</small></div>
              <ol className="sp-steps">
                {steps.map((s) => (
                  <li key={s.step} className={`is-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
                    <i aria-hidden="true" />{`${s.step}. `}<span>{s.job}</span>
                  </li>
                ))}
              </ol>
            </li>
          );
        })}
      </ol>
      <div className="sp-status">
        {now ? (
          <>
            <p><small>{`Phòng ${division} đang ở`}</small><b>{`Bước ${now.step} · `}<span>{now.job}</span></b></p>
            <p><small>Đang chờ</small><b>{data.waiting.length ? data.waiting.join(', ') : 'Chưa gán'}</b></p>
            <p>
              <small>Hạn</small><b>{data.deadline ? day(data.deadline) : '-'}</b>
              {data.daysLeft !== null && <em className={data.daysLeft < 0 ? 'late' : ''}>{remaining(data.daysLeft)}</em>}
            </p>
            <p><small>Sau bước này</small><b>{data.next ? data.next.job : '-'}</b></p>
          </>
        ) : (
          <p><small><span>Phòng ban</span>{` ${division}`}</small><b>{data.rejected ? 'Phiếu bị từ chối' : 'Đã ban hành'}</b></p>
        )}
        <details>
          <summary>{`Xong ${data.done}/11 · Chi tiết`}</summary>
          <div className="sp-all">
            <table>
              <thead><tr><th>Bước</th><th>Việc</th><th>Vai trò</th><th>Nhân sự</th><th>Tiến độ</th></tr></thead>
              <tbody>
                {data.steps.map((s) => (
                  <tr key={s.step} className={s.state === 'current' ? 'cur' : ''}>
                    <td>{s.step}</td>
                    <td>{s.job}</td>
                    <td>{s.role}</td>
                    <td>{s.people.length ? s.people.map((name) => <div key={name}>{name}</div>) : 'Chưa gán'}</td>
                    <td>{progressText(s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </nav>
  );
}
