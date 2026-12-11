import { useState } from 'react';
import { money } from '../api';

export default function PlanForm({ catalog, initial, lockHeader, divisions, submitLabel, onSubmit }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Mã ngừng dùng chỉ còn hiện ở dòng đang chọn nó, để người lập thấy và đổi.
  const options = (list, current) => list.filter((c) => c.active || c.code === current);
  const optionText = (c) => `${c.code} - ${c.name}${c.active ? '' : ' (ngừng dùng)'}`;

  const setLine = (i, patch) =>
    setV({ ...v, lines: v.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)) });
  const addLine = () =>
    setV({
      ...v,
      lines: [
        ...v.lines,
        { costCode: catalog.costCodes.find((c) => c.active)?.code || '', costCenter: catalog.costCenters.find((c) => c.active)?.code || '', projectCode: '', amount: 0 },
      ],
    });
  const total = v.lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await onSubmit(v);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const divisionOptions = options(catalog.divisions, v.division).filter((d) => divisions.length === 0 || divisions.includes(d.code));

  return (
    <div className="card">
      <div className="row">
        <label>
          Năm
          <input type="number" value={v.year} disabled={lockHeader} onChange={(e) => setV({ ...v, year: Number(e.target.value) })} />
        </label>
        <label>
          Khối/Phòng ban
          <select value={v.division} disabled={lockHeader} onChange={(e) => setV({ ...v, division: e.target.value })}>
            {divisionOptions.map((d) => (
              <option key={d.code} value={d.code}>{d.code} - {d.name}</option>
            ))}
          </select>
        </label>
        <label style={{ flex: 1 }}>
          Ghi chú
          <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
        </label>
      </div>

      <table>
        <thead>
          <tr><th>Code chi phí</th><th>Cost Center</th><th>Dự án (trống nếu BAU)</th><th className="num">Số tiền (VND)</th><th /></tr>
        </thead>
        <tbody>
          {v.lines.map((l, i) => (
            <tr key={i}>
              <td>
                <select value={l.costCode} onChange={(e) => setLine(i, { costCode: e.target.value })}>
                  {options(catalog.costCodes, l.costCode).map((c) => <option key={c.code} value={c.code}>{optionText(c)}</option>)}
                </select>
              </td>
              <td>
                <select value={l.costCenter} onChange={(e) => setLine(i, { costCenter: e.target.value })}>
                  {options(catalog.costCenters, l.costCenter).map((c) => <option key={c.code} value={c.code}>{optionText(c)}</option>)}
                </select>
              </td>
              <td>
                <select value={l.projectCode} onChange={(e) => setLine(i, { projectCode: e.target.value })}>
                  <option value="">(BAU)</option>
                  {options(catalog.projects, l.projectCode).map((c) => <option key={c.code} value={c.code}>{optionText(c)}</option>)}
                </select>
              </td>
              <td className="num">
                <input type="number" min={0} value={l.amount} onChange={(e) => setLine(i, { amount: Number(e.target.value) })} />
              </td>
              <td>
                <button className="danger" onClick={() => setV({ ...v, lines: v.lines.filter((_, idx) => idx !== i) })}>Xóa</button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={3}><strong>Tổng</strong></td><td className="num"><strong>{money(total)}</strong></td><td /></tr>
        </tfoot>
      </table>

      <p className="muted">Chưa có mã chi phí cần dùng? Đề nghị FAD ngân sách tạo mã trong Danh mục.</p>
      {error && <div className="error">{error}</div>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="secondary" onClick={addLine}>+ Thêm dòng</button>
        <button disabled={busy || v.lines.length === 0} onClick={() => void submit()}>{submitLabel}</button>
      </div>
    </div>
  );
}
