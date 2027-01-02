import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { CASE_STATUSES, CHANNEL_LABEL, PART_LABEL, caseColumns, useMeta } from '../review';
import { STATUS_LABEL } from '../status';
import { Alerts, DataTable, PageHead } from '../ui';
import { useChangeColumn } from './review/Changes';
import { Kpis } from '../workspace';

const NO_FILTER = { status: '', docType: '', channel: '', assignee: '', overdue: false };

function Report() {
  const [r, setReport] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/review/report').then(setReport).catch((e) => setError(e.message));
  }, []);
  if (!r) return <Alerts error={error} />;
  return (
    <>
      <Kpis items={[
        { label: 'Tổng số hồ sơ', value: r.total ?? '-' },
        { label: 'Phiếu quá hạn', value: r.overdueParts ?? '-', bad: r.overdueParts > 0 },
        { label: 'Số vòng bổ sung trung bình', value: typeof r.avgRounds === 'number' ? r.avgRounds.toFixed(1) : r.avgRounds ?? '-' },
        { label: 'Hồ sơ đã gộp', value: r.merged ?? '-' },
      ]} />
      <div className="card">
        <div>{Object.entries(r.byStatus || {}).map(([s, n]) => <span key={s} className={`badge ${s}`}>{STATUS_LABEL[s] || s}: {n}</span>)}</div>
        {(r.byPart || []).map((p) => (
          <div key={p.part} className="muted">
            {PART_LABEL[p.part] || p.part}: {p.decided} kết luận, trung bình {typeof p.avgHours === 'number' ? p.avgHours.toFixed(1) : '-'} giờ
          </div>
        ))}
      </div>
    </>
  );
}

export default function ReviewQueue() {
  const { can } = useAuth();
  const canWork = can('review.finance', 'review.legal', 'review.coordinate');
  const canAll = can('review.coordinate', 'review.audit');
  const [scope, setScope] = useState(canWork || !canAll ? 'queue' : 'all');
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState(NO_FILTER);
  const [error, setError] = useState('');
  const meta = useMeta(setError);

  useEffect(() => {
    let current = true;
    setRows([]);
    setError('');
    api(`/review/cases?scope=${scope}`)
      .then((list) => { if (current) setRows(list); })
      .catch((e) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [scope]);

  const set = (k) => (e) => setFilter({ ...filter, [k]: e.target.value });
  const assignees = [...new Set(rows.flatMap((r) => (r.parts || []).map((p) => p.assigneeName).filter(Boolean)))];
  const shown = rows.filter((r) => (!filter.status || r.status === filter.status)
    && (!filter.docType || r.docType === filter.docType)
    && (!filter.channel || r.channel === filter.channel)
    && (!filter.assignee || r.parts?.some((p) => p.assigneeName === filter.assignee))
    && (!filter.overdue || r.overdue));

  const changes = useChangeColumn(rows);
  const columns = caseColumns(meta);
  columns.splice(2, 0, {
    key: 'requesterName',
    label: 'Người đề xuất',
    render: (r) => <>{r.requesterName}<small>{r.division}</small></>,
  });
  columns.splice(4, 0, changes.column);
  const select = (key, label, all, options) => (
    <select aria-label={label} value={filter[key]} onChange={set(key)}>
      <option value="">{all}</option>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );

  return (
    <>
      <PageHead title="Hàng chờ rà soát" note={`${shown.length} hồ sơ`}>
        {canWork && canAll && (
          <div className="checks">
            {[['queue', 'Việc của tôi'], ['all', 'Tất cả hồ sơ']].map(([v, label]) => (
              <button type="button" key={v} className={`check ${scope === v ? 'on' : ''}`} aria-pressed={scope === v} onClick={() => setScope(v)}>{label}</button>
            ))}
          </div>
        )}
      </PageHead>
      {canAll && <Report />}
      {changes.modal}
      <Alerts error={error} />
      <DataTable
        columns={columns}
        rows={shown}
        rowClass={(r) => (r.overdue ? 'bad' : '')}
        exportName="hang-cho-ra-soat"
        empty="Không có hồ sơ nào."
        filters={(
          <>
            {select('status', 'Trạng thái', 'Mọi trạng thái', CASE_STATUSES.map((s) => [s, STATUS_LABEL[s]]))}
            {select('docType', 'Loại hồ sơ', 'Mọi loại', (meta?.docTypes || []).map((t) => [t.code, t.label]))}
            {select('channel', 'Kênh', 'Mọi kênh', Object.entries(CHANNEL_LABEL))}
            {select('assignee', 'Người phụ trách', 'Mọi người phụ trách', assignees.map((a) => [a, a]))}
            <button type="button" className={`check ${filter.overdue ? 'on' : ''}`} aria-pressed={filter.overdue} onClick={() => setFilter({ ...filter, overdue: !filter.overdue })}>Chỉ quá hạn</button>
          </>
        )}
        actions={(r) => <Link className="btn outline" to={`/review/cases/${r.id}`}>Mở</Link>}
      />
    </>
  );
}
