// Dòng chi tiết trong một mã: đã tách thì số của mã bằng tổng các dòng.
import { useState } from 'react';
import { Icon } from '../../icons';
import { figures, itemAmount } from './columns';
import { Num } from './ForecastSheet';
import { parseNumber } from './sheet';

const QTY = { size: 1, show: (n) => Number(n).toLocaleString('vi-VN') };
const blankRow = (extra) => ({ name: '', quantity: null, price: null, amount: 0, note: '', ...extra });

export default function LineItems({ line, editable, unit, onChange }) {
  const [text, setText] = useState('');
  const items = line.sheet?.items || [];
  const set = (i, patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  // Mỗi hàng dán: Khoản, SL, Đơn giá; hoặc Khoản, Thành tiền.
  const addPasted = () => {
    const rows = text.split('\n').map((r) => r.split('\t')).filter((r) => r[0].trim()).map(([name, a, b]) => (b === undefined
      ? blankRow({ name: name.trim(), amount: parseNumber(a, unit.size) ?? 0 })
      : blankRow({ name: name.trim(), quantity: parseNumber(a, 1) ?? null, price: parseNumber(b, unit.size) ?? null })));
    if (!rows.length) return;
    onChange([...items, ...rows]);
    setText('');
  };

  return (
    <>
      <p className="muted">{`Số của mã bằng tổng các dòng. Dùng số lượng × đơn giá, hoặc chỉ nhập thành tiền cho khoản trọn gói. Đơn vị: ${unit.name}.`}</p>
      {!items.length && <p>Mã này chưa tách. Số đang theo công thức hoặc nhập tay.</p>}
      {items.length > 0 && (
        <table className="line-items">
          <thead><tr><th>Khoản</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th><th>Diễn giải</th><th /></tr></thead>
          <tbody>
            {items.map((x, i) => {
              const priced = x.quantity !== null && x.quantity !== undefined && x.price !== null && x.price !== undefined;
              return (
                <tr key={i}>
                  <td><input aria-label="Tên khoản" maxLength={500} value={x.name} disabled={!editable} onChange={(e) => set(i, { name: e.target.value })} /></td>
                  <td><Num label="Số lượng" unit={QTY} value={x.quantity} disabled={!editable} onChange={(v) => set(i, { quantity: v })} /></td>
                  <td><Num label="Đơn giá" unit={unit} value={x.price} disabled={!editable} onChange={(v) => set(i, { price: v })} /></td>
                  <td><Num label="Thành tiền" unit={unit} value={itemAmount(x)} disabled={!editable || priced} onChange={(v) => set(i, { amount: v })} /></td>
                  <td><input aria-label="Diễn giải" maxLength={2000} value={x.note || ''} disabled={!editable} onChange={(e) => set(i, { note: e.target.value })} /></td>
                  <td>{editable && <button type="button" className="outline" onClick={() => onChange(items.filter((_, n) => n !== i))}>Bỏ</button>}</td>
                </tr>
              );
            })}
            <tr><td><b>Tổng</b></td><td /><td /><td><b>{unit.show(items.reduce((s, x) => s + itemAmount(x), 0))}</b></td><td /><td /></tr>
          </tbody>
        </table>
      )}
      {editable && (
        <>
          <button type="button" onClick={() => onChange([...items, blankRow(items.length ? {} : { name: line.name || line.costCode, amount: figures(line).amount })])}>
            <Icon name="plus" size={16} /> {items.length ? 'Thêm dòng' : 'Tách thành dòng chi tiết'}
          </button>
          <label>Dán nhiều dòng từ Excel (Khoản, SL, Đơn giá; hoặc Khoản, Thành tiền)<textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <button type="button" className="outline" disabled={!text.trim()} data-why="Dán dữ liệu vào ô trên trước." onClick={addPasted}>Thêm các dòng đã dán</button>
        </>
      )}
    </>
  );
}
