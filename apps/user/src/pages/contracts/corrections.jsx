// Đính chính dữ liệu bước trước: bảng duyệt ở màn Theo dõi hợp đồng, khối xem lại ở trang hồ sơ.
import { useEffect, useState } from 'react';
import { api, money } from '../../api';
import { useSubmit } from '../../review';
import { Alerts, DataTable, Modal, Req } from '../../ui';
import { FORM, PARTY } from './fields';

const LABEL = {
  amount: 'Giá trị', supplierName: 'Nhà cung cấp', l8Codes: 'Mã L8', l10Codes: 'Mã L10', title: 'Tên hợp đồng', division: 'Khối, Phòng ban',
  signerHsc: 'Người đại diện ký HSC', signerPartner: 'Người đại diện ký đối tác', partyType: 'Loại đối tác', form: 'Hình thức',
  content: 'Nội dung hàng hóa, dịch vụ', signedDate: 'Ngày ký', startDate: 'Ngày hiệu lực', endDate: 'Ngày hết hiệu lực',
};
const STATUS = { PENDING: ['PENDING', 'Chờ duyệt'], APPROVED: ['APPROVED', 'Đã duyệt'], REJECTED: ['REJECTED', 'Bị từ chối'], APPLIED: ['APPROVED', 'Đã áp dụng'] };

const show = (field, v) => {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '-';
  if (field === 'amount') return `${money(v.amount)} ${v.currency}`;
  if (Array.isArray(v)) return v.join(', ');
  if (field === 'partyType') return PARTY[v] || v;
  if (field === 'form') return FORM[v] || v;
  return /Date$/.test(field) ? v.split('-').reverse().join('/') : v;
};

const columns = [
  { key: 'number', label: 'Hợp đồng', value: (x) => x.number },
  { key: 'field', label: 'Nội dung sửa', value: (x) => LABEL[x.field] || x.field },
  {
    key: 'change', label: 'Giá trị cũ → mới', wrap: true, value: (x) => `${show(x.field, x.old)} → ${show(x.field, x.next)}`,
    render: (x) => <><small className="muted">{show(x.field, x.old)}</small><br /><b>{show(x.field, x.next)}</b></>,
  },
  { key: 'reason', label: 'Lý do', value: (x) => x.reason || '-' },
  {
    key: 'who', label: 'Người sửa / duyệt', value: (x) => `${x.requestedName || '-'} / ${x.decidedName || '-'}`,
    render: (x) => <>{x.requestedName || '-'}<br /><small className="muted">{x.decidedName || '-'}</small></>,
  },
  { key: 'status', label: 'Trạng thái', value: (x) => STATUS[x.status][1], render: (x) => <span className={`badge ${STATUS[x.status][0]}`}>{STATUS[x.status][1]}</span> },
];

function Decision({ item, approve, onClose, onDone }) {
  const [note, setNote] = useState('');
  const { busy, error, submit } = useSubmit();
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      await api(`/contracts/corrections/${item.id}/decision`, { method: 'POST', body: { decision: approve ? 'APPROVE' : 'REJECT', note } });
      onDone();
    });
  };
  const action = approve ? 'Duyệt đính chính' : 'Từ chối đính chính';
  return (
    <Modal title={`${action} ${item.number}`} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <p className="full">{LABEL[item.field] || item.field}: {show(item.field, item.old)} → <b>{show(item.field, item.next)}</b></p>
        {item.field === 'amount' && <p className="full muted">Giữ chỗ ngân sách không tự đổi theo. Kiểm tra lại ở phần Ngân sách sau khi duyệt.</p>}
        <label className="full"><span>Ghi chú{!approve && <Req />}</span>
          <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || (!approve && !note.trim())} data-why="Nhập lý do từ chối.">{busy ? 'Đang lưu...' : action}</button>
        </div>
      </form>
    </Modal>
  );
}

export function CorrectionTable({ items, contracts, canApprove, userId, onDone }) {
  const [open, setOpen] = useState(null);
  const numbers = new Map(contracts.map((c) => [c.id, c.number]));
  // Chờ duyệt xếp trên đầu.
  const rows = items.map((x) => ({ ...x, number: numbers.get(x.recordId) || '-' }))
    .sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING') || b.id - a.id);
  const actions = canApprove ? (x) => (x.status === 'PENDING' ? (
    <>
      <button type="button" disabled={x.requestedBy === userId} data-why="Người đề nghị không được tự duyệt." onClick={() => setOpen({ item: x, approve: true })}>Duyệt</button>
      <button type="button" className="outline" disabled={x.requestedBy === userId} data-why="Người đề nghị không được tự duyệt." onClick={() => setOpen({ item: x, approve: false })}>Từ chối</button>
    </>
  ) : null) : undefined;
  return (
    <>
      <DataTable columns={columns} rows={rows} actions={actions} exportName="dinh-chinh-hop-dong" empty="Chưa có đính chính nào." />
      {open && <Decision {...open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); onDone(); }} />}
    </>
  );
}

export function CaseCorrections({ caseId }) {
  const [items, setItems] = useState([]);
  useEffect(() => { api(`/review/cases/${caseId}/corrections`).then(setItems).catch(() => setItems([])); }, [caseId]);
  if (!items.length) return null;
  return (
    <section className="card">
      <h3>Dữ liệu đã đính chính ở bước sau</h3>
      <p className="muted">Hồ sơ đã duyệt giữ nguyên bản. Các thay đổi dưới đây ghi nhận ở bước theo dõi hợp đồng.</p>
      <DataTable columns={columns} rows={items} empty="Chưa có đính chính nào." />
    </section>
  );
}
