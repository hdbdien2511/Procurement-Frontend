// Bảng lập ngân sách kiểu Excel của một Phòng ban, gom theo Main Item.
import { Fragment, useState } from 'react';
import { Icon } from '../../icons';

const has = (v) => v !== null && v !== undefined && v !== '';
const pick = (typed, fallback) => (has(typed) ? Number(typed) : fallback || 0);
export const keyOf = (l) => `${l.costCode}|${l.expenseType}`;

// Ô số: đang không gõ thì hiện theo đơn vị đã chọn, gõ theo đơn vị đó, lưu bằng VND.
function Num({ value, unit, disabled, label, missing, onChange }) {
  const [text, setText] = useState(null);
  const [start, setStart] = useState('');
  const focus = () => {
    const raw = has(value) ? String(Number(value) / unit.size).replace('.', ',') : '';
    setStart(raw);
    setText(raw);
  };
  const blur = () => {
    if (text !== start) {
      const raw = text.trim().replace(/\./g, '').replace(',', '.');
      const n = Number(raw);
      if (raw === '') onChange(null);
      else if (Number.isFinite(n) && n >= 0) onChange(Math.round(n * unit.size));
    }
    setText(null);
  };
  return (
    <input type="text" inputMode="decimal" aria-label={label} className={missing ? 'sheet-num forecast-missing' : 'sheet-num'} disabled={disabled}
      value={text ?? (has(value) ? unit.show(value) : '')} onFocus={focus} onBlur={blur} onChange={(e) => setText(e.target.value)} />
  );
}

function Text({ value, disabled, label, missing, onChange }) {
  return (
    <textarea rows={2} maxLength={2000} aria-label={label} className={missing ? 'forecast-missing' : ''} value={value || ''} disabled={disabled}
      onChange={(e) => onChange(e.target.value)} />
  );
}

// Số đang hiện của một dòng: ô đã gõ được ưu tiên, còn lại lấy số máy chủ tính ở lần lưu gần nhất.
function figures(l) {
  const calc = l.calc || {};
  const sheet = l.sheet || {};
  const toDate = l.toDate || 0;
  const payDate = calc.payment?.toDate || 0;
  const payForecast = pick(sheet.payForecast, calc.payment?.forecast);
  const manual = l.method === 'MANUAL' && has(l.manualEstimate);
  const total = manual ? Number(l.manualEstimate) : l.estimate || 0;
  const budget = calc.budget || { original: 0, adjustment: 0, total: 0 };
  return {
    payDate, payForecast, payTotal: payDate + payForecast,
    toDate, forecast: total - toDate, total,
    original: budget.original, adjustment: budget.adjustment, budget: budget.total,
    prior: calc.priorActual || 0,
    amount: pick(l.override, l.amount),
    y1: pick(sheet.outlook?.[0], calc.outlook?.[0]), y2: pick(sheet.outlook?.[1], calc.outlook?.[1]), y3: pick(sheet.outlook?.[2], calc.outlook?.[2]),
    khoi: pick(sheet.khoiAmount, 0),
  };
}
const percent = (f) => (f.budget > 0 ? `${Math.round((f.total / f.budget) * 1000) / 10}%` : '-');

export default function ForecastSheet({ lines, year, lastMonth, editable, required, unit, open, onOpen, onLine, onRemove, detail }) {
  // Đủ 12 tháng thì không còn phần ước.
  const full = lastMonth >= 12;
  const last = year - 1;
  const items = [...new Set(lines.map((l) => l.mainItem || l.group))].sort();
  const pay = full ? 1 : 3;
  const columns = 2 + pay * 2 + (full ? 0 : 1) + 4 + 2 + 6 + 3;
  const heads = full ? [`Thực chi ${last}`] : [`Actual ${lastMonth}T`, `Forecast ${12 - lastMonth}T`, `Total ${last}`];

  const setSheet = (l, patch) => onLine(keyOf(l), { sheet: { ...l.sheet, ...patch } });
  const setOutlook = (l, i, v) => setSheet(l, { outlook: [0, 1, 2].map((n) => (n === i ? v : l.sheet?.outlook?.[n] ?? null)) });
  const empty = (l, field, value) => l.amount > 0 && required.includes(field) && !has(typeof value === 'string' ? value.trim() : value);

  const moneyCells = (f, names) => names.map((k) => <td key={k} className="num">{unit.show(f[k])}</td>);

  return (
    <div className="sheet-scroll">
      <table className="sheet">
        <thead>
          <tr>
            <th rowSpan={2} className="sheet-no">No.</th>
            <th rowSpan={2} className="sheet-name">Main item, khoản chi, L8 Code</th>
            <th colSpan={pay}>{`Payment ${last}`}</th>
            <th colSpan={pay}>{`Expense ${last}`}</th>
            {!full && <th rowSpan={2} className="sheet-text">{`Cơ sở ước tính ${12 - lastMonth}T`}</th>}
            <th colSpan={4}>{`Budget ${last}`}</th>
            <th colSpan={2}>So sánh</th>
            <th colSpan={6} className="sheet-fad">FAD plan</th>
            <th colSpan={3} className="sheet-khoi">Khối plan</th>
          </tr>
          <tr>
            {heads.map((h) => <th key={`p${h}`}>{h}</th>)}
            {heads.map((h) => <th key={`e${h}`}>{h}</th>)}
            <th>Gốc</th><th>Điều chỉnh</th><th>Tổng</th><th>% đã dùng</th>
            <th>{`Thực chi ${year - 2}`}</th><th>{full ? `Thực chi ${last}` : `Ước ${last}`}</th>
            <th>{`Budget ${year}`}</th><th>{`Định hướng ${year + 1}`}</th><th>{`Định hướng ${year + 2}`}</th><th>{`Định hướng ${year + 3}`}</th>
            <th className="sheet-text">{`Yếu tố cấu thành chi phí ${year}`}</th><th className="sheet-text">FAD comments</th>
            <th>{`Budget ${year}`}</th><th className="sheet-text">{`Yếu tố cấu thành chi phí ${year}`}</th><th className="sheet-text">Khối comment</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => {
            const own = lines.filter((l) => (l.mainItem || l.group) === item);
            const sum = own.map(figures).reduce((a, f) => Object.fromEntries(Object.keys(f).map((k) => [k, (a[k] || 0) + f[k]])), {});
            return (
              <Fragment key={item}>
                <tr className="sheet-group">
                  <td className="sheet-no">{i + 1}</td>
                  <td className="sheet-name">{item}</td>
                  {moneyCells(sum, full ? ['payTotal', 'total'] : ['payDate', 'payForecast', 'payTotal', 'toDate', 'forecast', 'total'])}
                  {!full && <td />}
                  {moneyCells(sum, ['original', 'adjustment', 'budget'])}
                  <td className="num">{percent(sum)}</td>
                  {moneyCells(sum, ['prior', 'total', 'amount', 'y1', 'y2', 'y3'])}
                  <td /><td />
                  {moneyCells(sum, ['khoi'])}
                  <td /><td />
                </tr>
                {own.map((l) => {
                  const f = figures(l);
                  const key = keyOf(l);
                  const label = (name) => `${name} ${l.costCode}`;
                  return (
                    <Fragment key={key}>
                      <tr>
                        <td className="sheet-no" />
                        <td className="sheet-name">
                          <b>{l.costCode}</b> <span className="badge DRAFT">{l.expenseType}</span>
                          {l.name && <small>{l.name}</small>}
                          {l.warnings?.length > 0 && <small className="forecast-warn"><Icon name="alert" size={16} /> Cần kiểm tra, mở Cách tính</small>}
                          <span className="sheet-actions">
                            <button type="button" className="outline" aria-expanded={open === key} onClick={() => onOpen(open === key ? null : key)}>{open === key ? 'Ẩn' : 'Cách tính'}</button>
                            {editable && <button type="button" className="danger" onClick={() => onRemove(l)} aria-label="Xóa dòng" title="Xóa dòng"><Icon name="trash" size={16} /></button>}
                          </span>
                        </td>
                        {!full && <td className="num">{unit.show(f.payDate)}</td>}
                        {!full && <td><Num label={label('Payment forecast')} unit={unit} value={f.payForecast} disabled={!editable} onChange={(v) => setSheet(l, { payForecast: v })} /></td>}
                        <td className="num">{unit.show(f.payTotal)}</td>
                        {!full && <td className="num">{unit.show(f.toDate)}</td>}
                        {!full && (
                          <td><Num label={label('Expense forecast')} unit={unit} value={f.forecast} disabled={!editable}
                            onChange={(v) => onLine(key, v === null ? { method: null, manualEstimate: null } : { method: 'MANUAL', manualEstimate: f.toDate + v })} /></td>
                        )}
                        <td className="num">{unit.show(f.total)}</td>
                        {!full && <td><Text label={label('Cơ sở ước tính')} value={l.sheet?.basis} missing={empty(l, 'basis', l.sheet?.basis)} disabled={!editable} onChange={(v) => setSheet(l, { basis: v })} /></td>}
                        {moneyCells(f, ['original', 'adjustment', 'budget'])}
                        <td className="num">{percent(f)}</td>
                        {moneyCells(f, ['prior', 'total'])}
                        <td><Num label={label(`Budget ${year}`)} unit={unit} value={f.amount} disabled={!editable} onChange={(v) => onLine(key, { override: v })} /></td>
                        {[f.y1, f.y2, f.y3].map((v, n) => (
                          <td key={n}><Num label={label(`Định hướng ${year + n + 1}`)} unit={unit} value={v} disabled={!editable} onChange={(x) => setOutlook(l, n, x)} /></td>
                        ))}
                        <td>
                          <Text label={label('Yếu tố cấu thành chi phí của FAD')} value={l.note} disabled={!editable} onChange={(v) => onLine(key, { note: v })}
                            missing={(empty(l, 'factors', l.note) || l.needsNote) && !l.note?.trim()} />
                        </td>
                        <td><Text label={label('FAD comments')} value={l.comment} disabled={!editable} onChange={(v) => onLine(key, { comment: v })} /></td>
                        <td><Num label={label('Ngân sách Khối')} unit={unit} value={l.sheet?.khoiAmount} missing={empty(l, 'khoiAmount', l.sheet?.khoiAmount)} disabled={!editable} onChange={(v) => setSheet(l, { khoiAmount: v })} /></td>
                        <td><Text label={label('Yếu tố cấu thành chi phí của Khối')} value={l.sheet?.khoiFactors} missing={empty(l, 'khoiFactors', l.sheet?.khoiFactors)} disabled={!editable} onChange={(v) => setSheet(l, { khoiFactors: v })} /></td>
                        <td><Text label={label('Khối comment')} value={l.sheet?.khoiComment} disabled={!editable} onChange={(v) => setSheet(l, { khoiComment: v })} /></td>
                      </tr>
                      {open === key && (
                        <tr className="sheet-detail">
                          <td colSpan={columns}><div>{detail(l)}</div></td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
