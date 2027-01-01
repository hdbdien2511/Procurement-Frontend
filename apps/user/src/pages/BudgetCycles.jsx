import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTUAL_HEADERS, buildActuals } from '../actualsTemplate';
import { api, money } from '../api';
import { parseText } from '../budgetTemplate';
import { useAuth } from '../auth';
import { ask, askText } from '../dialog';
import { Icon } from '../icons';
import { notify } from '../notify';
import { CYCLE_STATUS, CycleBadge } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton, downloadCsv } from '../ui';
import { readXlsx } from '../xlsx';
import CycleFiles from './plan/CycleFiles';
import PublishCycleModal from './plan/PublishCycleModal';

const DEADLINES = [
  ['departmentSubmit', 'Hạn Phòng ban nộp'],
  ['fadReview', 'Hạn FAD rà soát'],
  ['groupApproval', 'Hạn GĐĐH duyệt'],
  ['seniorApproval', 'Hạn trình cấp cao'],
];
// Trạng thái kỳ dùng chung mã với hồ sơ, nhãn riêng cho đúng nghĩa.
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

function Actuals() {
  const [year, setYear] = useState(new Date().getFullYear());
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
      } else setCheck(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const years = [-3, -2, -1, 0].map((n) => new Date().getFullYear() + n);

  return (
    <div className="card">
      <h3>Thực chi theo tháng</h3>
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
    </div>
  );
}

export default function BudgetCycles() {
  const { can } = useAuth();
  const [cycles, setCycles] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [publishing, setPublishing] = useState(null);
  const closePublish = useCallback(() => setPublishing(null), []);
  const publishCycle = cycles.find((c) => c.id === publishing);
  const [filesOf, setFilesOf] = useState(null);
  const closeFiles = useCallback(() => setFilesOf(null), []);

  const load = useCallback(() => {
    api('/budget-cycles').then(setCycles).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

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

  const columns = [
    { key: 'year', label: 'Năm' },
    { key: 'status', label: 'Trạng thái', value: (r) => CYCLE_STATUS[r.status], render: (r) => <CycleBadge status={r.status} /> },
    ...DEADLINES.map(([key, label]) => ({ key, label, value: (r) => vnDate(r.deadlines[key]) })),
    { key: 'variancePct', label: 'Ngưỡng (%)', num: true },
  ];

  return (
    <>
      <PageHead title="Kỳ ngân sách">
        <button type="button" onClick={() => setEditing({})}>+ Tạo kỳ ngân sách</button>
      </PageHead>
      <Alerts error={error} msg={msg} />
      <DataTable
        columns={columns}
        rows={cycles}
        exportName="ky-ngan-sach"
        empty="Chưa có kỳ ngân sách."
        actions={(r) => (
          <>
            <button type="button" className="outline" onClick={() => setFilesOf(r)}>Mẫu và hướng dẫn</button>
            {r.status !== 'CLOSED' && (
              <>
                <button type="button" onClick={() => { setMsg(''); setPublishing(r.id); }}>{r.publishRequest ? 'Chờ duyệt phát hành' : 'Phát hành'}</button>
                <button type="button" className="outline" onClick={() => setEditing({ cycle: r })}>Sửa</button>
                {r.status === 'DRAFT' && <button type="button" className="danger" onClick={() => void remove(r)}>Xóa</button>}
                {r.status === 'OPEN' && <button type="button" className="danger" onClick={() => void lock(r)}>Khóa kỳ</button>}
              </>
            )}
            {r.status === 'CLOSED' && can('budget_locked.edit') && <button type="button" className="outline" onClick={() => setEditing({ cycle: r })}>Sửa</button>}
          </>
        )}
      />
      <Actuals />
      {filesOf && <CycleFiles cycle={filesOf} onClose={closeFiles} />}
      {publishCycle && <PublishCycleModal cycle={publishCycle} onClose={closePublish} onDone={(text) => { setMsg(text); load(); }} />}
      {editing && <CycleForm cycle={editing.cycle} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}
