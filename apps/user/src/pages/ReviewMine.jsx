import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { amountInWords, CURRENCY_DECIMALS, readAmount, showAmount } from '../amount';
import { api } from '../api';
import { useAuth } from '../auth';
import { CASE_STATUSES, caseColumns, checkFiles, encodeFiles, fileSize, useMeta, useSubmit } from '../review';
import { STATUS_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';

const EMPTY = {
  docType: '', title: '', urgent: false, urgentReason: '', neededBy: '', prCode: '', budgetCode: '',
  amount: '', currency: 'VND', supplierName: '',
};
const CURRENCIES = ['VND', 'USD', 'HKD'];

// Chứng từ cần có theo loại hồ sơ: [khóa, tên, số tệp tối thiểu (0 = không bắt buộc)].
const CHECKLIST = {
  TO_TRINH: [
    ['submission', 'Tờ trình', 1], ['quotes', '03 báo giá', 3], ['supplier', 'Hồ sơ nhà cung cấp', 1],
    ['compare', 'Biểu mẫu so sánh, đánh giá NCC', 1], ['other', 'Chứng từ liên quan khác', 0],
  ],
  HOP_DONG: [
    ['draft', 'Dự thảo hợp đồng', 1], ['approval', 'Tờ trình đã được duyệt', 1], ['supplier', 'Hồ sơ pháp lý nhà cung cấp', 1],
    ['other', 'Chứng từ liên quan khác', 0],
  ],
  PHU_LUC: [
    ['draft', 'Dự thảo phụ lục', 1], ['contract', 'Hợp đồng gốc', 1], ['approval', 'Tờ trình hoặc chấp thuận', 1],
    ['other', 'Chứng từ liên quan khác', 0],
  ],
};

function CreateModal({ meta, onClose }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [picked, setPicked] = useState({});
  const [missingReason, setMissingReason] = useState('');
  const [sources, setSources] = useState([]);
  const [source, setSource] = useState('');
  const { busy, error, setError, submit } = useSubmit();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const title = form.title.trim();
  const isContract = form.docType === 'HOP_DONG' || form.docType === 'PHU_LUC';
  const linked = isContract ? sources.find((s) => String(s.id) === source) : null;
  const items = CHECKLIST[form.docType] || [];
  const files = items.flatMap(([key]) => picked[key] || []);
  // Đã liên kết tờ trình trên hệ thống thì không phải đính kèm lại.
  const need = (key, min) => (key === 'approval' && linked ? 0 : min);
  const missing = items.filter(([key, , min]) => (picked[key]?.length || 0) < need(key, min));
  const fileProblem = checkFiles(files, meta.limits);
  const ready = form.docType && title.length >= 5 && title.length <= 250 && files.length && !fileProblem
    && (!missing.length || missingReason.trim().length >= 5) && (!form.urgent || form.urgentReason.trim());

  useEffect(() => {
    api('/review/cases?scope=mine')
      .then((list) => setSources(list.filter((c) => c.docType === 'TO_TRINH' && !['TU_CHOI', 'DA_HUY', 'DA_GOP', 'KHONG_DUYET'].includes(c.status))))
      .catch(() => setSources([]));
  }, []);

  // Chọn tờ trình nguồn thì lấy lại số liệu đã khai, người dùng vẫn sửa được.
  const inherit = async (id) => {
    setSource(id);
    if (!id) return;
    try {
      const d = await api(`/review/cases/${id}`);
      setForm((f) => ({
        ...f,
        title: f.title || `${f.docType === 'PHU_LUC' ? 'Phụ lục' : 'Hợp đồng'} - ${d.title}`.slice(0, 250),
        amount: d.amount === null ? '' : String(d.amount),
        currency: d.currency || 'VND',
        supplierName: d.supplierName || '',
        prCode: d.prCode || '',
        budgetCode: d.budgetCode || '',
      }));
    } catch (e) {
      setError(e.message);
    }
  };

  const checklistNote = () => [
    'Checklist chứng từ:',
    ...items.map(([key, name, min]) => {
      const list = picked[key] || [];
      const state = list.length >= need(key, min) ? (list.length ? 'Đủ' : 'Không có') : 'Thiếu';
      return `- [${state}] ${name}: ${list.map((f) => f.name).join(', ') || '-'}`;
    }),
    ...(missing.length ? [`Lý do thiếu: ${missingReason.trim()}`] : []),
  ].join('\n').slice(0, 5000);

  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    void submit(async () => {
      const amount = form.amount === '' ? null : Number(form.amount);
      const note = checklistNote();
      const r = await api('/review/cases', {
        method: 'POST',
        body: {
          docType: form.docType,
          title,
          urgent: form.urgent,
          urgentReason: form.urgent ? form.urgentReason.trim() : null,
          neededBy: form.neededBy || null,
          prCode: form.prCode.trim() || null,
          budgetCode: form.budgetCode.trim() || null,
          amount,
          currency: amount === null ? null : form.currency,
          supplierName: form.supplierName.trim() || null,
          sourceCaseId: linked ? linked.id : null,
          note,
          files: await encodeFiles(files),
        },
      });
      navigate(`/review/cases/${r.id}`);
    });
  };

  return (
    <Modal title="Gửi hồ sơ rà soát" wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <fieldset className="form-section full">
          <legend>1. Thông tin hồ sơ</legend>
          <div className="form-grid">
            <label><span>Loại hồ sơ<Req /></span>
              <select required value={form.docType} onChange={(e) => { setForm({ ...form, docType: e.target.value }); setPicked({}); setSource(''); }}>
                <option value="">-- chọn loại --</option>
                {meta.docTypes.filter((t) => can(t.code === 'TO_TRINH' ? 'review.submit' : 'review.submit_contract')).map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
              </select>
            </label>
            {isContract && (
              <label>Tờ trình liên quan
                <select value={source} onChange={(e) => void inherit(e.target.value)}>
                  <option value="">Chưa có trên hệ thống</option>
                  {sources.map((c) => <option key={c.id} value={c.id}>{`${c.code} - ${c.title} (${STATUS_LABEL[c.status]})`}</option>)}
                </select>
              </label>
            )}
            {linked && linked.status !== 'DA_KY_DUYET' && (
              <div className="full alert warn">Tờ trình chưa được ký duyệt. Hợp đồng vẫn rà soát song song được, nhưng chỉ ký sau khi tờ trình được duyệt.</div>
            )}
            <label className="full"><span>Tiêu đề (5 đến 250 ký tự)<Req /></span><input required minLength={5} maxLength={250} value={form.title} onChange={set('title')} /></label>
            <label>Mức khẩn
              <select value={form.urgent ? '1' : '0'} onChange={(e) => setForm({ ...form, urgent: e.target.value === '1' })}>
                <option value="0">Thường</option>
                <option value="1">Khẩn</option>
              </select>
            </label>
            <label>Cần ký trước ngày<input type="date" value={form.neededBy} onChange={set('neededBy')} /></label>
            {form.urgent && <label className="full"><span>Lý do khẩn<Req /></span><input required value={form.urgentReason} onChange={set('urgentReason')} /></label>}
          </div>
        </fieldset>

        <fieldset className="form-section full">
          <legend>2. Giá trị và nhà cung cấp</legend>
          <div className="form-grid">
            <label>Giá trị
              <input inputMode="decimal" className="money" value={showAmount(form.amount)} onChange={(e) => {
                const next = readAmount(e.target.value, CURRENCY_DECIMALS[form.currency]);
                if (next !== null) setForm({ ...form, amount: next });
              }} />
            </label>
            <label>Tiền tệ
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value, amount: CURRENCY_DECIMALS[e.target.value] ? form.amount : form.amount.split('.')[0] })}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            {form.amount !== '' && <div className="full words">Bằng chữ: <b>{amountInWords(form.amount, form.currency)}</b></div>}
            <label>Nhà cung cấp<input value={form.supplierName} onChange={set('supplierName')} /></label>
            <label>Mã yêu cầu mua sắm<input value={form.prCode} onChange={set('prCode')} /></label>
            <label>Mã ngân sách / chi phí<input value={form.budgetCode} onChange={set('budgetCode')} /></label>
          </div>
        </fieldset>

        <fieldset className="form-section full">
          <legend>3. Chứng từ đính kèm</legend>
          {!items.length && <p className="muted">Chọn loại hồ sơ để hiện danh sách chứng từ cần nộp.</p>}
          <ul className="checklist">
            {items.map(([key, name, min]) => {
              const list = picked[key] || [];
              const required = need(key, min);
              const done = list.length >= Math.max(required, 1);
              return (
                <li key={key}>
                  <span className={`badge ${done ? 'ACTIVE' : required ? 'PENDING' : 'DRAFT'}`}>{done ? 'Đủ' : required ? 'Thiếu' : 'Tùy chọn'}</span>
                  <div>
                    <b>{name}</b>
                    {key === 'approval' && linked && <small>{`Đã lấy từ ${linked.code}`}</small>}
                    {list.map((f) => <small key={f.name}>{`${f.name} (${fileSize(f.size)})`}</small>)}
                  </div>
                  <label className="btn outline">
                    {list.length ? 'Chọn lại' : 'Chọn tệp'}
                    <input type="file" hidden multiple accept={meta.limits?.extensions.join(',')} onChange={(e) => { setPicked({ ...picked, [key]: Array.from(e.target.files) }); e.target.value = ''; }} />
                  </label>
                </li>
              );
            })}
          </ul>
          {meta.limits && <small>Nhận {meta.limits.extensions.join(', ')}; tối đa {fileSize(meta.limits.maxFileBytes)}/tệp, {fileSize(meta.limits.maxTotalBytes)}/lần gửi.</small>}
          {fileProblem && <div className="alert error" role="alert">{fileProblem}</div>}
          {missing.length > 0 && files.length > 0 && (
            <label><span>Còn thiếu chứng từ, ghi lý do để vẫn gửi được<Req /></span><input value={missingReason} onChange={(e) => setMissingReason(e.target.value)} /></label>
          )}
        </fieldset>

        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={!ready || busy}>{busy ? 'Đang gửi...' : 'Gửi hồ sơ'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ReviewMine() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const meta = useMeta(setError);
  const close = useCallback(() => setCreating(false), []);

  useEffect(() => {
    api('/review/cases?scope=mine').then(setRows).catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <PageHead title="Hồ sơ của tôi" note="Kết quả đạt tại cổng rà soát không thay thế bước phê duyệt.">
        <button disabled={!meta} onClick={() => setCreating(true)}>+ Gửi hồ sơ</button>
      </PageHead>
      <Alerts error={error} />
      <DataTable
        columns={caseColumns(meta)}
        rows={rows.filter((r) => !status || r.status === status)}
        rowClass={(r) => (r.overdue ? 'bad' : '')}
        exportName="ho-so-cua-toi"
        empty="Chưa có hồ sơ nào."
        filters={(
          <select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            {CASE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        )}
        actions={(r) => <Link className="btn outline" to={`/review/cases/${r.id}`}>{r.needsMyAction ? 'Bổ sung / xử lý' : 'Xem'}</Link>}
      />
      {creating && meta && <CreateModal meta={meta} onClose={close} />}
    </>
  );
}
