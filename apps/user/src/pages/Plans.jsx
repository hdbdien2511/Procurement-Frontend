import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { useCatalog } from '../catalog';
import { Badge, STATUS_LABEL } from '../status';
import PlanForm from './PlanForm';

export default function Plans() {
  const { user, hasRole } = useAuth();
  const catalog = useCatalog();
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [year, setYear] = useState('');
  const [division, setDivision] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const isFad = hasRole('FAD_BUDGET');
  const canCreate = isFad || hasRole('REQUESTER');

  const load = useCallback(() => {
    const qs = new URLSearchParams(Object.entries({ year, division, status }).filter(([, v]) => v));
    setError('');
    api(`/budget-plans?${qs}`)
      .then(setRows)
      .catch((e) => setError(e.message));
  }, [year, division, status]);
  useEffect(load, [load]);

  const remove = async (p) => {
    if (!window.confirm(`Xóa phiếu #${p.id} (${p.division} ${p.year})?`)) return;
    try {
      await api(`/budget-plans/${p.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const clone = async (p) => {
    const target = window.prompt('Kế thừa sang năm nào?', String(p.year + 1));
    if (!target) return;
    try {
      const r = await api('/budget-plans/clone', {
        method: 'POST',
        body: { fromPlanId: p.id, year: Number(target) },
      });
      nav(`/plans/${r.id}`);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>Phiếu dự toán ngân sách</h2>
      <div className="row">
        <label>
          Năm
          <input value={year} onChange={(e) => setYear(e.target.value)} placeholder="tất cả" />
        </label>
        <label>
          Khối
          <select value={division} onChange={(e) => setDivision(e.target.value)}>
            <option value="">Tất cả</option>
            {catalog?.divisions.map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
          </select>
        </label>
        <label>
          Trạng thái
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả</option>
            {['DRAFT', 'PENDING', 'ACTIVE', 'RETURNED'].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </label>
        {canCreate && <button onClick={() => setCreating(!creating)}>{creating ? 'Đóng' : 'Lập phiếu mới'}</button>}
      </div>
      {error && <div className="error">{error}</div>}

      {creating && catalog && user && (
        <PlanForm
          catalog={catalog}
          divisions={isFad ? [] : user.divisions}
          submitLabel="Lưu nháp"
          initial={{
            year: new Date().getFullYear() + 1,
            division: user.divisions[0] || catalog.divisions.find((d) => d.active)?.code || '',
            note: '',
            lines: [],
          }}
          onSubmit={async (v) => {
            const r = await api('/budget-plans', {
              method: 'POST',
              body: {
                year: v.year,
                division: v.division,
                note: v.note || null,
                lines: v.lines.map((l) => ({ ...l, projectCode: l.projectCode || null })),
              },
            });
            nav(`/plans/${r.id}`);
          }}
        />
      )}

      <table>
        <thead>
          <tr><th>#</th><th>Năm</th><th>Khối</th><th>Trạng thái</th><th className="num">Tổng dự toán</th><th /></tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td><Link to={`/plans/${p.id}`}>#{p.id}</Link></td>
              <td>{p.year}</td>
              <td>{p.division}</td>
              <td><Badge status={p.status} />{p.status === 'PENDING' && <small>{p.flow[p.stepIndex]?.name}</small>}</td>
              <td className="num">{money(p.total)}</td>
              <td>
                {canCreate && p.status === 'ACTIVE' && <button className="secondary" onClick={() => void clone(p)}>Kế thừa</button>}
                {canCreate && ['DRAFT', 'RETURNED'].includes(p.status) && <button className="danger" onClick={() => void remove(p)}>Xóa</button>}
              </td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={6} className="muted">Chưa có phiếu nào.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
