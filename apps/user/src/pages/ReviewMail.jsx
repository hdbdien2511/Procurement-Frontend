import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { FilePicker, dateTime, encodeFiles, useMeta, useSubmit } from '../review';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';

const OUTCOME = {
  CREATED: ['ACTIVE', 'Tạo hồ sơ'],
  ATTACHED: ['ACTIVE', 'Gắn vào hồ sơ'],
  NOTE: ['NEW', 'Ghi trao đổi'],
  DUPLICATE: ['CANCELLED', 'Thư trùng'],
  IGNORED_AUTO: ['CANCELLED', 'Bỏ qua thư tự động'],
  QUARANTINED: ['REJECTED', 'Cách ly'],
  TRIAGE: ['PENDING', 'Chờ phân loại'],
  REJECTED_FILE: ['REJECTED', 'Tệp không hợp lệ'],
  GUIDANCE: ['NEW', 'Gửi hướng dẫn'],
  CLOSED_CASE: ['CANCELLED', 'Hồ sơ đã đóng'],
};
const EMPTY = { from: '', subject: '', body: '', docType: '', messageId: '', inReplyTo: '', autoSubmitted: false, authenticated: true };

function SimulateModal({ meta, onClose, onDone }) {
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const { busy, error, submit } = useSubmit();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const bool = (k) => (e) => setForm({ ...form, [k]: e.target.value === '1' });
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      const r = await api('/review/mail/simulate', {
        method: 'POST',
        body: {
          from: form.from.trim(),
          subject: form.subject,
          body: form.body,
          docType: form.docType || undefined,
          messageId: form.messageId.trim() || undefined,
          inReplyTo: form.inReplyTo.trim() || undefined,
          autoSubmitted: form.autoSubmitted,
          authenticated: form.authenticated,
          files: await encodeFiles(files),
        },
      });
      onDone(`Kết quả: ${OUTCOME[r.outcome]?.[1] || r.outcome}${r.note ? `. ${r.note}` : ''}`);
    });
  };
  return (
    <Modal title="Giả lập thư đến" wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Người gửi (email)<Req /></span><input required type="email" value={form.from} onChange={set('from')} /></label>
        <label>Loại hồ sơ
          <select value={form.docType} onChange={set('docType')}>
            <option value="">Không xác định</option>
            {meta.docTypes.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
          </select>
        </label>
        <label className="full"><span>Tiêu đề<Req /></span><input required value={form.subject} onChange={set('subject')} /></label>
        <label className="full">Nội dung<textarea rows={5} value={form.body} onChange={set('body')} /></label>
        <label>Message-ID<input value={form.messageId} onChange={set('messageId')} placeholder="để trống: tự sinh" /></label>
        <label>In-Reply-To<input value={form.inReplyTo} onChange={set('inReplyTo')} /></label>
        <label>Thư tự động
          <select value={form.autoSubmitted ? '1' : '0'} onChange={bool('autoSubmitted')}>
            <option value="0">Không</option>
            <option value="1">Có</option>
          </select>
        </label>
        <label>Máy chủ thư đã xác thực
          <select value={form.authenticated ? '1' : '0'} onChange={bool('authenticated')}>
            <option value="1">Có</option>
            <option value="0">Không</option>
          </select>
        </label>
        {/* Không chặn ở trình duyệt để thử được nhánh từ chối tệp của máy chủ. */}
        <FilePicker limits={null} files={files} onChange={setFiles} />
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !form.from.trim() || !form.subject} data-why="Nhập người gửi và tiêu đề.">{busy ? 'Đang gửi...' : 'Gửi vào cổng'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ReviewMail() {
  const [tab, setTab] = useState('inbox');
  const [inbox, setInbox] = useState([]);
  const [outbox, setOutbox] = useState([]);
  const [simulating, setSimulating] = useState(false);
  const [mail, setMail] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const meta = useMeta(setError);
  const closeSimulate = useCallback(() => setSimulating(false), []);
  const closeMail = useCallback(() => setMail(null), []);

  const load = useCallback(() => {
    api('/review/mail/inbox').then(setInbox).catch((e) => setError(e.message));
    api('/review/mail/outbox').then(setOutbox).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const inboxColumns = [
    { key: 'receivedAt', label: 'Nhận lúc', value: (m) => m.receivedAt, render: (m) => dateTime(m.receivedAt) },
    { key: 'from', label: 'Người gửi' },
    { key: 'subject', label: 'Tiêu đề' },
    {
      key: 'outcome',
      label: 'Xử lý',
      value: (m) => OUTCOME[m.outcome]?.[1] || m.outcome,
      render: (m) => <span className={`badge ${OUTCOME[m.outcome]?.[0] || ''}`}>{OUTCOME[m.outcome]?.[1] || m.outcome}</span>,
    },
    { key: 'note', label: 'Ghi chú' },
    { key: 'caseCode', label: 'Hồ sơ', render: (m) => (m.caseId ? <Link to={`/review/cases/${m.caseId}`}>{m.caseCode}</Link> : '-') },
  ];
  const outboxColumns = [
    { key: 'createdAt', label: 'Tạo lúc', value: (m) => m.createdAt, render: (m) => dateTime(m.createdAt) },
    { key: 'to', label: 'Người nhận' },
    { key: 'subject', label: 'Tiêu đề' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'attempts', label: 'Số lần thử', num: true },
  ];

  return (
    <>
      <PageHead title="Thư (giả lập)" note={meta && `Chế độ thư: ${meta.mailMode}`}>
        <button className="outline" onClick={load}>Tải lại</button>
        {meta?.mailMode === 'mock' && <button onClick={() => { setMsg(''); setSimulating(true); }}>+ Giả lập thư đến</button>}
      </PageHead>
      <Alerts error={error} msg={msg} />
      <div className="tabs">
        {[['inbox', 'Thư đến'], ['outbox', 'Thư đi']].map(([v, label]) => (
          <button type="button" key={v} className={tab === v ? 'on' : ''} aria-pressed={tab === v} onClick={() => setTab(v)}>{label}</button>
        ))}
      </div>
      {tab === 'inbox'
        ? <DataTable key="inbox" columns={inboxColumns} rows={inbox} empty="Chưa có thư đến." />
        : <DataTable key="outbox" columns={outboxColumns} rows={outbox} empty="Chưa có thư đi." actions={(m) => <button className="outline" onClick={() => setMail(m)}>Xem</button>} />}
      {simulating && meta && (
        <SimulateModal meta={meta} onClose={closeSimulate} onDone={(text) => { setSimulating(false); setMsg(text); load(); }} />
      )}
      {mail && (
        <Modal title={mail.subject} wide onClose={closeMail}>
          <p className="muted">Gửi tới: {mail.to}</p>
          <p className="pre">{mail.body}</p>
        </Modal>
      )}
    </>
  );
}
