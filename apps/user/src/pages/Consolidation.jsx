import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { Badge, STATUS_LABEL } from '../status';
import { Alerts, DataTable, PageHead, Skeleton } from '../ui';
import PackagePanel from './plan/PackagePanel';
import { ask } from '../dialog';

export default function Consolidation() {
  const { can } = useAuth();
  const [year, setYear] = useState(new Date().getFullYear() + 1);
  const [data, setData] = useState(null);
  const [packs, setPacks] = useState(null);
  const packaging = can('budget_package.manage', 'budget_package.decide');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    setError('');
    setData(null);
    setPacks(null);
    api(`/budget-plans/consolidated?year=${year}`).then(setData).catch((e) => setError(e.message));
    if (packaging) api(`/budget-packages?year=${year}`).then(setPacks).catch((e) => setError(e.message));
  }, [year, packaging]);
  useEffect(load, [load]);

  const waiting = data?.byDivision.filter((d) => d.status === 'APPROVED') || [];
  const unfinished = data?.byDivision.filter((d) => d.status && !['APPROVED', 'ACTIVE'].includes(d.status)) || [];

  // Chỉ áp dụng được sau khi ĐHĐCĐ duyệt gói trình; máy chủ kiểm lại.
  const approvedByAgm = !packs || packs.packages.some((p) => p.status === 'APPROVED');

  const apply = async () => {
    if (!await ask(`Áp dụng chính thức ngân sách năm ${year} đã được ĐHĐCĐ duyệt vào Budget Control? Số đã áp dụng chỉ thay đổi qua đề nghị điều chỉnh. Kỳ khóa khi mọi Phòng ban đã áp dụng.`)) return;
    setError('');
    setMsg('');
    try {
      const r = await api('/budget-plans/apply', { method: 'POST', body: { year } });
      setMsg(`Đã áp dụng ${r.count} phiếu.`);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const columns = [
    { key: 'groupName', label: 'Khối', value: (r) => r.groupName || '' },
    { key: 'division', label: 'Phòng ban' },
    { key: 'status', label: 'Trạng thái', value: (r) => (r.status ? STATUS_LABEL[r.status] : 'Chưa nộp'), render: (r) => (r.status ? <Badge status={r.status} /> : <span className="badge">Chưa nộp</span>) },
    { key: 'planId', label: 'Phiếu', value: (r) => r.planId || '', render: (r) => (r.planId ? <Link to={`/plans/${r.planId}`}>#{r.planId}</Link> : '-') },
    { key: 'total', label: 'Tổng dự toán (VND)', num: true, render: (r) => money(r.total) },
  ];

  const groups = {};
  for (const d of data?.byDivision || []) groups[d.groupName || 'Khác'] = (groups[d.groupName || 'Khác'] || 0) + d.total;

  return (
    <>
      <PageHead title="Tổng hợp ngân sách" note="CEO, HĐQT và ĐHĐCĐ phê duyệt ngoài hệ thống, ghi nhận bằng gói trình. Ngân sách chỉ vào Budget Control sau khi áp dụng chính thức.">
        <select aria-label="Năm" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {[-2, -1, 0, 1, 2].map((n) => new Date().getFullYear() + n).map((y) => <option key={y} value={y}>Năm {y}</option>)}
        </select>
        {can('budget_plan.apply') && (
          <button
            disabled={!waiting.length || !approvedByAgm}
            data-why={waiting.length ? 'Chưa có gói trình được ĐHĐCĐ duyệt.' : 'Chưa có phiếu nào chờ áp dụng.'}
            onClick={() => void apply()}
          >Áp dụng chính thức ({waiting.length})</button>
        )}
      </PageHead>
      <Alerts error={error} msg={msg} />
      {!data ? !error && <Skeleton /> : (
        <>
          <div className="stats">
            <div className="card stat"><div><small>Tổng toàn bộ</small><strong>{money(data.total)}</strong></div></div>
            <div className="card stat"><div><small>Đã duyệt, chờ áp dụng</small><strong>{money(data.totals.APPROVED)}</strong></div></div>
            <div className="card stat"><div><small>Đã áp dụng</small><strong>{money(data.totals.ACTIVE)}</strong></div></div>
            <div className="card stat"><div><small>Phòng ban chưa nộp</small><strong>{data.missing.length}</strong></div></div>
          </div>
          {packs && <PackagePanel year={year} info={packs} onChange={load} onError={setError} />}
          <DataTable columns={columns} rows={data.byDivision} rowKey="division" exportName={`tong-hop-${year}`} empty="Chưa có Phòng ban." />
          <div className="grid-2">
            <div className="card">
              <h3>Theo Khối (VND)</h3>
              <table>
                <tbody>{Object.entries(groups).map(([name, total]) => <tr key={name}><td>{name}</td><td className="num">{money(total)}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="card">
              <h3>Theo mã chi phí (VND)</h3>
              <table>
                <tbody>
                  {data.byCostCode.map((c) => <tr key={c.costCode}><td>{c.costCode}</td><td className="num">{money(c.total)}</td></tr>)}
                  {!data.byCostCode.length && <tr><td className="empty">Chưa có số liệu.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          {data.applications.length > 0 && (
            <div className="card">
              <h3>Lịch sử áp dụng</h3>
              <table>
                <thead><tr><th>Thời điểm</th><th>Người áp dụng</th><th>Văn bản phê duyệt</th><th className="num">Số phiếu</th><th className="num">Tổng (VND)</th></tr></thead>
                <tbody>
                  {data.applications.map((a) => (
                    <tr key={a.id}><td>{new Date(a.appliedAt).toLocaleString('vi-VN')}</td><td>{a.appliedBy}</td><td>{a.reference}</td><td className="num">{a.planCount}</td><td className="num">{money(a.total)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
