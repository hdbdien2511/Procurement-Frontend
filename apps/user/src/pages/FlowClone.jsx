// Nhân bản luồng đang xem sang Khối, Phòng ban khác.
import { useState } from 'react';
import { api } from '../api';
import { ask } from '../dialog';
import { Alerts, Modal } from '../ui';

export default function FlowClone({ type, scope, steps, options, templates, divisions, groups, onDone, onClose }) {
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const owned = new Set(templates.map((t) => `${t.scopeType}:${t.scopeValue}`));
  const flip = (key) => setPicked((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  const chips = (title, list) => (
    <div>
      <h4>{title}</h4>
      <div className="checks">
        {list.filter(([key]) => key !== scope).map(([key, text, name]) => (
          <button type="button" key={key} title={name} className={`check ${picked.includes(key) ? 'on' : ''}`} aria-pressed={picked.includes(key)} onClick={() => flip(key)}>
            {text}{owned.has(key) ? ' *' : ''}
          </button>
        ))}
      </div>
    </div>
  );

  const apply = async () => {
    const replaced = picked.filter((k) => owned.has(k) || k === 'DEFAULT:').length;
    if (replaced && !await ask(`Thay luồng đang có của ${replaced} phạm vi. Tiếp tục?`)) return;
    setBusy(true);
    setError('');
    setMsg('');
    // Người chỉ định đích danh thuộc phạm vi cũ nên không chép sang.
    const copy = steps.map(({ userId, userIds, ...s }) => s);
    const done = [];
    const failed = [];
    for (const key of picked) {
      const at = key.indexOf(':');
      try {
        await api(`/admin/workflows/${type}`, {
          method: 'PUT',
          body: { scopeType: key.slice(0, at), scopeValue: key.slice(at + 1), steps: copy, ...(options ? { options } : {}) },
        });
        done.push(key);
      } catch (e) {
        failed.push(`${key.slice(at + 1) || 'Mặc định'}: ${e.message}`);
      }
    }
    setBusy(false);
    setPicked(picked.filter((k) => !done.includes(k)));
    if (done.length) {
      setMsg(`Đã nhân bản sang ${done.length} phạm vi.`);
      onDone();
    }
    if (failed.length) setError(failed.join('; '));
  };

  return (
    <Modal title="Nhân bản luồng sang phạm vi khác" wide onClose={onClose}>
      <p className="muted">Dấu * là phạm vi đã có mẫu riêng, sẽ bị thay. Phòng ban có mẫu riêng không nhận mẫu của Khối. Người duyệt chỉ định đích danh không được chép.</p>
      {chips('Toàn công ty', [['DEFAULT:', 'Mặc định toàn công ty', '']])}
      {chips('Khối', groups.map((g) => [`GROUP:${g}`, g, g]))}
      {chips('Phòng ban', divisions.map((d) => [`DIVISION:${d.code}`, d.code, d.name]))}
      <Alerts error={error} msg={msg} />
      <div className="form-actions">
        <button type="button" className="outline" onClick={onClose}>Đóng</button>
        <button type="button" disabled={busy || !picked.length} data-why="Chọn ít nhất một phạm vi." onClick={() => void apply()}>{`Nhân bản (${picked.length})`}</button>
      </div>
    </Modal>
  );
}
