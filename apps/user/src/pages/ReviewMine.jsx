import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { CASE_STATUSES, caseColumns, useMeta } from '../review';
import { STATUS_LABEL } from '../status';
import { Alerts, DataTable, PageHead } from '../ui';
import { useChangeColumn } from './review/Changes';
import { Kpis } from '../workspace';

export default function ReviewMine() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const meta = useMeta(setError);

  const changes = useChangeColumn(rows);
  const columns = caseColumns(meta);
  columns.splice(3, 0, changes.column);

  useEffect(() => {
    api('/review/cases?scope=mine').then(setRows).catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <PageHead title="Hồ sơ của tôi" note="Kết quả đạt tại cổng rà soát không thay thế bước phê duyệt.">
        <button onClick={() => navigate('/review/new')}>+ Gửi hồ sơ</button>
      </PageHead>
      <Alerts error={error} />
      <Kpis items={[
        { label: 'Tổng số hồ sơ', value: rows.length, on: !status, onClick: () => setStatus('') },
        { label: 'Cần bạn xử lý', value: rows.filter((x) => x.needsMyAction).length },
        ...['DANG_REVIEW', 'CHO_BO_SUNG'].map((s) => ({ label: STATUS_LABEL[s], value: rows.filter((x) => x.status === s).length, on: status === s, onClick: () => setStatus(s) })),
        { label: 'Quá hạn', value: rows.filter((x) => x.overdue).length, bad: rows.some((x) => x.overdue) },
      ]} />
      {changes.modal}
      <DataTable
        columns={columns}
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
    </>
  );
}
