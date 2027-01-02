import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../../api';
import { Badge, CycleBadge } from '../../status';
import { Modal, Skeleton } from '../../ui';
import { CycleForm } from '../BudgetCycles';
import ActualsPanel from './ActualsPanel';
import { Prepare } from './CycleTasks';
import ForecastView from './ForecastView';
import PlanLink from './PlanLink';
import PublishCycleModal from './PublishCycleModal';
import { Icon } from '../../icons';
import DeadlineCard from './DeadlineCard';
import { LEVEL_LABEL } from './PackagePanel';
import { Kpis, Rail } from '../../workspace';

const day = (s) => s.split('-').reverse().join('/');

const change = (v) => (v === null ? '-' : `${v > 0 ? '+' : ''}${v.toLocaleString('vi-VN')}%`);
const stat = (label, value, note, bad) => ({ label, value, note, bad });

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

const VIEW_LABEL = { FAD: 'FAD điều phối', LEADER: 'Trưởng đơn vị', DELEGATE: 'Việc được giao', DIRECTOR: 'Giám đốc Khối', SENIOR: 'Phê duyệt cấp cao', VIEWER: 'Theo dõi' };
const ACTIONS = {
  FAD: [['/budget-cycles', 'Tạo kỳ, phát hành'], ['/consolidation', 'Tổng hợp, gói trình']],
  LEADER: [], DELEGATE: [], VIEWER: [],
  DIRECTOR: [['/consolidation', 'Xem bảng tổng hợp']],
  SENIOR: [['/consolidation', 'Mở gói trình, ghi quyết định']],
};
const LEVELS = ['CEO', 'BOARD', 'AGM'];
const proofs = (pack) => (pack ? `${pack.decisions.length}/${LEVELS.length}` : '-');

const totalStat = (f) => stat('Tổng ngân sách (VND)', money(f.total), `Thực chi năm trước ${money(f.actual)} (${f.actualMonths} tháng)`);
const changeStat = (f) => stat('So với thực chi năm trước', change(f.changePct), 'Tính trên các phiếu đã lập');
const noteStat = (f) => stat('Dòng chưa giải trình', f.missingNotes, 'Lệch quá ngưỡng hoặc mã mới', f.missingNotes > 0);

function PlanTable({ rows }) {
  return (
    <div className="table-scroll">
      <table>
        <thead><tr><th>Phiếu</th><th>Trạng thái</th><th className="num">Kế hoạch</th><th className="num">Thực chi năm trước</th><th className="num">Chênh lệch</th><th className="num">Chưa giải trình</th><th className="num">Minh chứng</th><th className="num">Ủy quyền đã nộp</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><PlanLink to={`/plans/${r.id}`}>{`#${r.id} ${r.division}`}</PlanLink></td>
              <td><Badge status={r.status} /></td>
              <td className="num">{money(r.total)}</td>
              <td className="num">{money(r.actual)}</td>
              <td className="num">{change(r.changePct)}</td>
              <td className={`num ${r.missingNotes ? 'neg' : ''}`}>{r.missingNotes}</td>
              <td className="num">{r.evidence}</td>
              <td className="num">{r.parts ? `${r.partsSubmitted}/${r.parts}` : '-'}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan="8" className="empty">Chưa có phiếu nào.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

// Chuyên viên được ủy quyền: phần của mình, hạn và trạng thái nộp.
function DelegateView({ d, today }) {
  const open = d.parts.filter((p) => !p.submitted);
  const next = open.map((p) => p.dueAt).filter(Boolean).sort()[0];
  return (
    <>
      <Kpis items={[
        stat('Phần được giao', d.parts.length, `${d.parts.length - open.length} phần đã nộp`),
        stat('Chưa nộp', open.length, 'Nhập số, minh chứng rồi nộp', open.length > 0),
        noteStat(d.figures),
        stat('Hạn gần nhất', next ? day(next) : '-', next && next < today ? 'Đã quá hạn' : 'Theo phân công', next && next <= today),
      ]} />
      <div className="table-scroll">
        <table>
          <thead><tr><th>Phiếu</th><th>Phần được giao</th><th>Hạn</th><th className="num">Đã lập (VND)</th><th>Tiến độ</th></tr></thead>
          <tbody>
            {d.parts.map((p) => (
              <tr key={`${p.planId}|${p.scope}`}>
                <td><PlanLink to={`/plans/${p.planId}`}>{`#${p.planId} ${p.division}`}</PlanLink></td>
                <td>{p.scope}</td>
                <td className={!p.submitted && p.dueAt && p.dueAt < today ? 'neg' : ''}>{p.dueAt ? day(p.dueAt) : '-'}</td>
                <td className="num">{money(p.total)}</td>
                <td>{p.submitted ? 'Đã nộp' : 'Chưa nộp'}</td>
              </tr>
            ))}
            {!d.parts.length && <tr><td colSpan="5" className="empty">Bạn chưa được giao phần nào.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

// CEO, HĐQT, ĐHĐCĐ hoặc đầu mối ghi nhận.
function SeniorView({ d }) {
  const { pack, figures: f } = d;
  if (!pack) return <p className="muted">Chưa có gói trình cho năm này.</p>;
  return (
    <>
      <Kpis items={[
        stat('Tổng gói trình (VND)', money(pack.total), `Phiên bản v${pack.version}`),
        stat('Chênh lệch so với thực chi', money(pack.total - f.actual), `Thực chi năm trước ${money(f.actual)}`),
        stat('Bằng chứng đã đính', proofs(pack), pack.status === 'PENDING' ? `Chờ ${LEVEL_LABEL[pack.level]}` : 'Đã có kết quả', pack.status === 'PENDING'),
        stat('Lần bị từ chối', pack.rejections.length, 'Các phiên bản trước và hiện tại'),
      ]} />
      <table>
        <thead><tr><th>Cấp</th><th>Kết quả</th><th>Văn bản</th></tr></thead>
        <tbody>
          {LEVELS.map((level) => {
            const done = pack.decisions.find((x) => x.level === level);
            return (
              <tr key={level}>
                <td>{LEVEL_LABEL[level]}</td>
                <td>{done ? <Badge status={done.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'} /> : 'Chưa có bằng chứng'}</td>
                <td>{done ? done.documentNo : '-'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {pack.rejections.length > 0 && (
        <>
          <h4>Lịch sử bị từ chối</h4>
          <ul>{pack.rejections.map((r) => <li key={`${r.version}|${r.level}`}>{`v${r.version}, ${LEVEL_LABEL[r.level]}: ${r.reason}`}</li>)}</ul>
        </>
      )}
      <div className="grid-2">
        <Changes title="Main Item tăng nhiều nhất" rows={f.up} />
        <Changes title="Main Item giảm nhiều nhất" rows={f.down} />
      </div>
    </>
  );
}

// Kỳ chưa có phiếu nào: thay hàng thẻ số 0 bằng các việc khởi tạo. Chỉ việc kế tiếp có nút nổi.
function StartTasks({ cycle, canManage, onTask, onForecast, refresh }) {
  const [divisions, setDivisions] = useState([]);
  const [failed, setFailed] = useState('');
  // Đóng cửa sổ forecast thì bảng cập nhật tại chỗ.
  useEffect(() => {
    if (!canManage || cycle.status === 'CLOSED') return;
    api(`/budget-cycles/${cycle.id}/divisions`).then(setDivisions).catch((e) => setFailed(e.message));
  }, [cycle.id, cycle.status, canManage, refresh]);
  if (cycle.status === 'CLOSED') return <p className="empty">Kỳ đã khóa, không có phiếu nào.</p>;
  const due = cycle.deadlines.departmentSubmit;
  const actuals = cycle.previousActualDivisions > 0;
  const ready = divisions.filter((x) => x.forecast && !x.forecast.problem).length;
  // Phòng ban có thực chi lên đầu.
  const listed = [...divisions].sort((a, b) => (b.actual || 0) - (a.actual || 0));
  const tasks = [
    ['edit', 'Đặt hạn nộp và ngưỡng giải trình', Boolean(due), due ? `Phòng ban nộp trước ${day(due)}.` : 'Chưa đặt hạn Phòng ban nộp.', 'Sửa hạn & ngưỡng'],
    ['actuals', 'Nạp thực chi năm trước làm số so sánh', actuals, actuals ? 'Đã có thực chi năm trước.' : 'Chưa có thực chi năm trước. Vẫn phát hành được, nhưng phiếu không có số để so sánh.', 'Nạp thực chi Excel'],
    ...(canManage ? [['forecast', `Lập forecast ${cycle.year} cho Phòng ban`, ready > 0, failed || `${ready}/${divisions.length} Phòng ban đủ forecast. Chỉ phát hành được Phòng ban đã đủ.`]] : []),
    ['publish', 'Phát hành cho Phòng ban lập dự toán', false, 'Chưa có phiếu nào trong kỳ này.', 'Phát hành kỳ'],
  ];
  const next = tasks.findIndex((t) => !t[2]);
  return (
    <ol className="task-list">
      {tasks.map(([key, title, done, detail, label], i) => (
        <li key={key} className={i === next ? 'is-current' : done ? 'is-done' : ''} aria-current={i === next ? 'step' : undefined}>
          <b aria-hidden="true">{done ? <Icon name="check" size={14} /> : i + 1}</b>
          <div className="task-text">
            <h4>{title}{i === next && <span className="badge IN_PROGRESS">Việc cần làm</span>}</h4>
            <p>{detail}</p>
          </div>
          {canManage && label && (
            <div className="task-actions">
              <button type="button" className={i === next ? '' : 'outline'} onClick={() => onTask(key)}>{label}</button>
            </div>
          )}
          {key === 'forecast' && listed.length > 0 && <div className="task-body"><Prepare cycle={cycle} divisions={listed} canDraft={canManage} onForecast={onForecast} /></div>}
        </li>
      ))}
    </ol>
  );
}

// Tổng quan kỳ ngân sách theo vai trò, trong phạm vi người xem.
export default function CycleProgress({ canManage }) {
  const [cycles, setCycles] = useState([]);
  const [year, setYear] = useState(null);
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [view, setView] = useState(null);
  const [empty, setEmpty] = useState(false);
  const [task, setTask] = useState(null);
  const [forecastOf, setForecastOf] = useState(null);
  const [seen, setSeen] = useState(0);
  const closeTask = useCallback(() => setTask(null), []);

  useEffect(() => {
    api('/budget-cycles').then((list) => {
      setCycles(list);
      setEmpty(!list.length);
      setYear((list.find((c) => c.status === 'OPEN') || list[0])?.year || null);
    }).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!year) return;
    setD(null);
    api(`/budget-dashboard?year=${year}`).then(setD).catch((e) => setError(e.message));
  }, [year]);

  // Làm xong một việc thì tải lại số tại chỗ, cửa sổ và góc nhìn đang mở giữ nguyên.
  const reload = () => {
    setSeen((n) => n + 1);
    api('/budget-cycles').then((list) => { setCycles(list); setEmpty(!list.length); }).catch((e) => setError(e.message));
    api(`/budget-dashboard?year=${year}`).then(setD).catch((e) => setError(e.message));
  };

  if (error) return <div className="alert error" role="alert">{error}</div>;
  if (empty) return <div className="card"><p className="empty">Chưa có kỳ ngân sách nào. FAD tạo kỳ ở màn Kỳ ngân sách.</p></div>;
  if (!d) return <Skeleton />;
  const today = new Date().toLocaleDateString('en-CA');
  const views = d.views || ['VIEWER'];
  const current = views.includes(view) ? view : views[0];
  const f = d.figures;
  const cycle = cycles.find((c) => c.year === year);
  const noPlans = !f?.rows?.length;

  return (
    <>
    <div className="card">
      <h3>{`Tổng quan kỳ ngân sách ${year}`} {d.cycle && <CycleBadge status={d.cycle.status} />}</h3>
      <div className="head-actions">
        <select aria-label="Kỳ ngân sách" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {cycles.map((c) => <option key={c.year} value={c.year}>{`Năm ${c.year}`}</option>)}
        </select>
        {ACTIONS[current].map(([to, label]) => <Link key={to} className="btn outline" to={to}>{label}</Link>)}
      </div>
      {views.length > 1 && (
        <div className="tabs" role="group" aria-label="Góc nhìn">
          {views.map((v) => <button key={v} type="button" className={v === current ? 'on' : ''} onClick={() => setView(v)}>{VIEW_LABEL[v]}</button>)}
        </div>
      )}
      {current === 'DELEGATE' && <DelegateView d={d} today={today} />}
      {current === 'SENIOR' && <SeniorView d={d} />}
      {noPlans && current === 'FAD' && cycle && <StartTasks cycle={cycle} canManage={canManage} onTask={setTask} onForecast={setForecastOf} refresh={seen} />}
      {noPlans && ['LEADER', 'DIRECTOR', 'VIEWER'].includes(current) && <p className="empty">Chưa có phiếu nào trong kỳ này.</p>}
      {!noPlans && current === 'FAD' && (
        <>
          <p>
            {Object.entries(d.counts).map(([status, n]) => <span key={status}><Badge status={status} />{` ${n}  `}</span>)}
            {d.notStarted.length > 0 && <span>{`Chưa lập: ${d.notStarted.join(', ')}`}</span>}
          </p>
          <Kpis items={[
            stat('Phòng ban đã nộp', `${f.submitted}/${d.divisionCount}`, `${f.returned} phiếu bị trả lại`),
            totalStat(f),
            changeStat(f),
            stat('Bằng chứng cấp cao', proofs(d.pack), d.pack ? `Gói v${d.pack.version}` : 'Chưa lập gói trình', d.pack?.status === 'PENDING'),
          ]} />
          <PlanTable rows={f.rows} />
        </>
      )}
      {!noPlans && current === 'LEADER' && (
        <>
          <Kpis items={[
            stat('Phần ủy quyền đã nộp', `${f.partsSubmitted}/${f.parts}`, 'Theo Main Item hoặc mã chi phí'),
            noteStat(f),
            stat('Phiếu chưa có minh chứng', f.withoutEvidence, `Trên ${f.rows.length} phiếu`, f.withoutEvidence > 0),
            stat('Phiếu bị trả lại', f.returned, 'Cần xử lý và gửi lại', f.returned > 0),
          ]} />
          <PlanTable rows={f.rows} />
        </>
      )}
      {!noPlans && current === 'DIRECTOR' && (
        <>
          <Kpis items={[
            totalStat(f),
            changeStat(f),
            stat('Phiếu đã qua GĐNV', `${f.submitted}/${f.rows.length}`, 'Đang duyệt hoặc đã duyệt'),
            noteStat(f),
          ]} />
          <PlanTable rows={f.rows} />
          <div className="grid-2">
            <Changes title="Main Item tăng nhiều nhất" rows={f.up} />
            <Changes title="Main Item giảm nhiều nhất" rows={f.down} />
          </div>
        </>
      )}
      {!noPlans && current === 'VIEWER' && (
        <>
          <Kpis items={[totalStat(f), changeStat(f)]} />
          <PlanTable rows={f.rows} />
        </>
      )}
      {!noPlans && current === 'FAD' && (
        <div className="grid-2">
          <Changes title="Main Item tăng nhiều nhất" rows={f.up} />
          <Changes title="Main Item giảm nhiều nhất" rows={f.down} />
        </div>
      )}
    </div>
    {task === 'edit' && cycle && <CycleForm cycle={cycle} onClose={closeTask} onSaved={() => { setTask(null); reload(); }} />}
    {task === 'actuals' && cycle && (
      <Modal title="Thực chi theo tháng" wide onClose={closeTask}>
        <ActualsPanel initialYear={cycle.year - 1} onImported={reload} />
      </Modal>
    )}
    {task === 'publish' && cycle && <PublishCycleModal cycle={cycle} onClose={closeTask} onForecast={setForecastOf} refresh={seen} onDone={reload} />}
    {forecastOf && cycle && (
      <ForecastView key={forecastOf} cycle={cycle} code={forecastOf} onBack={() => setForecastOf(null)} onChanged={reload}
        onPublish={() => { setForecastOf(null); setTask('publish'); }} />
    )}
    <Rail><DeadlineCard cycle={d.cycle} /></Rail>
    </>
  );
}
