import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, STATUS_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton } from '../ui';

const SEVERITY = { LOW: 'Nhẹ', NORMAL: 'Bình thường', HIGH: 'Nghiêm trọng' };
const STATUSES = ['NEW', 'IN_PROGRESS', 'NEED_INFO', 'RESOLVED', 'REJECTED', 'CLOSED'];
const RESULT = {
  FIXED: 'Đã sửa lỗi',
  GUIDED: 'Đã hướng dẫn sử dụng',
  DUPLICATE: 'Trùng báo lỗi khác',
  NOT_A_BUG: 'Không phải lỗi',
  WONT_FIX: 'Chưa xử lý trong đợt này',
};
const RESULT_BY_STATUS = { RESOLVED: ['FIXED', 'GUIDED', 'DUPLICATE'], REJECTED: ['NOT_A_BUG', 'DUPLICATE', 'WONT_FIX'] };

const when = (d) => (d ? new Date(d).toLocaleString('vi-VN') : '-');
const elapsed = (from, to) => {
  const hours = Math.floor((new Date(to) - new Date(from)) / 3600000);
  if (hours < 1) return 'Dưới 1 giờ';
  return hours < 24 ? `${hours} giờ` : `${Math.floor(hours / 24)} ngày ${hours % 24} giờ`;
};

function Progress({ status }) {
  const last = status === 'REJECTED' ? 'Từ chối' : 'Đã xử lý';
  const steps = ['Tiếp nhận', status === 'NEED_INFO' ? 'Chờ bổ sung' : 'Đang xử lý', last, 'Đóng'];
  const at = { NEW: 1, IN_PROGRESS: 1, NEED_INFO: 1, RESOLVED: 3, REJECTED: 3, CLOSED: 4 }[status];
  return (
    <ol className="steps">
      {steps.map((label, i) => {
        let state = i < at ? 'done' : i === at ? 'current' : '';
        if (status === 'NEW' && i === 1) state = '';
        if (status === 'NEED_INFO' && i === 1) state = 'returned';
        if (status === 'REJECTED' && i === 2) state = 'stopped';
        return <li key={label} className={state}><b>{state === 'done' ? '✓' : i + 1}</b><span>{label}</span></li>;
      })}
    </ol>
  );
}

function eventText(e) {
  if (e.kind === 'CREATED') return 'gửi báo lỗi';
  if (e.kind === 'ASSIGN') return `giao xử lý: ${e.body}`;
  if (e.kind === 'STATUS') return `chuyển trạng thái: ${STATUS_LABEL[e.fromStatus]} → ${STATUS_LABEL[e.toStatus]}`;
  return e.internal ? 'ghi chú nội bộ' : 'trao đổi';
}

function HandlerForm({ item, busy, onSave }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    status: item.status, assigneeId: item.assigneeId, resolutionType: '', note: '', internal: false,
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const results = form.status !== item.status ? RESULT_BY_STATUS[form.status] : null;
  const mustTell = form.status !== item.status && (results || form.status === 'NEED_INFO');
  const changed = form.status !== item.status || form.assigneeId !== item.assigneeId || form.note.trim();

  const submit = (e) => {
    e.preventDefault();
    if (form.status !== item.status && ['REJECTED', 'CLOSED'].includes(form.status)
      && !window.confirm(`Chuyển báo lỗi #${item.id} sang "${STATUS_LABEL[form.status]}"?`)) return;
    onSave({ ...form, resolutionType: results ? form.resolutionType : null, internal: !mustTell && form.internal });
  };

  return (
    <form className="form-grid" onSubmit={submit}>
      <label>Chuyển trạng thái
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value, resolutionType: '' })}>
          <option value={item.status}>Giữ nguyên ({STATUS_LABEL[item.status]})</option>
          {item.nextStatuses.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </label>
      <label>Người xử lý
        <select value={form.assigneeId ?? ''} onChange={(e) => set('assigneeId', e.target.value ? Number(e.target.value) : null)}>
          <option value="">Chưa giao</option>
          {item.assignees.map((a) => <option key={a.id} value={a.id}>{a.fullName}{a.id === user.id ? ' (tôi)' : ''}</option>)}
        </select>
      </label>
      {results && (
        <label><span>Loại kết quả<Req /></span>
          <select required value={form.resolutionType} onChange={(e) => set('resolutionType', e.target.value)}>
            <option value="">Chọn...</option>
            {results.map((r) => <option key={r} value={r}>{RESULT[r]}</option>)}
          </select>
        </label>
      )}
      <label className="full">
        <span>{results ? 'Kết quả xử lý' : form.status === 'NEED_INFO' && mustTell ? 'Cần người gửi bổ sung' : 'Nội dung trao đổi'}{mustTell && <Req />}</span>
        <textarea rows={3} maxLength={2000} required={!!mustTell} value={form.note} onChange={(e) => set('note', e.target.value)} />
      </label>
      {!mustTell && (
        <label className="full inline"><input type="checkbox" checked={form.internal} onChange={(e) => set('internal', e.target.checked)} />Ghi chú nội bộ (người gửi không thấy)</label>
      )}
      <div className="full form-actions"><button type="submit" disabled={busy || !changed}>{busy ? 'Đang lưu...' : 'Cập nhật'}</button></div>
    </form>
  );
}

function ReporterForm({ item, busy, onSend }) {
  const [note, setNote] = useState('');
  const finished = ['RESOLVED', 'REJECTED'].includes(item.status);
  const closed = item.status === 'CLOSED';
  return (
    <div className="form-grid">
      <label className="full">{item.status === 'NEED_INFO' ? 'Thông tin bổ sung' : finished || closed ? 'Ý kiến (bắt buộc nếu mở lại)' : 'Trao đổi thêm'}
        <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="full form-actions">
        {(finished || closed) && <button type="button" className="outline" disabled={busy || !note.trim()} onClick={() => onSend('reopen', note)}>Mở lại</button>}
        {!closed && <button type="button" className={finished ? 'outline' : ''} disabled={busy || !note.trim()} onClick={() => onSend('comment', note)}>Gửi trao đổi</button>}
        {finished && <button type="button" disabled={busy} onClick={() => onSend('confirm', note)}>Xác nhận và đóng</button>}
      </div>
    </div>
  );
}

function Detail({ id, onClose, onChanged }) {
  const { user, can } = useAuth();
  const [item, setItem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => api(`/feedback/${id}`).then(setItem).catch((e) => setError(e.message)), [id]);
  useEffect(() => { void load(); }, [load]);

  const run = async (path, method, body) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await api(path, { method, body: { ...body, version: item.version } });
      await load();
      setMsg('Đã cập nhật.');
      onChanged();
    } catch (e) {
      setError(e.message);
      if (e.code === 'VERSION_CONFLICT') await load();
    } finally {
      setBusy(false);
    }
  };

  const isHandler = can('feedback.manage');
  return (
    <Modal title={item ? `#${item.id} - ${item.title}` : `Báo lỗi #${id}`} wide onClose={onClose}>
      <Alerts error={error} msg={msg} />
      {!item ? !error && <Skeleton /> : (
        <>
          <Progress status={item.status} />
          <dl className="info-grid">
            <div><dt>Trạng thái</dt><dd><Badge status={item.status} /></dd></div>
            <div><dt>Mức độ</dt><dd>{SEVERITY[item.severity]}</dd></div>
            <div><dt>Người gửi</dt><dd>{item.createdByName}</dd></div>
            <div><dt>Người xử lý</dt><dd>{item.assigneeName || 'Chưa giao'}</dd></div>
            <div><dt>Màn hình</dt><dd>{item.page || '-'}</dd></div>
            <div><dt>Ngày gửi</dt><dd>{when(item.createdAt)}</dd></div>
            <div><dt>Ngày có kết quả</dt><dd>{when(item.resolvedAt)}</dd></div>
            <div><dt>Thời gian xử lý</dt><dd>{elapsed(item.createdAt, item.resolvedAt || item.closedAt || Date.now())}{item.resolvedAt || item.closedAt ? '' : ' (đang chạy)'}</dd></div>
          </dl>
          <h4>Mô tả</h4>
          <p className="pre">{item.description}</p>
          <div className="thumbs large">
            {item.images.map((src, i) => <figure key={i}><img src={src} alt={`Ảnh ${i + 1}`} /></figure>)}
          </div>
          {item.resolution && (
            <div className={`alert ${item.status === 'REJECTED' ? 'error' : 'ok'}`}>
              <b>Kết quả xử lý{item.resolutionType ? `: ${RESULT[item.resolutionType]}` : ''}</b>
              <div className="pre">{item.resolution}</div>
            </div>
          )}
          <h4>Hoạt động xử lý</h4>
          <ul className="timeline">
            {item.events.map((e) => (
              <li key={e.id} className={e.internal ? 'internal' : e.kind === 'COMMENT' ? 'shared' : ''}>
                <b>{e.actorName || 'Quản trị hệ thống'}</b> {eventText(e)}
                {e.kind === 'COMMENT' && <div className="pre">{e.body}</div>}
                <small>{when(e.createdAt)}</small>
              </li>
            ))}
          </ul>
          {isHandler && <HandlerForm key={item.version} item={item} busy={busy} onSave={(body) => void run(`/feedback/${id}`, 'PUT', body)} />}
          {!isHandler && item.createdBy === user.id && (
            <ReporterForm key={item.version} item={item} busy={busy} onSend={(action, note) => void run(`/feedback/${id}/actions`, 'POST', { action, note })} />
          )}
        </>
      )}
    </Modal>
  );
}

export default function Feedback() {
  const { can } = useAuth();
  const isHandler = can('feedback.manage');
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [mine, setMine] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const close = useCallback(() => setOpenId(null), []);

  const load = useCallback(() => {
    api('/feedback').then(setRows).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const remove = async (r) => {
    if (!window.confirm(`Xóa hẳn báo lỗi #${r.id} cùng ảnh và lịch sử? Chỉ dùng cho thư rác hoặc ảnh lộ thông tin nhạy cảm.`)) return;
    setError('');
    setMsg('');
    try {
      await api(`/feedback/${r.id}`, { method: 'DELETE' });
      setMsg('Đã xóa.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const waiting = rows.filter((r) => r.needsMyAction).length;
  const columns = [
    { key: 'id', label: '#', num: true },
    { key: 'title', label: 'Tiêu đề', render: (r) => <>{r.title}{r.needsMyAction && <small>Chờ bạn xử lý</small>}</> },
    { key: 'severity', label: 'Mức độ', value: (r) => SEVERITY[r.severity] },
    { key: 'status', label: 'Trạng thái', value: (r) => STATUS_LABEL[r.status], render: (r) => <Badge status={r.status} /> },
    { key: 'createdByName', label: 'Người gửi' },
    { key: 'assigneeName', label: 'Người xử lý', value: (r) => r.assigneeName || '-' },
    { key: 'resolutionType', label: 'Kết quả', value: (r) => RESULT[r.resolutionType] || '-' },
    { key: 'createdAt', label: 'Ngày gửi', render: (r) => when(r.createdAt) },
    { key: 'updatedAt', label: 'Cập nhật', render: (r) => when(r.updatedAt) },
  ];

  return (
    <>
      <PageHead
        title={isHandler ? 'Xử lý báo lỗi' : 'Báo lỗi của tôi'}
        note={`${waiting} báo lỗi chờ bạn. Gửi báo lỗi mới bằng nút "Báo lỗi" ở thanh trên.`}
      />
      <Alerts error={error} msg={msg} />
      <div className="tabs">
        {['', ...STATUSES].map((s) => (
          <button key={s} type="button" className={status === s ? 'on' : ''} aria-pressed={status === s} onClick={() => setStatus(s)}>
            {s ? STATUS_LABEL[s] : 'Tất cả'} ({s ? rows.filter((r) => r.status === s).length : rows.length})
          </button>
        ))}
      </div>
      <DataTable
        columns={columns}
        rows={rows.filter((r) => (!status || r.status === status) && (!severity || r.severity === severity) && (!mine || r.needsMyAction))}
        exportName="bao-loi"
        empty="Không có báo lỗi nào."
        filters={(
          <>
            <select aria-label="Mức độ" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="">Mọi mức độ</option>
              {Object.entries(SEVERITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <label className="inline"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Chờ tôi xử lý</label>
          </>
        )}
        actions={(r) => (
          <>
            <button className="outline" onClick={() => setOpenId(r.id)}>{isHandler ? 'Xử lý' : 'Xem'}</button>
            {isHandler && <button className="danger" onClick={() => void remove(r)}>Xóa</button>}
          </>
        )}
      />
      {openId && <Detail id={openId} onClose={close} onChanged={load} />}
    </>
  );
}
