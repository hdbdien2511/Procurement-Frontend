// Máy chủ đòi lý do khi sửa số người khác nhập: nhập lý do cho từng dòng rồi lưu lại.
import { useState } from 'react';
import { money } from '../../api';
import { Modal } from '../../ui';
import './history.css';

const keyOf = (x) => `${x.costCode}|${x.expenseType}|${x.item}`;
const shown = (v) => (typeof v === 'number' ? money(v) : '-');

export default function ReasonModal({ details, onDone }) {
  const [common, setCommon] = useState('');
  const [each, setEach] = useState({});
  const reasonOf = (x) => (each[keyOf(x)] || '').trim() || common.trim();
  const missing = details.some((x) => !reasonOf(x));

  return (
    <Modal title="Lý do sửa số" wide onClose={() => onDone(null)}>
      <p>Các số dưới đây do người khác nhập. Cần ghi lý do thì mới lưu được.</p>
      <label className="hd-field">Lý do chung cho các dòng để trống
        <input value={common} maxLength={1000} onChange={(e) => setCommon(e.target.value)} />
      </label>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Mã chi phí</th><th className="num">Số cũ</th><th className="num">Số mới</th><th>Lý do</th></tr></thead>
          <tbody>
            {details.map((x) => (
              <tr key={keyOf(x)}>
                <td>{x.costCode}<small className="muted">{` ${[x.expenseType, x.item].filter(Boolean).join(' · ')}`}</small></td>
                <td className="num">{shown(x.oldValue)}</td>
                <td className="num">{shown(x.newValue)}</td>
                <td><input aria-label={`Lý do cho ${x.costCode}`} value={each[keyOf(x)] || ''} maxLength={1000} onChange={(e) => setEach({ ...each, [keyOf(x)]: e.target.value })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="form-actions">
        <button type="button" className="outline" onClick={() => onDone(null)}>Hủy</button>
        <button
          type="button"
          disabled={missing}
          data-why={missing ? 'Còn dòng chưa ghi lý do.' : undefined}
          onClick={() => onDone(details.map((x) => ({ costCode: x.costCode, expenseType: x.expenseType, item: x.item, reason: reasonOf(x) })))}
        >Lưu kèm lý do</button>
      </div>
    </Modal>
  );
}
