import { Fragment, useState } from 'react';
import { money } from '../api';
import { MONTHS, buildLines, lineTotal, parseText } from '../budgetTemplate';
import { Icon } from '../icons';
import { Req } from '../ui';
import { readXlsx } from '../xlsx';
import { downloadTemplate } from './Import';
import { ask } from '../dialog';

export default function PlanForm({ catalog, initial, lockHeader, divisions, submitLabel, onSubmit, actions, notice, comparison, allowed, extra, askRemoved }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState([]);

  // Mã ngừng dùng chỉ còn hiện ở dòng đang chọn nó, để người lập thấy và đổi.
  const options = (list, current) => list.filter((c) => c.active || c.code === current);
  const optionText = (c) => `${c.code} - ${c.name}${c.active ? '' : ' (ngừng dùng)'}`;
  const rateOf = (code) => Number(catalog.currencies.find((c) => c.code === code)?.rate || 0);
  const inVnd = (l) => Math.round((Number(l.amount) || 0) * rateOf(l.currency || 'VND'));

  const typeOf = (code) => catalog.costCodes.find((c) => c.code === code)?.expenseType || 'BAU';
  // Máy chủ trả danh sách mã Phòng ban được dùng; null là không giới hạn.
  // allowed: người được giao việc chỉ chọn được mã trong phần của mình.
  const codesOf = (division) => {
    const own = catalog.divisions.find((d) => d.code === division)?.costCodes;
    const list = own ? catalog.costCodes.filter((c) => own.includes(c.code)) : catalog.costCodes;
    return allowed ? list.filter(allowed) : list;
  };
  const compared = new Map((comparison?.rows || []).map((r) => [r.costCode, r]));
  const setLine = (i, patch) =>
    setV({ ...v, lines: v.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)) });
  const addLine = (code, type) =>
    setV({
      ...v,
      lines: [
        ...v.lines,
        { costCode: code || codesOf(v.division).find((c) => c.active)?.code || '', expenseType: code ? type || typeOf(code) : undefined, costCenter: catalog.costCenters.find((c) => c.active)?.code || '', projectCode: '', currency: 'VND', amount: '' },
      ],
    });
  const total = v.lines.reduce((s, l) => s + inVnd(l), 0);
  // Mã FAD đã đưa vào mà người lập vừa bỏ hết dòng.
  const removed = askRemoved ? Object.entries(comparison?.forecast || {}).filter(([code]) => !v.lines.some((l) => l.costCode === code)
    && (!allowed || allowed(catalog.costCodes.find((c) => c.code === code) || { code }))) : [];
  // Sửa số cả năm của dòng có 12 tháng thì chia đều, phần lẻ dồn vào tháng 12.
  const setYearly = (i, value) => {
    const all = Math.max(0, Number(value) || 0);
    const each = Math.floor(all / 12);
    setLine(i, { amount: value, months: v.lines[i].months && [...Array(11).fill(each), Math.round((all - each * 11) * 100) / 100] });
  };
  // Dòng có 12 tháng thì số tiền cả năm tự cộng từ các tháng.
  const setMonth = (i, n, value) => {
    const months = v.lines[i].months.map((m, k) => (k === n ? value : m));
    setLine(i, { months, amount: lineTotal(months) });
  };

  // Đọc file mẫu, chỉ lấy dòng đúng Phòng ban và năm của phiếu này.
  const readFile = async (file) => {
    if (!file) return;
    setError('');
    setNotes([]);
    try {
      const rows = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseText(await file.text());
      const parsed = buildLines(rows);
      if (parsed.errors.length) {
        setError(parsed.errors.slice(0, 5).map((e) => `Dòng ${e.row}: ${e.message}`).join(' · '));
        return;
      }
      const mine = parsed.lines.filter((l) => l.division === v.division && l.year === v.year);
      if (!mine.length) {
        setError(`File không có dòng nào của Phòng ban ${v.division} năm ${v.year}.`);
        return;
      }
      if (v.lines.length && !await ask('Thay toàn bộ các dòng đang có bằng dữ liệu trong file?')) return;
      setV({
        ...v,
        lines: mine.map((l) => ({
          costCode: l.costCode, costCenter: l.costCenter, projectCode: l.projectCode, expenseType: l.expenseType,
          currency: l.currency, months: l.months, amount: lineTotal(l.months), attributes: l.attributes, costName: l.costName,
          justification: v.lines.find((x) => x.costCode === l.costCode && x.costCenter === l.costCenter)?.justification || '',
        })),
      });
      const unknown = [...new Set(mine.map((l) => l.costCode).filter((code) => !catalog.costCodes.some((c) => c.code === code)))];
      setNotes([
        `Đã nạp ${mine.length} dòng từ ${file.name}.`,
        ...(parsed.lines.length > mine.length ? [`Bỏ qua ${parsed.lines.length - mine.length} dòng của Phòng ban hoặc năm khác.`] : []),
        ...(unknown.length ? [`Mã chi phí chưa có trong Danh mục, cần FAD thêm trước khi lưu: ${unknown.join(', ')}.`] : []),
      ]);
    } catch (e) {
      setError(e.message);
    }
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

      {notice?.(v) && <div className="alert warn">{notice(v)}</div>}

      <div className="template-bar">
        <span>Nhập từng dòng bên dưới, hoặc nạp từ file mẫu ngân sách.</span>
        <span className="spacer" />
        <button type="button" className="outline" onClick={() => downloadTemplate(v.year, v.division)}><Icon name="download" size={16} /> Tải file mẫu</button>
        <label className="btn outline">
          <Icon name="upload" size={16} /> Nạp file
          <input type="file" hidden accept=".xlsx,.csv,.txt" onChange={(e) => { void readFile(e.target.files[0]); e.target.value = ''; }} />
        </label>
      </div>
      {notes.length > 0 && <div className="alert ok">{notes.map((n) => <div key={n}>{n}</div>)}</div>}

      {removed.length > 0 && (
        <div className="alert warn">
          <b>Bạn đã bỏ mã có trong forecast của FAD. Ghi lý do bỏ từng mã trước khi gửi duyệt.</b>
          {removed.map(([code, amount]) => (
            <label key={code}>
              <span>{`Lý do bỏ ${code}, FAD forecast ${money(amount)} VND`}</span>
              <input maxLength={2000} value={v.removedNotes?.[code] || ''} onChange={(e) => setV({ ...v, removedNotes: { ...v.removedNotes, [code]: e.target.value } })} />
            </label>
          ))}
        </div>
      )}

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
                <td className="num"><input aria-label="Số tiền" type="number" min={0} value={l.amount} title={l.months ? 'Sửa số cả năm thì chia đều 12 tháng.' : undefined} onChange={(e) => setYearly(i, e.target.value)} /></td>
                <td className="num">{money(inVnd(l))}</td>
                <td><button type="button" className="danger" onClick={() => setV({ ...v, lines: v.lines.filter((_, idx) => idx !== i) })} aria-label="Xóa dòng">✕</button></td>
              </tr>
              {comparison && (
                <tr>
                  <td colSpan={8}>
                    <label>
                      {compared.get(l.costCode)?.forecast != null
                        ? <span>{`Diễn giải khi đổi số. FAD forecast: ${money(compared.get(l.costCode).forecast)} VND, thực chi ${v.year - 1}: ${money(compared.get(l.costCode).actual)} VND`}</span>
                        : compared.get(l.costCode)?.changePct != null
                          ? <span>{`Diễn giải. Thực chi ${v.year - 1}: ${money(compared.get(l.costCode).actual)} VND, chênh lệch ${compared.get(l.costCode).changePct}%`}</span>
                          : <span>{comparison.rows ? `Diễn giải. Mã chưa có thực chi năm ${v.year - 1}` : 'Diễn giải'}</span>}
                      <input value={l.justification || ''} maxLength={2000} onChange={(e) => setLine(i, { justification: e.target.value })} />
                    </label>
                  </td>
                </tr>
              )}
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

      {extra?.(v.lines.map((l) => ({ costCode: l.costCode, expenseType: l.expenseType || typeOf(l.costCode), amount: inVnd(l) })), addLine)}

      <div className="form-actions pinned">
        {error && <div className="alert error">{error}</div>}
        <button type="button" className="outline" onClick={() => addLine()}>+ Thêm dòng</button>
        <button type="button" disabled={busy || (!allowed && v.lines.length === 0) || v.lines.some((l) => !(Number(l.amount) > 0))} data-why="Thêm ít nhất một dòng, mỗi dòng có số tiền lớn hơn 0." onClick={() => void submit()}>{submitLabel}</button>
        {actions}
      </div>
    </>
  );
}
