import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Alerts, PageHead, Req, Skeleton } from '../ui';

const EXTRA_TOTAL = 30;

export default function Criteria() {
  const { can } = useAuth();
  const canEdit = can('supplier_eval.manage');
  const [year, setYear] = useState(new Date().getFullYear());
  const [groupId, setGroupId] = useState('');
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    if (year < 2000 || year > 2100) return;
    api(`/supplier-criteria?year=${year}`).then(setData).catch((e) => setError(e.message));
  }, [year]);
  useEffect(load, [load]);

  const group = Number(groupId) || data?.groups[0]?.id;
  useEffect(() => {
    const saved = (data?.items || []).filter((i) => i.groupId === group).map(({ name, weight }) => ({ name, weight }));
    setRows(saved.length ? saved : [{ name: '', weight: '' }, { name: '', weight: '' }]);
  }, [data, group]);

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;

  const total = rows.reduce((s, r) => s + (Number(r.weight) || 0), 0);
  const change = (i, patch) => {
    setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
    setMsg('');
  };
  const reset = () => { setError(''); setMsg(''); };

  const save = async () => {
    reset();
    try {
      await api('/supplier-criteria', {
        method: 'PUT',
        body: { groupId: group, year, criteria: rows.map((r) => ({ name: r.name.trim(), weight: Number(r.weight) })) },
      });
      setMsg('Đã lưu. Áp dụng cho đợt đánh giá mở từ bây giờ.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <PageHead title="Tiêu chí đánh giá nhà cung cấp" note="Tiêu chuẩn 70% cố định. Mở rộng 30% gồm 2 đến 4 tiêu chí, đặt theo nhóm và năm." />
      <div className="row">
        <label><span>Năm<Req /></span><input required type="number" value={year} onChange={(e) => { setYear(Number(e.target.value)); reset(); }} /></label>
        <label><span>Nhóm nhà cung cấp<Req /></span>
          <select required value={group || ''} onChange={(e) => { setGroupId(e.target.value); reset(); }}>
            {data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      </div>
      <Alerts error={error} msg={msg} />
      <div className="grid-2">
        <div className="card">
          <h3>Tiêu chuẩn (70%)</h3>
          <table>
            <thead><tr><th>Tiêu chí</th><th className="num">Trọng số %</th></tr></thead>
            <tbody>{data.standard.map((c) => <tr key={c.key}><td>{c.name}</td><td className="num">{c.weight}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="card">
          <h3>Mở rộng (30%)</h3>
          {!group && <p className="muted">Chưa có nhóm nhà cung cấp. Tạo nhóm ở trang Nhà cung cấp.</p>}
          {group && (
            <>
              <table className="edit">
                <thead><tr><th>Tiêu chí</th><th className="num">Trọng số %</th>{canEdit && <th />}</tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td><input aria-label={`Tên tiêu chí ${i + 1}`} value={r.name} disabled={!canEdit} onChange={(e) => change(i, { name: e.target.value })} /></td>
                      <td><input aria-label={`Trọng số ${i + 1}`} type="number" min={1} value={r.weight} disabled={!canEdit} onChange={(e) => change(i, { weight: e.target.value })} /></td>
                      {canEdit && <td><button type="button" className="danger" disabled={rows.length <= 2} data-why="Phải giữ ít nhất 2 tiêu chí." onClick={() => setRows(rows.filter((_, n) => n !== i))} aria-label="Xóa tiêu chí">✕</button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={total === EXTRA_TOTAL ? 'muted' : 'neg'}>Tổng: {total}% / {EXTRA_TOTAL}%</p>
              {canEdit && (
                <div className="form-actions">
                  <button type="button" className="outline" disabled={rows.length >= 4} data-why="Tối đa 4 tiêu chí." onClick={() => setRows([...rows, { name: '', weight: '' }])}>+ Thêm tiêu chí</button>
                  <button type="button" disabled={total !== EXTRA_TOTAL || rows.some((r) => !r.name.trim())} data-why={`Tổng trọng số phải bằng ${EXTRA_TOTAL} và mỗi tiêu chí phải có tên.`} onClick={() => void save()}>Lưu</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
