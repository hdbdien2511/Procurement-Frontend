import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ask, askText } from '../dialog';
import { Icon } from '../icons';
import { notify } from '../notify';
import { CycleBadge } from '../status';
import { Alerts, Modal, PageHead, Req, Skeleton } from '../ui';
import ActualsPanel from './plan/ActualsPanel';
import CycleFiles from './plan/CycleFiles';
import CycleTasks from './plan/CycleTasks';
import ForecastView from './plan/ForecastView';
import { CycleFlow, TemplateCard, WarningCard } from './plan/CycleSide';
import { GuideButton } from './BudgetGuide';
import PublishCycleModal from './plan/PublishCycleModal';

const DEADLINES = [
  ['departmentSubmit', 'Hạn Phòng ban nộp'],
  ['fadReview', 'Hạn FAD rà soát'],
  ['groupApproval', 'Hạn GĐĐH duyệt'],
  ['seniorApproval', 'Hạn trình cấp cao'],
];

export function CycleForm({ cycle, onClose, onSaved }) {
  const [year, setYear] = useState(cycle?.year || new Date().getFullYear() + 1);
  const [deadlines, setDeadlines] = useState(cycle?.deadlines || {});
  const [variance, setVariance] = useState(cycle?.variancePct ?? 5);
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

export default function BudgetCycles() {
  const { can } = useAuth();
  const [cycles, setCycles] = useState(null);
  const [year, setYear] = useState(() => Number(new URLSearchParams(window.location.search).get('year')) || null);
  const [divisions, setDivisions] = useState(null);
  const [people, setPeople] = useState(null);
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
  const [filesVersion, setFilesVersion] = useState(0);
  const closeFiles = useCallback(() => { setFilesOf(null); setFilesVersion((v) => v + 1); }, []);
  const templates = useMemo(() => ({ year: cycle?.year, filesVersion }), [cycle?.year, filesVersion]);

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

  const forecastOf = params.get('forecast');
  const forecastCycle = forecastOf && cycles?.find((c) => String(c.year) === params.get('year'));
  const showForecast = (code) => setParams({ year: String(cycle.year), forecast: code });
  const hideForecast = () => setParams({ year: String(forecastCycle.year) }, { replace: true });
  const [seen, setSeen] = useState(0);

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
    api(`/budget-cycles/${cycle.id}/people`)
      .then((r) => { if (live) setPeople({ id: cycle.id, ...r }); })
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
      <PageHead title={cycle ? <>{`Kỳ ngân sách ${cycle.year}`} <CycleBadge status={cycle.status} /></> : 'Kỳ ngân sách'}>
        <GuideButton route="/budget-cycles" />
        <button type="button" onClick={() => setEditing({})}><Icon name="plus" size={16} /> Tạo kỳ ngân sách</button>
      </PageHead>
      <Alerts error={error} msg={msg} />
      {!cycles && !error && <Skeleton />}
      {cycles && !cycle && <div className="card empty">Chưa có kỳ ngân sách. Bấm Tạo kỳ ngân sách để bắt đầu.</div>}
      {cycle && (
        <>
          {cycles.length > 1 && (
            <div className="tabs" role="group" aria-label="Chọn kỳ ngân sách">
              {cycles.map((c) => <button key={c.id} type="button" className={c.id === cycle.id ? 'on' : ''} onClick={() => { setYear(c.year); setParams({ year: String(c.year) }, { replace: true }); setMsg(''); setError(''); }}>{`Năm ${c.year}`}</button>)}
            </div>
          )}
          {divisions?.id !== cycle.id ? <Skeleton /> : (
            <>
              <CycleFlow divisions={divisions.list} />
              <div className="cycle-grid">
                <div className="card">
                  <h3>Tiến độ và các bước thực hiện kỳ ngân sách</h3>
                  <p className="muted">Theo dõi tiến độ, rà soát và phê duyệt dữ liệu theo từng bước.</p>
                  {(cycle.status !== 'CLOSED' || can('budget_locked.edit')) && (
                    <div className="head-actions">
                      {cycle.status !== 'CLOSED' && (
                        <button type="button" className="danger" disabled={divisions.list.some((d) => d.planId && !d.fadDraft)}
                          data-why="Đã có Phòng ban nhận phiếu, không xóa được kỳ." onClick={() => void remove(cycle)}>Xóa kỳ</button>
                      )}
                      {cycle.status === 'CLOSED' && <button type="button" className="outline" onClick={() => setEditing({ cycle })}>Sửa hạn và ngưỡng</button>}
                    </div>
                  )}
                  <CycleTasks
                    cycle={cycle}
                    divisions={divisions.list}
                    people={people?.id === cycle.id ? people : null}
                    onError={setError}
                    onEdit={() => setEditing({ cycle })}
                    onActuals={() => setActualsYear(cycle.year - 1)}
                    onForecast={showForecast}
                    onPublish={() => { setMsg(''); setPublishing(cycle.id); }}
                    onLock={() => void lock(cycle)}
                  />
                </div>
                <aside>
                  <TemplateCard cycle={templates} onManage={() => setFilesOf(cycle)} onError={setError} />
                  <WarningCard cycle={cycle} divisions={divisions.list} />
                </aside>
              </div>
            </>
          )}
        </>
      )}
      {actualsYear && (
        <Modal title="Thực chi theo tháng" wide onClose={closeActuals}>
          <ActualsPanel initialYear={actualsYear} onImported={load} />
        </Modal>
      )}
      {filesOf && <CycleFiles cycle={filesOf} onClose={closeFiles} />}
      {publishCycle && <PublishCycleModal cycle={publishCycle} onClose={closePublish} onForecast={showForecast} refresh={seen} onDone={(text) => { setMsg(text); load(); }} />}
      {forecastCycle && (
        <ForecastView key={`${forecastCycle.id}-${forecastOf}`} cycle={forecastCycle} code={forecastOf} onBack={hideForecast}
          onChanged={() => { setSeen((n) => n + 1); load(); }}
          onPublish={() => { setYear(forecastCycle.year); hideForecast(); setPublishing(forecastCycle.id); }} />
      )}
      {editing && <CycleForm cycle={editing.cycle} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}
