import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ACTUAL_HEADERS, buildActuals } from '../actualsTemplate';
import { api, money } from '../api';
import { parseText } from '../budgetTemplate';
import { useAuth } from '../auth';
import { ask, askText } from '../dialog';
import { Icon } from '../icons';
import { notify } from '../notify';
import { CycleBadge } from '../status';
import { Alerts, Modal, PageHead, Req, Skeleton, downloadCsv } from '../ui';
import { readXlsx } from '../xlsx';
import CycleFiles from './plan/CycleFiles';
import DeadlineCard from './plan/DeadlineCard';
import PublishCycleModal from './plan/PublishCycleModal';

const DEADLINES = [
  ['departmentSubmit', 'Hạn Phòng ban nộp'],
  ['fadReview', 'Hạn FAD rà soát'],
  ['groupApproval', 'Hạn GĐĐH duyệt'],
  ['seniorApproval', 'Hạn trình cấp cao'],
];
const vnDate = (s) => (s ? s.split('-').reverse().join('/') : '-');

function CycleForm({ cycle, onClose, onSaved }) {
  const [year, setYear] = useState(cycle?.year || new Date().getFullYear() + 1);
  const [deadlines, setDeadlines] = useState(cycle?.deadlines || {});
  const [variance, setVariance] = useState(cycle?.variancePct ?? 10);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = { deadlines: Object.fromEntries(Object.entries(deadlines).filter(([, v]) => v)), variancePct: Number(variance) };
    try {
      if (cycle) await api(`/budget-cycles/${cycle.id}`, { method: 'PUT', body });
      else await api('/budget-cycles', { method: 'POST', body: { year: Number(year), ...body } });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={cycle ? `Sửa kỳ ngân sách ${cycle.year}` : 'Tạo kỳ ngân sách'} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Năm ngân sách<Req /></span><input type="number" required min="2000" max="2100" disabled={!!cycle} value={year} onChange={(e) => setYear(e.target.value)} /></label>
        <label><span>Ngưỡng phải giải trình (%)<Req /></span><input type="number" required min="0" max="1000" step="0.5" value={variance} onChange={(e) => setVariance(e.target.value)} /></label>
        {DEADLINES.map(([key, label]) => (
          <label key={key}>{label}<input type="date" value={deadlines[key] || ''} onChange={(e) => setDeadlines({ ...deadlines, [key]: e.target.value })} /></label>
        ))}
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy} data-why="Đang lưu.">{cycle ? 'Lưu kỳ' : 'Tạo kỳ'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Actuals({ initialYear, onImported }) {
  const [year, setYear] = useState(initialYear);
  const [data, setData] = useState(null);
  const [upload, setUpload] = useState(null);
  const [check, setCheck] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);

  const load = useCallback(() => {
    setData(null);
    api(`/budget-actuals?year=${year}`).then(setData).catch((e) => setError(e.message));
  }, [year]);
  useEffect(() => { setUpload(null); setCheck(null); setError(''); setMsg(''); load(); }, [load]);

  const send = async (body) => api('/budget-actuals/import', { method: 'POST', body });

  const readFile = async (file) => {
    if (!file) return;
    setBusy(true);
    setError('');
    setMsg('');
    setCheck(null);
    try {
      const rows = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseText(await file.text());
      const body = { year, fileName: file.name, rows: buildActuals(rows, year) };
      setUpload(body);
      setCheck(await send({ ...body, dryRun: true }));
    } catch (e) {
      setUpload(null);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await send({ ...upload, dryRun: false });
      if (r.imported) {
        setMsg(`Đã nạp ${r.lineCount} dòng thực chi.`);
        setUpload(null);
        setCheck(null);
        load();
        onImported();
      } else setCheck(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const years = [...new Set([...[-3, -2, -1, 0].map((n) => new Date().getFullYear() + n), initialYear])].sort();

  return (
    <>
      <p className="muted">Nạp tệp .xlsx hoặc CSV có các cột {ACTUAL_HEADERS.join(', ')}. Nạp lại một tháng của Phòng ban thì số cũ của tháng đó được thay.</p>
      <div className="head-actions">
        <select aria-label="Năm thực chi" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>Năm {y}</option>)}
        </select>
        <button type="button" className="outline" onClick={() => downloadCsv('mau-thuc-chi', ACTUAL_HEADERS, [[1, 'ITD', 'SW_1.1', 0]])}>
          <Icon name="download" size={16} /> Tải file mẫu
        </button>
        <button type="button" className="outline" disabled={busy} data-why="Đang xử lý tệp." onClick={() => picker.current.click()}>
          <Icon name="upload" size={16} /> Chọn tệp thực chi
        </button>
        <input ref={picker} type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => { void readFile(e.target.files[0]); e.target.value = ''; }} />
      </div>
      <Alerts error={error} msg={msg} />
      {check && (
        <>
          {check.errorCount ? (
            <>
              <div className="alert error">Tệp có {check.errorCount} lỗi. Sửa tệp rồi chọn lại.</div>
              <div className="table-scroll tall">
                <table>
                  <thead><tr><th>Dòng</th><th>Lỗi</th></tr></thead>
                  <tbody>{check.errors.map((e, i) => <tr key={i}><td>{e.row}</td><td className="neg">{e.message}</td></tr>)}</tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className={`alert ${check.replaced ? 'warn' : 'ok'}`}>
                {upload.fileName}: {check.lineCount} dòng, tổng {money(check.total)} VND.
                {check.replaced > 0 && ` Sẽ thay ${check.replaced} dòng đã nạp trước.`}
              </div>
              <div className="form-actions"><button type="button" disabled={busy} data-why="Đang xử lý tệp." onClick={() => void confirm()}>Xác nhận nạp</button></div>
            </>
          )}
        </>
      )}
      {!data ? <Skeleton /> : (
        <table>
          <thead><tr><th>Phòng ban</th><th className="num">Số tháng có số liệu</th><th className="num">Tổng (VND)</th></tr></thead>
          <tbody>
            {data.divisions.map((d) => <tr key={d.division}><td>{d.division}</td><td className="num">{d.months}</td><td className="num">{money(d.total)}</td></tr>)}
            {!data.divisions.length && <tr><td colSpan="3" className="empty">Chưa nạp thực chi năm này.</td></tr>}
          </tbody>
        </table>
      )}
    </>
  );
}

// Bốn việc của FAD trong một kỳ, làm từ trên xuống. Chỉ việc kế tiếp có nút nổi.
function CycleTasks({ cycle, divisions, onEdit, onActuals, onPublish, onLock }) {
  const { user } = useAuth();
  const closed = cycle.status === 'CLOSED';
  const request = cycle.publishRequest;
  const total = divisions.length;
  const released = divisions.filter((d) => d.planId && !d.fadDraft).length;
  const drafts = divisions.filter((d) => d.fadDraft).length;
  const due = cycle.deadlines.departmentSubmit;
  const hasActuals = cycle.previousActualDivisions > 0;
  const allReleased = total > 0 && released === total;
  let current = 4;
  if (closed) current = 0;
  else if (request) current = 3;
  else if (!due && !released) current = 1;
  else if (!hasActuals && !released) current = 2;
  else if (!allReleased) current = 3;

  const look = (n) => (n === current ? '' : 'outline');
  let publishLabel = 'Chọn Phòng ban để phát hành';
  if (request) publishLabel = request.by === user.id ? 'Xem yêu cầu đã trình' : 'Xem và duyệt phát hành';

  const tasks = [
    {
      title: 'Đặt hạn nộp và ngưỡng giải trình',
      done: Boolean(due),
      detail: (
        <>
          <p>{due ? `Phòng ban nộp trước ${vnDate(due)}.` : 'Chưa đặt hạn Phòng ban nộp.'} {`Lệch quá ${cycle.variancePct}% so với thực chi thì phải giải trình.`}</p>
        </>
      ),
      actions: !closed && <button type="button" className={look(1)} onClick={onEdit}>Sửa hạn và ngưỡng</button>,
    },
    {
      title: 'Nạp thực chi năm trước làm số so sánh',
      done: hasActuals,
      detail: <p>{hasActuals
        ? `Đã có thực chi năm ${cycle.year - 1} của ${cycle.previousActualDivisions} Phòng ban, tổng ${money(cycle.previousActual)} VND.`
        : `Chưa có thực chi năm ${cycle.year - 1}. Vẫn phát hành được, nhưng phiếu không có số để so sánh.`}</p>,
      actions: <button type="button" className={look(2)} onClick={onActuals}>Nạp thực chi</button>,
    },
    {
      title: 'Phát hành cho Phòng ban lập dự toán',
      done: allReleased,
      detail: (
        <>
          <p>{total ? `Đã phát hành ${released}/${total} Phòng ban. Bản nháp FAD: ${drafts}.` : 'Chưa Phòng ban nào bật Lập ngân sách. Bật ở màn Khối, Phòng ban.'}</p>
          {request && <p><b>{request.by === user.id ? 'Bạn đã trình, đang chờ người FAD khác duyệt.' : `${request.byName} đã trình phát hành, đang chờ duyệt.`}</b></p>}
          {!closed && !request && !allReleased && <p className="muted">{divisions.every((d) => d.direct) ? 'Luồng đặt phát hành không cần duyệt. Muốn điền số trước thì tạo bản nháp.' : 'Cần 2 người FAD: một người trình, một người duyệt. Muốn điền số trước thì tạo bản nháp.'}</p>}
        </>
      ),
      actions: !closed && <button type="button" className={look(3)} onClick={onPublish}>{publishLabel}</button>,
    },
    {
      title: 'Theo dõi, tổng hợp và khóa kỳ',
      done: closed,
      detail: <p>{closed ? 'Kỳ đã khóa, không mở lại được.' : 'Xem Phòng ban nào đã nộp, lập gói trình. Khóa kỳ khi không chờ thêm Phòng ban nào.'}</p>,
      actions: (
        <>
          <Link className={`btn ${look(4)}`} to="/consolidation">Xem tổng hợp</Link>
          {cycle.status === 'OPEN' && <button type="button" className="danger" onClick={onLock}>Khóa kỳ</button>}
        </>
      ),
    },
  ];

  return (
    <ol className="task-list">
      {tasks.map((t, i) => {
        const now = i + 1 === current;
        return (
          <li key={t.title} className={now ? 'is-current' : t.done ? 'is-done' : ''} aria-current={now ? 'step' : undefined}>
            <b aria-hidden="true">{t.done && !now ? <Icon name="check" size={14} /> : i + 1}</b>
            <div className="task-text">
              <h4>{t.title}{now && <span className="badge IN_PROGRESS">Việc cần làm</span>}</h4>
              {t.detail}
            </div>
            <div className="task-actions">{t.actions}</div>
          </li>
        );
      })}
    </ol>
  );
}

export default function BudgetCycles() {
  const { can } = useAuth();
  const [cycles, setCycles] = useState(null);
  const [year, setYear] = useState(null);
  const [divisions, setDivisions] = useState(null);
  const [actualsYear, setActualsYear] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [publishing, setPublishing] = useState(null);
  const closePublish = useCallback(() => setPublishing(null), []);
  const closeActuals = useCallback(() => setActualsYear(null), []);
  const publishCycle = cycles?.find((c) => c.id === publishing);
  const cycle = cycles && (cycles.find((c) => c.year === year) || cycles.find((c) => c.status !== 'CLOSED') || cycles[0]);
  const [filesOf, setFilesOf] = useState(null);
  const closeFiles = useCallback(() => setFilesOf(null), []);

  // Nút ở màn Tổng quan kỳ mở thẳng đúng việc: ?year=2027&do=edit|actuals|publish.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const todo = params.get('do');
    if (!todo || !cycles) return;
    const wanted = cycles.find((c) => String(c.year) === params.get('year'));
    if (wanted && wanted.status !== 'CLOSED') {
      setYear(wanted.year);
      if (todo === 'edit') setEditing({ cycle: wanted });
      if (todo === 'actuals') setActualsYear(wanted.year - 1);
      if (todo === 'publish') setPublishing(wanted.id);
    }
    setParams({}, { replace: true });
  }, [cycles, params]);

  const load = useCallback(() => {
    api('/budget-cycles').then(setCycles).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  // Tải lại cùng danh sách kỳ để số Phòng ban đã phát hành đúng sau mỗi thao tác.
  useEffect(() => {
    if (!cycle) return undefined;
    let live = true;
    api(`/budget-cycles/${cycle.id}/divisions`)
      .then((list) => { if (live) setDivisions({ id: cycle.id, list }); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [cycle]);

  const lock = async (r) => {
    const reason = await askText(`Khóa kỳ ngân sách ${r.year}? Sau khi khóa không phát hành thêm, ngừng thư nhắc hạn, chỉ Quản trị mua sắm hoặc FAD sửa được, và không mở lại được. Nhập lý do khóa.`);
    if (reason === null) return;
    if (!reason.trim()) { notify('Cần nhập lý do khóa kỳ.'); return; }
    setMsg('');
    setError('');
    try {
      await api(`/budget-cycles/${r.id}/close`, { method: 'POST', body: { reason: reason.trim() } });
      setMsg(`Đã khóa kỳ ngân sách ${r.year}.`);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (r) => {
    if (!await ask(`Xóa kỳ ngân sách ${r.year}? Các bản nháp FAD của năm này và số đã nhập trong đó cũng bị xóa, không khôi phục được.`)) return;
    setMsg('');
    setError('');
    try {
      await api(`/budget-cycles/${r.id}`, { method: 'DELETE' });
      setMsg(`Đã xóa kỳ ngân sách ${r.year}.`);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <PageHead title="Kỳ ngân sách">
        <button type="button" className={cycles?.length ? 'outline' : ''} onClick={() => setEditing({})}>+ Tạo kỳ ngân sách</button>
      </PageHead>
      <Alerts error={error} msg={msg} />
      {!cycles && !error && <Skeleton />}
      {cycles && !cycle && <div className="card empty">Chưa có kỳ ngân sách. Bấm Tạo kỳ ngân sách để bắt đầu.</div>}
      {cycle && (
        <>
          {cycles.length > 1 && (
            <div className="tabs" role="group" aria-label="Chọn kỳ ngân sách">
              {cycles.map((c) => <button key={c.id} type="button" className={c.id === cycle.id ? 'on' : ''} onClick={() => { setYear(c.year); setMsg(''); setError(''); }}>{`Năm ${c.year}`}</button>)}
            </div>
          )}
          <div className="overview-grid">
          <div className="card">
            <h3>{`Kỳ ngân sách ${cycle.year}`} <CycleBadge status={cycle.status} /></h3>
            <div className="head-actions">
              <button type="button" className="outline" onClick={() => setFilesOf(cycle)}>Mẫu và hướng dẫn</button>
              {cycle.status !== 'CLOSED' && divisions?.id === cycle.id && (
                <button type="button" className="danger" disabled={divisions.list.some((d) => d.planId && !d.fadDraft)}
                  data-why="Đã có Phòng ban nhận phiếu, không xóa được kỳ." onClick={() => void remove(cycle)}>Xóa kỳ</button>
              )}
              {cycle.status === 'CLOSED' && can('budget_locked.edit') && <button type="button" className="outline" onClick={() => setEditing({ cycle })}>Sửa hạn và ngưỡng</button>}
            </div>
            {divisions?.id !== cycle.id ? <Skeleton /> : (
              <CycleTasks
                cycle={cycle}
                divisions={divisions.list}
                onEdit={() => setEditing({ cycle })}
                onActuals={() => setActualsYear(cycle.year - 1)}
                onPublish={() => { setMsg(''); setPublishing(cycle.id); }}
                onLock={() => void lock(cycle)}
              />
            )}
          </div>
          <aside><DeadlineCard cycle={cycle} /></aside>
          </div>
        </>
      )}
      {actualsYear && (
        <Modal title="Thực chi theo tháng" wide onClose={closeActuals}>
          <Actuals initialYear={actualsYear} onImported={load} />
        </Modal>
      )}
      {filesOf && <CycleFiles cycle={filesOf} onClose={closeFiles} />}
      {publishCycle && <PublishCycleModal cycle={publishCycle} onClose={closePublish} onDone={(text) => { setMsg(text); load(); }} />}
      {editing && <CycleForm cycle={editing.cycle} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}
