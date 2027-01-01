import { useState } from 'react';
import { api } from '../api';
import { Alerts, Modal, Req } from '../ui';
import CostCodePicker from './CostCodePicker';

// Đơn vị quản lý ghép thành một giá trị cho ô chọn: "g:Tên Khối" hoặc "d:MÃ".
export const ownerKey = (x) => (x.ownerGroup ? `g:${x.ownerGroup}` : x.ownerDivision ? `d:${x.ownerDivision}` : '');
export const ownerOf = (key) => ({ ownerGroup: key.startsWith('g:') ? key.slice(2) : null, ownerDivision: key.startsWith('d:') ? key.slice(2) : null });
export const ownerName = (x) => (x.ownerGroup ? `Khối ${x.ownerGroup}` : x.ownerDivision ? `Phòng ban ${x.ownerDivision}` : 'Dùng chung');

export function OwnerOptions({ data }) {
  return (
    <>
      <optgroup label="Khối">
        {(data?.groups || []).map((name) => <option key={name} value={`g:${name}`}>{name}</option>)}
      </optgroup>
      <optgroup label="Phòng ban">
        {(data?.divisions || []).filter((d) => d.active).map((d) => <option key={d.code} value={`d:${d.code}`}>{`${d.code} - ${d.name}`}</option>)}
      </optgroup>
    </>
  );
}

// Giao nhiều mã một lần: chọn đơn vị rồi đánh dấu các mã đơn vị đó quản lý.
export default function CostCodeOwners({ data, onClose, onSaved }) {
  const [unit, setUnit] = useState('');
  const [codes, setCodes] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const all = data?.costCodes || [];
  const owners = new Map(all.filter((c) => ownerKey(c) && ownerKey(c) !== unit).map((c) => [c.code, ownerName(c)]));
  const moving = codes.filter((code) => owners.has(code));

  const pick = (key) => {
    setUnit(key);
    setCodes(all.filter((c) => key && ownerKey(c) === key).map((c) => c.code));
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/catalog/owners', { method: 'PUT', body: { ...ownerOf(unit), codes } });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Giao mã cho đơn vị" wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label className="full"><span>Đơn vị quản lý<Req /></span>
          <select value={unit} onChange={(e) => pick(e.target.value)}>
            <option value="">Chọn Khối hoặc Phòng ban</option>
            <OwnerOptions data={data} />
          </select>
        </label>
        {unit && (
          <div className="full">
            <small>Mã được đánh dấu thuộc đơn vị này. Bỏ đánh dấu thì mã trở thành dùng chung.</small>
            <CostCodePicker codes={all.filter((c) => c.active || codes.includes(c.code))} value={codes} owners={owners} onChange={setCodes} />
          </div>
        )}
        {moving.length > 0 && <div className="full alert warn">{`Có ${moving.length} mã đang thuộc đơn vị khác, lưu thì chuyển sang đơn vị này.`}</div>}
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={!unit || busy} data-why="Chọn đơn vị quản lý trước.">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}
