import { Fragment, useState } from 'react';
import { money } from '../api';
import { MONTHS, lineTotal } from '../budgetTemplate';
import { Req } from '../ui';

export default function PlanForm({ catalog, initial, lockHeader, divisions, submitLabel, onSubmit }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Mã ngừng dùng chỉ còn hiện ở dòng đang chọn nó, để người lập thấy và đổi.
  const options = (list, current) => list.filter((c) => c.active || c.code === current);
  const optionText = (c) => `${c.code} - ${c.name}${c.active ? '' : ' (ngừng dùng)'}`;
  const rateOf = (code) => Number(catalog.currencies.find((c) => c.code === code)?.rate || 0);
  const inVnd = (l) => Math.round((Number(l.amount) || 0) * rateOf(l.currency || 'VND'));

  const typeOf = (code) => catalog.costCodes.find((c) => c.code === code)?.expenseType || 'BAU';
  // Phòng ban đã khai danh sách mã thì chỉ chọn trong đó.
  const codesOf = (division) => {
    const own = catalog.divisions.find((d) => d.code === division)?.costCodes;
    return own?.length ? catalog.costCodes.filter((c) => own.includes(c.code)) : catalog.costCodes;
  };
  const setLine = (i, patch) =>
    setV({ ...v, lines: v.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)) });
  const addLine = () =>
    setV({
      ...v,
      lines: [
        ...v.lines,
        { costCode: codesOf(v.division).find((c) => c.active)?.code || '', costCenter: catalog.costCenters.find((c) => c.active)?.code || '', projectCode: '', currency: 'VND', amount: '' },
      ],
    });
  const total = v.lines.reduce((s, l) => s + inVnd(l), 0);
  // Dòng có 12 tháng thì số tiền cả năm tự cộng từ các tháng.
  const setMonth = (i, n, value) => {
    const months = v.lines[i].months.map((m, k) => (k === n ? value : m));
    setLine(i, { months, amount: lineTotal(months) });
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await onSubmit({
        ...v,
        lines: v.lines.map((l) => ({ ...l, amount: Number(l.amount), months: l.months ? l.months.map((m) => Number(m) || 0) : null })),
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const divisionOptions = options(catalog.divisions, v.division).filter((d) => divisions.length === 0 || divisions.includes(d.code));
  const select = (i, field, list, blank) => (
    <select aria-label={field} value={v.lines[i][field] || ''} onChange={(e) => setLine(i, { [field]: e.target.value })}>
      {blank && <option value="">{blank}</option>}
      {options(list, v.lines[i][field]).map((c) => <option key={c.code} value={c.code}>{optionText(c)}</option>)}
    </select>
  );

  return (
    <>
      <div className="form-grid">
        <label><span>Năm<Req /></span><input required type="number" value={v.year} disabled={lockHeader} onChange={(e) => setV({ ...v, year: Number(e.target.value) })} /></label>
        <label><span>Phòng ban<Req /></span>
          <select required value={v.division} disabled={lockHeader} onChange={(e) => setV({ ...v, division: e.target.value })}>
            {divisionOptions.map((d) => <option key={d.code} value={d.code}>{d.code} - {d.name}</option>)}
          </select>
        </label>
        <label className="full">Ghi chú<input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></label>
      </div>

      <div className="table-scroll">
        <table className="edit">
          <thead>
            <tr><th>Mã chi phí (L8)<Req /></th><th>Cost Center<Req /></th><th>Dự án (L10)</th><th>BAU/NEW</th><th>Loại tiền</th><th className="num">Số tiền<Req /></th><th className="num">Quy đổi VND</th><th /></tr>
          </thead>
          <tbody>
            {v.lines.map((l, i) => (
              <Fragment key={i}>
              <tr>
                <td>
                  <select aria-label="Mã chi phí" value={l.costCode || ''} onChange={(e) => setLine(i, { costCode: e.target.value, expenseType: typeOf(e.target.value) })}>
                    {options([...codesOf(v.division), ...catalog.costCodes.filter((c) => c.code === l.costCode && !codesOf(v.division).includes(c))], l.costCode).map((c) => <option key={c.code} value={c.code}>{optionText(c)}</option>)}
                  </select>
                </td>
                <td>{select(i, 'costCenter', catalog.costCenters)}</td>
                <td>{select(i, 'projectCode', catalog.projects, '(không dự án)')}</td>
                <td>
                  <select aria-label="BAU hoặc NEW" value={l.expenseType || typeOf(l.costCode)} onChange={(e) => setLine(i, { expenseType: e.target.value })}>
                    <option>BAU</option>
                    <option>NEW</option>
                  </select>
                </td>
                <td>
                  <select aria-label="Loại tiền" value={l.currency || 'VND'} onChange={(e) => setLine(i, { currency: e.target.value })}>
                    {options(catalog.currencies, l.currency).map((c) => <option key={c.code}>{c.code}</option>)}
                  </select>
                </td>
                <td className="num"><input aria-label="Số tiền" type="number" min={0} value={l.amount} readOnly={Boolean(l.months)} onChange={(e) => setLine(i, { amount: e.target.value })} /></td>
                <td className="num">{money(inVnd(l))}</td>
                <td><button type="button" className="danger" onClick={() => setV({ ...v, lines: v.lines.filter((_, idx) => idx !== i) })} aria-label="Xóa dòng">✕</button></td>
              </tr>
              {l.months && (
                <tr>
                  <td colSpan={8}>
                    <details>
                      <summary>Số tiền 12 tháng{l.costName ? ` - ${l.costName}` : ''}</summary>
                      <div className="months">
                        {l.months.map((m, n) => (
                          <label key={MONTHS[n]}>{MONTHS[n]}<input type="number" min={0} value={m} onChange={(e) => setMonth(i, n, e.target.value)} /></label>
                        ))}
                      </div>
                    </details>
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
            {!v.lines.length && <tr><td colSpan={8} className="empty">Chưa có dòng nào.</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={6}><strong>Tổng quy đổi VND</strong></td><td className="num"><strong>{money(total)}</strong></td><td /></tr></tfoot>
        </table>
      </div>

      {error && <div className="alert error">{error}</div>}
      <div className="form-actions">
        <button type="button" className="outline" onClick={addLine}>+ Thêm dòng</button>
        <button type="button" disabled={busy || v.lines.length === 0 || v.lines.some((l) => !(Number(l.amount) > 0))} onClick={() => void submit()}>{submitLabel}</button>
      </div>
    </>
  );
}
