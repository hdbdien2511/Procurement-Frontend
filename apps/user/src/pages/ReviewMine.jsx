import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { CASE_STATUSES, FilePicker, caseColumns, checkFiles, encodeFiles, useMeta, useSubmit } from '../review';
import { STATUS_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';

const EMPTY = {
  docType: '', title: '', urgent: false, urgentReason: '', neededBy: '', prCode: '', budgetCode: '',
  amount: '', currency: 'VND', supplierName: '',
};
const CURRENCIES = ['VND', 'USD', 'HKD'];

function CreateModal({ meta, onClose }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const { busy, error, submit } = useSubmit();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const title = form.title.trim();
  const ready = form.docType && title.length >= 5 && title.length <= 250 && files.length
    && !checkFiles(files, meta.limits) && (!form.urgent || form.urgentReason.trim());

  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    void submit(async () => {
      const amount = form.amount === '' ? null : Number(form.amount);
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
          files: await encodeFiles(files),
        },
      });
      navigate(`/review/cases/${r.id}`);
    });
  };

  return (
    <Modal title="Gửi hồ sơ rà soát" wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Loại hồ sơ<Req /></span>
          <select required value={form.docType} onChange={set('docType')}>
            <option value="">-- chọn loại --</option>
            {meta.docTypes.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
          </select>
        </label>
        <label className="full"><span>Tiêu đề (5 đến 250 ký tự)<Req /></span><input required minLength={5} maxLength={250} value={form.title} onChange={set('title')} /></label>
        <label>Mức khẩn
          <select value={form.urgent ? '1' : '0'} onChange={(e) => setForm({ ...form, urgent: e.target.value === '1' })}>
            <option value="0">Thường</option>
            <option value="1">Khẩn</option>
          </select>
        </label>
        {form.urgent && <label><span>Lý do khẩn<Req /></span><input required value={form.urgentReason} onChange={set('urgentReason')} /></label>}
        <label>Cần ký trước ngày<input type="date" value={form.neededBy} onChange={set('neededBy')} /></label>
        <label>Mã yêu cầu mua sắm<input value={form.prCode} onChange={set('prCode')} /></label>
        <label>Mã ngân sách / chi phí<input value={form.budgetCode} onChange={set('budgetCode')} /></label>
        <label>Giá trị<input type="number" min={0} step="any" value={form.amount} onChange={set('amount')} /></label>
        <label>Tiền tệ
          <select value={form.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>Nhà cung cấp<input value={form.supplierName} onChange={set('supplierName')} /></label>
        <FilePicker limits={meta.limits} files={files} onChange={setFiles} />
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
