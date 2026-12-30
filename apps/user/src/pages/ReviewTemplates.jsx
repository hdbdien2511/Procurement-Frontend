import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { RESULT_LABEL, docLabel, useMeta, useSubmit } from '../review';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';

const VARIABLES = ['Ma_Ho_So', 'Ten_Nguoi_Gui', 'Loai_Ho_So', 'Trang_Thai_Review', 'Phien_Ban', 'Tom_Tat_Nhan_Xet', 'Ten_File_Da_Review'];

function EditModal({ template, title, onClose, onDone }) {
  const [form, setForm] = useState({ subject: template.subject, body: template.body, active: template.active });
  const { busy, error, submit } = useSubmit();
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      await api(`/review/templates/${template.id}`, { method: 'PUT', body: form });
      onDone();
    });
  };
  return (
    <Modal title={title} wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label className="full"><span>Tiêu đề thư<Req /></span><input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
        <label className="full"><span>Nội dung<Req /></span><textarea required rows={10} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
        <label>Trạng thái
          <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
            <option value="1">Đang dùng</option>
            <option value="0">Ngừng dùng</option>
          </select>
        </label>
        <div className="full"><small>Biến dùng được: {VARIABLES.map((v) => `{{${v}}}`).join(', ')}</small></div>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !form.subject.trim() || !form.body.trim()} data-why="Nhập tiêu đề và nội dung mẫu.">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ReviewTemplates() {
  const [rows, setRows] = useState([]);
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const meta = useMeta(setError);
  const close = useCallback(() => setItem(null), []);

  const load = useCallback(() => {
    api('/review/templates').then(setRows).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const typeName = (t) => (t.docType ? docLabel(meta, t.docType) : 'Mọi loại');
  const columns = [
    { key: 'docType', label: 'Loại hồ sơ', value: typeName },
    { key: 'result', label: 'Kết quả', value: (t) => RESULT_LABEL[t.result] || t.result },
    { key: 'subject', label: 'Tiêu đề thư' },
    {
      key: 'active',
      label: 'Trạng thái',
      value: (t) => (t.active ? 'Đang dùng' : 'Ngừng dùng'),
      render: (t) => <span className={`badge ${t.active ? 'ACTIVE' : 'CANCELLED'}`}>{t.active ? 'Đang dùng' : 'Ngừng dùng'}</span>,
    },
  ];

  return (
    <>
      <PageHead title="Cấu hình mẫu thư" note="Thư trả kết quả rà soát." />
      <Alerts error={error} msg={msg} />
      <DataTable columns={columns} rows={rows} actions={(t) => <button className="outline" onClick={() => { setMsg(''); setItem(t); }}>Sửa</button>} />
      {item && (
        <EditModal
          template={item}
          title={`${typeName(item)} - ${RESULT_LABEL[item.result] || item.result}`}
          onClose={close}
          onDone={() => { setItem(null); setMsg('Đã lưu mẫu thư.'); load(); }}
        />
      )}
    </>
  );
}
