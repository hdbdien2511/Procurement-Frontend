import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Alerts, DataTable, Modal, PageHead } from '../ui';

export default function AuditLog() {
  const [rows, setRows] = useState([]);
  const [action, setAction] = useState('');
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const close = useCallback(() => setItem(null), []);

  useEffect(() => {
    api('/audit').then(setRows).catch((e) => setError(e.message));
  }, []);

  const columns = [
    { key: 'createdAt', label: 'Thời điểm', render: (r) => new Date(r.createdAt).toLocaleString('vi-VN') },
    { key: 'actorName', label: 'Người thực hiện' },
    { key: 'action', label: 'Thao tác' },
    { key: 'entity', label: 'Đối tượng' },
    { key: 'entityId', label: 'Mã' },
  ];
  const actions = [...new Set(rows.map((r) => r.action))].sort();

  return (
    <>
      <PageHead title="Nhật ký truy vết" note="Chỉ đọc, 1.000 dòng mới nhất." />
      <Alerts error={error} />
      <DataTable
        columns={columns}
        rows={rows.filter((r) => !action || r.action === action)}
        exportName="nhat-ky"
        filters={(
          <select aria-label="Thao tác" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">Mọi thao tác</option>
            {actions.map((a) => <option key={a}>{a}</option>)}
          </select>
        )}
        actions={(r) => <button className="outline" onClick={() => setItem(r)}>Chi tiết</button>}
      />
      {item && (
        <Modal title={`${item.action} - ${item.entity} ${item.entityId ?? ''}`} wide onClose={close}>
          <div className="form-grid">
            <div><h4>Trước</h4><pre className="code">{JSON.stringify(item.before, null, 2) || '-'}</pre></div>
            <div><h4>Sau</h4><pre className="code">{JSON.stringify(item.after, null, 2) || '-'}</pre></div>
          </div>
        </Modal>
      )}
    </>
  );
}
