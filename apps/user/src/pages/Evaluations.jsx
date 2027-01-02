import { useCallback, useEffect, useState } from 'react';
import { Kpis } from '../workspace';
import { api } from '../api';
import { useAuth } from '../auth';
import { cancelRecord } from '../cancel';
import FlowMap from '../FlowMap';
import { Badge, Duty, ROLE_LABEL, STATUS_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton } from '../ui';
import { ask, askText } from '../dialog';

const TYPE = { ANNUAL: 'Đầu năm', AD_HOC: 'Phát sinh' };
const DECISION = { APPROVE: 'Duyệt', REJECT: 'Từ chối', CANCEL: 'Hủy' };

function RaterPicker({ users, value, onChange }) {
  return (
    <div className="checks">
      {users.map((u) => (
        <button
          type="button"
          key={u.id}
          className={`check ${value.includes(u.id) ? 'on' : ''}`}
          aria-pressed={value.includes(u.id)}
          onClick={() => onChange(value.includes(u.id) ? value.filter((x) => x !== u.id) : [...value, u.id])}
        >
          {u.fullName}
        </button>
      ))}
    </div>
  );
}

function CreateForm({ options, onDone }) {
  const [form, setForm] = useState({ supplierId: '', year: new Date().getFullYear(), type: 'ANNUAL', raterIds: [] });
  const [error, setError] = useState('');
  const submit = async () => {
    setError('');
    try {
      await api('/supplier-evaluations', { method: 'POST', body: { ...form, supplierId: Number(form.supplierId), year: Number(form.year) } });
      onDone();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <div className="form-grid">
      <label><span>Nhà cung cấp<Req /></span>
        <select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
          <option value="">-- chọn NCC --</option>
          {options.suppliers.map((s) => <option key={s.id} value={s.id}>{s.legalName}</option>)}
        </select>
      </label>
      <label><span>Năm<Req /></span><input required type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} /></label>
      <label><span>Loại đợt<Req /></span>
        <select required value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          {Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <div className="full">
        <h4>Người chấm (người sử dụng trực tiếp; NCC mới thì người đề xuất)</h4>
        <RaterPicker users={options.users} value={form.raterIds} onChange={(raterIds) => setForm({ ...form, raterIds })} />
      </div>
      <div className="full"><Alerts error={error} /></div>
      <div className="full form-actions">
        <button type="button" disabled={!form.supplierId || !form.raterIds.length} data-why="Chọn nhà cung cấp và ít nhất một người chấm." onClick={() => void submit()}>Mở đợt</button>
      </div>
    </div>
  );
}

function Detail({ id, options, onChanged }) {
  const { can } = useAuth();
  const [d, setD] = useState(null);
  const [scores, setScores] = useState({});
  const [note, setNote] = useState('');
  const [comment, setComment] = useState('');
  const [invite, setInvite] = useState([]);
  const [fad, setFad] = useState({ document: '', credit: '', note: '' });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    api(`/supplier-evaluations/${id}`)
      .then((r) => {
        setD(r);
        setScores(r.mine?.scores || {});
        setNote(r.mine?.comment || '');
        setFad({ document: r.fadDocument ?? '', credit: r.fadCredit ?? '', note: r.fadNote || '' });
      })
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  const run = async (fn, ok) => {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      load();
      onChanged();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!d) return error ? <Alerts error={error} /> : <Skeleton />;

  const manage = can('supplier_eval.manage') && d.status === 'OPEN';
  const uninvited = (options?.users || []).filter((u) => !d.raters.some((r) => r.userId === u.id));
  const complete = d.criteria.every((c) => Number.isInteger(scores[c.key]) && scores[c.key] >= 1 && scores[c.key] <= 10);
  const sendScore = async (submit) => {
    if (submit && !await ask('Nộp phiếu? Sau khi nộp không sửa được.')) return;
    const filled = Object.fromEntries(Object.entries(scores).filter(([, v]) => Number.isInteger(v) && v >= 1 && v <= 10));
    void run(
      () => api(`/supplier-evaluations/${id}/my-score`, { method: 'PUT', body: { scores: filled, comment: note || null, submit } }),
      submit ? 'Đã nộp phiếu.' : 'Đã lưu nháp.',
    );
  };
  const scoreFad = can('supplier_eval.fad') && d.status === 'OPEN';
  const validScore = (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 10;
  const saveFad = () => void run(
    () => api(`/supplier-evaluations/${id}/fad-score`, {
      method: 'PUT',
      body: { document: Number(fad.document), credit: Number(fad.credit), note: fad.note || null },
    }),
    'Đã lưu điểm FAD.',
  );
  const fadInput = (key, label) => (
    <label><span>{label}{scoreFad && <Req />}</span>
      <input type="number" min={1} max={10} step={1} disabled={!scoreFad} value={fad[key]} onChange={(e) => setFad({ ...fad, [key]: e.target.value })} />
    </label>
  );
  const decide = (decision) => void run(
    () => api(`/supplier-evaluations/${id}/decision`, { method: 'POST', body: { decision, comment: comment || null } }),
    'Đã cập nhật.',
  );

  return (
    <>
      <p>
        <b>{d.supplierName}</b> · {d.groupName} · {TYPE[d.type]} {d.year} <Badge status={d.status} />
        {d.score !== null && <> · Điểm <b>{d.score.toFixed(1)}</b>, hạng <b>{d.rank}</b></>}
      </p>
      <FlowMap type="supplier_evaluation" url={`/supplier-evaluations/${id}/route`} reloadKey={`${d.status}-${d.stepIndex}`} />
      {d.submitNote && <div className="alert warn">{d.submitNote}</div>}
      {d.decisionComment && <p className="muted">{d.decisionComment}</p>}
      <Alerts error={error} msg={msg} />
      {can('record.cancel') && ['OPEN', 'PENDING'].includes(d.status) && (
        <p>
          <button
            type="button"
            className="danger"
            onClick={async () => {
              setError('');
              try {
                if (await cancelRecord('supplier_evaluation', id)) {
                  load();
                  onChanged();
                }
              } catch (e) {
                setError(e.message);
              }
            }}
          >Hủy đợt lỗi</button>
        </p>
      )}

      <h4>{d.canScore ? 'Phiếu chấm của bạn (1-10)' : 'Tiêu chí của đợt'}</h4>
      <table className="edit">
        <thead><tr><th>Tiêu chí</th><th>Nhóm</th><th className="num">Trọng số %</th>{d.mine && <th className="num">Điểm của bạn</th>}</tr></thead>
        <tbody>
          {d.criteria.map((c) => (
            <tr key={c.key}>
              <td>{c.name}</td>
              <td>{c.standard ? 'Tiêu chuẩn' : 'Mở rộng'}</td>
              <td className="num">{c.weight}</td>
              {d.mine && (
                <td className="num">
                  {d.canScore ? (
                    <input
                      aria-label={c.name}
                      type="number"
                      min={1}
                      max={10}
                      step={1}
                      value={scores[c.key] ?? ''}
                      onChange={(e) => setScores({ ...scores, [c.key]: e.target.value === '' ? undefined : Number(e.target.value) })}
                    />
                  ) : (d.mine.scores?.[c.key] ?? '-')}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {d.canScore && (
        <>
          <label>Nhận xét<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="form-actions">
            <button type="button" className="outline" onClick={() => sendScore(false)}>Lưu nháp</button>
            <button type="button" disabled={!complete} data-why="Chấm đủ điểm các tiêu chí trước khi nộp." onClick={() => sendScore(true)}>Nộp phiếu</button>
          </div>
        </>
      )}

      <h4>Phần FAD (10% tổng điểm)</h4>
      {scoreFad || d.fadDocument ? (
        <div className="form-grid">
          {fadInput('document', 'Tuân thủ yêu cầu chứng từ thanh toán (1-10)')}
          {fadInput('credit', 'Thời gian công nợ đối với HSC (1-10)')}
          <label className="full">FAD Note<textarea rows={2} disabled={!scoreFad} value={fad.note} onChange={(e) => setFad({ ...fad, note: e.target.value })} /></label>
          {scoreFad && (
            <div className="full form-actions">
              <button type="button" className="outline" disabled={!validScore(fad.document) || !validScore(fad.credit)} data-why="Nhập điểm FAD hợp lệ từ 1 đến 10." onClick={saveFad}>Lưu điểm FAD</button>
            </div>
          )}
        </div>
      ) : <p className="muted">FAD chưa chấm. Cần có điểm FAD mới chốt được đợt đánh giá.</p>}

      {d.raters.length > 0 && (
        <>
          <h4>Người chấm ({d.submittedCount}/{d.raterCount} đã nộp)</h4>
          <table>
            <thead><tr><th>Người chấm</th><th>Phiếu</th><th className="num">Điểm</th><th>Nhận xét</th></tr></thead>
            <tbody>
              {d.raters.map((r) => (
                <tr key={r.userId}>
                  <td>{r.fullName}</td>
                  <td>{r.submittedAt ? 'Đã nộp' : 'Chưa nộp'}</td>
                  <td className="num">{r.score ?? '-'}</td>
                  <td>{r.comment}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {d.status === 'OPEN' && <p className="muted">Điểm của từng người chỉ hiện sau khi chốt đợt.</p>}
        </>
      )}

      {manage && (
        <>
          {uninvited.length > 0 && (
            <>
              <h4>Mời thêm</h4>
              <RaterPicker users={uninvited} value={invite} onChange={setInvite} />
              <button
                type="button"
                className="outline"
                disabled={!invite.length} data-why="Chọn ít nhất một người để mời."
                onClick={() => void run(async () => {
                  await api(`/supplier-evaluations/${id}/raters`, { method: 'POST', body: { raterIds: invite } });
                  setInvite([]);
                }, 'Đã mời.')}
              >Mời</button>
            </>
          )}
          <div className="form-actions">
            <button
              type="button"
              disabled={!d.submittedCount || !d.fadDocument} data-why="Cần có phiếu đã nộp và điểm FAD trước khi chốt."
              onClick={async () => {
                let reason = null;
                if (d.submittedCount < d.raterCount) {
                  reason = await askText('Còn người chưa nộp phiếu, phiếu chưa nộp sẽ không được tính. Lý do trình duyệt (tối thiểu 10 ký tự):');
                  if (reason === null) return;
                } else if (!await ask('Chốt điểm và trình duyệt?')) return;
                void run(() => api(`/supplier-evaluations/${id}/submit`, { method: 'POST', body: { reason } }), 'Đã trình duyệt.');
              }}
            >Chốt điểm và trình duyệt</button>
          </div>
        </>
      )}

      {d.canDecide && (
        <>
          <label>Nhận xét (bắt buộc khi từ chối)<textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
          <div className="form-actions">
            <button type="button" className="danger" disabled={!comment.trim()} data-why="Nhập ý kiến trước khi từ chối." onClick={() => decide('REJECT')}>Từ chối</button>
            <button type="button" onClick={() => decide('APPROVE')}>Duyệt</button>
          </div>
        </>
      )}

      {d.approvals.length > 0 && (
        <>
          <h4>Lịch sử duyệt</h4>
          <table>
            <thead><tr><th>Thời điểm</th><th>Bước</th><th>Người xử lý</th><th>Quyết định</th><th>Nhận xét</th></tr></thead>
            <tbody>
              {d.approvals.map((a) => (
                <tr key={a.id}>
                  <td>{new Date(a.createdAt).toLocaleString('vi-VN')}</td>
                  <td><Duty kind={a.kind} /> {ROLE_LABEL[a.step] || a.step}</td>
                  <td>{a.actorName}</td>
                  <td>{DECISION[a.decision]}</td>
                  <td>{a.comment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

export default function Evaluations() {
  const { can } = useAuth();
  const manage = can('supplier_eval.manage');
  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState(null);
  const [year, setYear] = useState('');
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const close = useCallback(() => setOpen(null), []);

  const load = useCallback(() => {
    api('/supplier-evaluations').then(setRows).catch((e) => setError(e.message));
    if (manage) api('/supplier-evaluations/options').then(setOptions).catch((e) => setError(e.message));
  }, [manage]);
  useEffect(load, [load]);

  const list = rows.filter((r) => !year || r.year === Number(year));
  const annual = list.filter((r) => r.type === 'ANNUAL' && r.canDecide);

  // Duyệt danh sách đầu năm: từng đợt vẫn được kiểm tra quyền và ghi nhật ký riêng.
  const approveAll = async () => {
    if (!await ask(`Duyệt ${annual.length} đợt đánh giá đầu năm đang chờ bạn?`)) return;
    setError('');
    setMsg('');
    let done = 0;
    try {
      for (const e of annual) {
        await api(`/supplier-evaluations/${e.id}/decision`, { method: 'POST', body: { decision: 'APPROVE' } });
        done += 1;
      }
    } catch (e) {
      setError(e.message);
    }
    setMsg(`Đã duyệt ${done}/${annual.length} đợt.`);
    load();
  };

  const columns = [
    { key: 'id', label: '#', num: true },
    { key: 'supplierName', label: 'Nhà cung cấp' },
    { key: 'groupName', label: 'Nhóm' },
    { key: 'year', label: 'Năm' },
    { key: 'type', label: 'Loại', value: (r) => TYPE[r.type] },
    { key: 'progress', label: 'Đã chấm', value: (r) => `${r.submittedCount}/${r.raterCount}` },
    { key: 'score', label: 'Điểm', num: true, render: (r) => (r.score === null ? '-' : r.score.toFixed(1)) },
    { key: 'rank', label: 'Hạng', value: (r) => r.rank || '-' },
    { key: 'status', label: 'Trạng thái', value: (r) => STATUS_LABEL[r.status], render: (r) => <Badge status={r.status} /> },
  ];

  return (
    <>
      <PageHead title="Đánh giá nhà cung cấp" note="Tổng điểm = 90% người dùng chấm + 10% FAD · A từ 8,0 · B 7,0-7,9 · C 6,0-6,9 · A* dưới 6,0 (tiềm năng, chờ đánh giá lại)">
        {annual.length > 0 && <button className="outline" onClick={() => void approveAll()}>Duyệt {annual.length} đợt đầu năm</button>}
        {manage && options && <button onClick={() => setOpen('new')}>+ Mở đợt đánh giá</button>}
      </PageHead>
      <Alerts error={error} msg={msg} />
      <Kpis items={[
        { label: 'Số đợt đánh giá', value: list.length },
        { label: 'Chờ bạn chấm', value: list.filter((x) => x.canScore).length },
        { label: 'Chờ bạn duyệt', value: list.filter((x) => x.canDecide).length },
        { label: 'Đang chấm', value: list.filter((x) => x.status === 'OPEN').length },
        { label: 'Đã duyệt', value: list.filter((x) => x.status === 'APPROVED').length },
      ]} />
      <DataTable
        columns={columns}
        rows={list}
        exportName="danh-gia-ncc"
        empty="Chưa có đợt đánh giá nào."
        filters={(
          <select aria-label="Năm" value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Mọi năm</option>
            {[...new Set(rows.map((r) => r.year))].sort((a, b) => b - a).map((y) => <option key={y}>{y}</option>)}
          </select>
        )}
        actions={(r) => (
          <button className={r.canScore || r.canDecide ? '' : 'outline'} onClick={() => setOpen(r.id)}>
            {r.canScore ? 'Chấm điểm' : r.canDecide ? 'Xét duyệt' : 'Xem'}
          </button>
        )}
      />
      {open === 'new' && (
        <Modal title="Mở đợt đánh giá" wide onClose={close}>
          <CreateForm options={options} onDone={() => { setOpen(null); setMsg('Đã mở đợt đánh giá.'); load(); }} />
        </Modal>
      )}
      {typeof open === 'number' && (
        <Modal title={`Đợt đánh giá #${open}`} wide onClose={close}>
          <Detail id={open} options={options} onChanged={load} />
        </Modal>
      )}
    </>
  );
}
