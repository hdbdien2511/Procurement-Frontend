import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { Alerts, Skeleton } from '../../ui';
import { LevelBadge } from '../ReviewRules';

const ORDER = { BLOCK: 0, WARN: 1, SUGGEST: 2 };

const Item = ({ r }) => (
  <li>
    <LevelBadge level={r.level} /> <b>{r.code}</b> {r.title}
    {r.evidence && <div className="muted">“{r.evidence}”</div>}
  </li>
);

// Kết quả áp quy tắc lên các tệp Word của vòng hiện tại; chỉ để tham khảo.
export default function RuleCheck({ caseId, files }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const newest = Math.max(0, ...files.map((f) => f.id));
  const load = useCallback(() => {
    api(`/review/cases/${caseId}/rules`).then((r) => { setData(r); setError(''); }).catch((e) => setError(e.message));
  }, [caseId]);
  useEffect(load, [load, newest]);
  const changeKind = (e) => {
    api(`/review/cases/${caseId}/contract-kind`, { method: 'PUT', body: { kind: e.target.value || null } }).then(load).catch((x) => setError(x.message));
  };
  if (data && !data.results.length && !data.kinds.length) return null;
  const by = (status) => (data?.results || []).filter((r) => r.status === status).sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  const flagged = by('FLAG');
  const groups = [['Cần người đánh giá', by('MANUAL')], ['Không phát hiện vấn đề', by('OK')]];
  return (
    <section className="card">
      <h3>Rà soát theo quy tắc</h3>
      <Alerts error={error} />
      {!data && !error && <Skeleton />}
      {data && (
        <>
          {data.kinds.length > 0 && (
            <div className="type-picks">
              <label>Loại hợp đồng
                <select value={data.kind || ''} onChange={changeKind} disabled={!data.canSetKind} data-why="Chỉ người rà soát đổi được khi hồ sơ còn mở.">
                  <option value="">Chưa rõ (kiểm mọi quy tắc)</option>
                  {data.kinds.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
                </select>
              </label>
              {data.kindByRequester && <span className="badge PENDING">Người gửi chọn, cần kiểm lại</span>}
            </div>
          )}
          <p className="muted">{data.files.length ? `Đã đọc: ${data.files.join(', ')}. Máy chỉ tìm từ khóa và tỷ lệ %, người rà soát quyết định.` : 'Chưa có tệp Word (.docx) đọc được nên máy không kiểm được.'}</p>
          {data.unread.length > 0 && <p><span className="badge PENDING">Chưa kiểm</span> {data.unread.join(', ')}</p>}
          {data.files.length > 0 && (flagged.length
            ? <ul className="rule-list">{flagged.map((r) => <Item key={r.code} r={r} />)}</ul>
            : <p>Máy không phát hiện điểm cần chú ý.</p>)}
          {groups.filter(([, list]) => list.length).map(([title, list]) => (
            <details key={title}>
              <summary>{`${title} (${list.length})`}</summary>
              <ul className="rule-list">{list.map((r) => <Item key={r.code} r={r} />)}</ul>
            </details>
          ))}
        </>
      )}
    </section>
  );
}
