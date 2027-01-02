import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { useCatalog } from '../catalog';
import { Badge, STATUS_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead } from '../ui';
import PlanForm from './PlanForm';
import { Kpis } from '../workspace';
import { notify } from '../notify';
import { ask, askText } from '../dialog';

export default function Plans() {
  const { user, can } = useAuth();
  const catalog = useCatalog();
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [year, setYear] = useState('');
  const [division, setDivision] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [params] = useSearchParams();
  const [creating, setCreating] = useState(params.has('new') && can('budget_plan.edit'));
  const canCreate = can('budget_plan.edit');
  const close = useCallback(() => setCreating(false), []);

  const load = useCallback(() => {
    api('/budget-plans').then(setRows).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const remove = async (p) => {
    if (!await ask(`Xóa phiếu #${p.id} (${p.division} ${p.year})?`)) return;
    try {
      await api(`/budget-plans/${p.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const clone = async (p) => {
    const target = await askText('Kế thừa sang năm nào?', String(p.year + 1));
    if (target === '') notify('Chưa nhập năm kế thừa.');
    if (!target) return;
    try {
      const r = await api('/budget-plans/clone', { method: 'POST', body: { fromPlanId: p.id, year: Number(target) } });
      nav(`/plans/${r.id}`);
    } catch (e) {
      setError(e.message);
    }
  };

  const columns = [
    { key: 'id', label: 'Phiếu', num: false, render: (p) => <Link to={`/plans/${p.id}`}>#{p.id}</Link> },
    { key: 'year', label: 'Năm' },
    { key: 'division', label: 'Phòng ban' },
    { key: 'status', label: 'Trạng thái', value: (p) => STATUS_LABEL[p.status], render: (p) => <><Badge status={p.status} />{p.fadDraft && <small>Bản nháp FAD</small>}</> },
    { key: 'step', label: 'Bước hiện tại', value: (p) => (p.status === 'PENDING' ? p.flow[p.stepIndex]?.name : '') },
    { key: 'total', label: 'Tổng dự toán (VND)', num: true, render: (p) => money(p.total) },
  ];
  const years = [...new Set(rows.map((r) => r.year))].sort((a, b) => b - a);
  const filter = (label, value, set, options) => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {options.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );

  return (
    <>
      <PageHead title="Phiếu dự toán ngân sách">
        {can('budget_plan.import') && <Link className="btn outline" to="/import">Nạp từ file</Link>}
        {canCreate && <button onClick={() => setCreating(true)}>+ Lập phiếu mới</button>}
      </PageHead>
      <Alerts error={error} />
      <Kpis items={[
        { label: 'Tổng số phiếu', value: rows.length, on: !status, onClick: () => setStatus('') },
        { label: 'Chờ bạn duyệt', value: rows.filter((x) => x.canDecide).length },
        ...[['PENDING', 'Đang chờ duyệt'], ['RETURNED', 'Bị trả lại'], ['ACTIVE', 'Đã áp dụng']].map(([key, label]) => (
          { label, value: rows.filter((x) => x.status === key).length, on: status === key, onClick: () => setStatus(key) })),
      ]} />
      <DataTable
        columns={columns}
        rows={rows.filter((p) => (!year || p.year === Number(year)) && (!division || p.division === division) && (!status || p.status === status))}
        exportName="phieu-du-toan"
        empty="Chưa có phiếu nào."
        filters={(
          <>
            {filter('Mọi năm', year, setYear, years.map((y) => [y, y]))}
            {filter('Mọi Phòng ban', division, setDivision, (catalog?.divisions || []).map((d) => [d.code, d.code]))}
            {filter('Mọi trạng thái', status, setStatus, ['DRAFT', 'PENDING', 'CHO_KY', 'APPROVED', 'ACTIVE', 'RETURNED', 'REJECTED', 'CANCELLED'].map((s) => [s, STATUS_LABEL[s]]))}
          </>
        )}
        actions={(p) => (
          <>
            <Link className="btn outline" to={`/plans/${p.id}`}>{['DRAFT', 'RETURNED'].includes(p.status) && canCreate ? 'Sửa' : 'Xem'}</Link>
            {canCreate && !p.partial && p.status === 'ACTIVE' && <button className="outline" onClick={() => void clone(p)}>Kế thừa</button>}
            {canCreate && !p.assignedOnly && ['DRAFT', 'RETURNED'].includes(p.status) && <button className="danger" onClick={() => void remove(p)}>Xóa</button>}
          </>
        )}
      />
      {creating && catalog && user && (
        <Modal title="Lập phiếu dự toán" wide onClose={close}>
          <PlanForm
            catalog={catalog}
            divisions={user.writeAll ? [] : user.divisions}
            submitLabel="Lưu nháp"
            notice={(v) => {
              const old = rows.find((p) => ['RETURNED', 'REJECTED'].includes(p.status) && p.year === v.year && p.division === v.division);
              return old ? `Phiếu #${old.id} bị trả lại hoặc từ chối sẽ được thay bằng phiếu mới và chuyển sang Đã hủy.` : '';
            }}
            initial={{
              year: new Date().getFullYear() + 1,
              division: user.divisions[0] || catalog.divisions.find((d) => d.active)?.code || '',
              note: '',
              lines: [],
            }}
            onSubmit={async (v) => {
              const r = await api('/budget-plans', {
                method: 'POST',
                body: { year: v.year, division: v.division, note: v.note || null, lines: v.lines.map((l) => ({ ...l, projectCode: l.projectCode || null })) },
              });
              nav(`/plans/${r.id}`);
            }}
          />
        </Modal>
      )}
    </>
  );
}
