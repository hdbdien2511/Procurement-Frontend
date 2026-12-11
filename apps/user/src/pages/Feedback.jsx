import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, STATUS_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead } from '../ui';

const SEVERITY = { LOW: 'Nhẹ', NORMAL: 'Bình thường', HIGH: 'Nghiêm trọng' };
const STATUSES = ['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

export default function Feedback() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('SYSTEM_ADMIN');
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const close = useCallback(() => setItem(null), []);

  const load = useCallback(() => {
    api('/feedback').then(setRows).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (fn, ok) => {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      setItem(null);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const open = (r) => api(`/feedback/${r.id}`).then(setItem).catch((e) => setError(e.message));

  const remove = (r) => {
    if (window.confirm(`Xóa báo lỗi #${r.id}?`)) void run(() => api(`/feedback/${r.id}`, { method: 'DELETE' }), 'Đã xóa.');
  };

  const columns = [
    { key: 'id', label: '#', num: true },
    { key: 'title', label: 'Tiêu đề' },
    { key: 'severity', label: 'Mức độ', value: (r) => SEVERITY[r.severity] },
    { key: 'status', label: 'Trạng thái', value: (r) => STATUS_LABEL[r.status], render: (r) => <Badge status={r.status} /> },
    { key: 'createdByName', label: 'Người gửi' },
    { key: 'imageCount', label: 'Ảnh', num: true },
    { key: 'createdAt', label: 'Ngày gửi', render: (r) => new Date(r.createdAt).toLocaleString('vi-VN') },
  ];

  return (
    <>
      <PageHead title={isAdmin ? 'Xử lý báo lỗi' : 'Báo lỗi của tôi'} note='Gửi báo lỗi mới bằng nút "Báo lỗi" ở thanh trên.' />
      <Alerts error={error} msg={msg} />
      <DataTable
        columns={columns}
        rows={rows.filter((r) => !status || r.status === status)}
        exportName="bao-loi"
        empty="Chưa có báo lỗi nào."
        filters={(
          <select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        )}
        actions={(r) => (
          <>
            <button className="outline" onClick={() => void open(r)}>{isAdmin ? 'Xử lý' : 'Xem'}</button>
            {isAdmin && <button className="danger" onClick={() => remove(r)}>Xóa</button>}
          </>
        )}
      />
      {item && (
        <Modal title={`#${item.id} - ${item.title}`} wide onClose={close}>
          <p><Badge status={item.status} /> <span className="muted">{item.createdByName} · {item.page}</span></p>
          <p className="pre">{item.description}</p>
          <div className="thumbs large">
            {item.images.map((src, i) => <figure key={i}><img src={src} alt={`Ảnh ${i + 1}`} /></figure>)}
          </div>
          {isAdmin ? (
            <div className="form-grid">
              <label>Trạng thái
                <select value={item.status} onChange={(e) => setItem({ ...item, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </label>
              <label className="full">Phản hồi cho người gửi<textarea rows={3} value={item.adminNote || ''} onChange={(e) => setItem({ ...item, adminNote: e.target.value })} /></label>
              <div className="full form-actions">
                <button onClick={() => void run(() => api(`/feedback/${item.id}`, { method: 'PUT', body: { status: item.status, adminNote: item.adminNote } }), 'Đã cập nhật.')}>Lưu</button>
              </div>
            </div>
          ) : item.adminNote && <div className="alert ok">Phản hồi: {item.adminNote}</div>}
        </Modal>
      )}
    </>
  );
}
