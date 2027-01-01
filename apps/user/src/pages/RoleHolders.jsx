// Người giữ một vai trò: thêm, gỡ ngay tại màn Vai trò. Cùng dữ liệu với màn Người dùng.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { ask } from '../dialog';
import { notify } from '../notify';
import { ROLE_LABEL } from '../status';
import { Alerts, Modal } from '../ui';

const SYSTEM = ['SUPER_ADMIN', 'ADMIN'];

export default function RoleHolders({ role, meId, canAssign, onChanged, onClose }) {
  const [directory, setDirectory] = useState(null);
  const [userId, setUserId] = useState('');
  const [divisions, setDivisions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const editable = canAssign && !role.isSystem;
  const name = ROLE_LABEL[role.code] || role.name;

  const load = () => api('/admin/users').then(setDirectory).catch((e) => setError(e.message));
  useEffect(() => { if (editable) load(); }, [editable]);

  const held = new Set(role.holders.map((u) => u.id));
  const candidates = (directory?.users || [])
    .filter((u) => u.active && u.id !== meId && !held.has(u.id) && !u.roles.some((r) => SYSTEM.includes(r)));
  const person = candidates.find((u) => String(u.id) === userId);
  const needScope = !role.readAll && !role.writeAll;

  const change = async (request, ok) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const saved = await request();
      (saved?.warnings || []).forEach((text) => notify(text));
      setMsg(ok);
      setUserId('');
      setDivisions([]);
      await Promise.all([onChanged(), load()]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const add = (e) => {
    e.preventDefault();
    void change(() => api(`/admin/users/${person.id}/roles/${role.code}`, { method: 'PUT', body: { divisions } }), 'Đã thêm người vào vai trò.');
  };

  const remove = async (u) => {
    const last = role.holders.length === 1 ? ' Đây là người cuối cùng: hồ sơ chờ vai trò này sẽ không có người xử lý.' : '';
    if (!await ask(`Bỏ ${u.fullName} khỏi vai trò ${name}?${last}`)) return;
    await change(() => api(`/admin/users/${u.id}/roles/${role.code}`, { method: 'DELETE' }), 'Đã bỏ người khỏi vai trò.');
  };

  const flip = (code) => setDivisions((list) => (list.includes(code) ? list.filter((c) => c !== code) : [...list, code]));

  return (
    <Modal title={`Người giữ vai trò ${name}`} wide onClose={onClose}>
      <Alerts error={error} msg={msg} />
      {role.holders.length ? (
        <table className="holder-table">
          <thead><tr><th>Họ tên</th><th>Phòng ban</th><th>Trạng thái</th>{editable && <th>Thao tác</th>}</tr></thead>
          <tbody>
            {role.holders.map((u) => (
              <tr key={u.id}>
                <td><b className="holder-name">{u.fullName}</b><small>{u.username}</small></td>
                <td>{u.department || '-'}</td>
                <td><span className={`badge ${u.active ? 'ACTIVE' : 'DRAFT'}`}>{u.active ? 'Hoạt động' : 'Ngừng dùng'}</span></td>
                {editable && (
                  <td>
                    <button type="button" className="danger" disabled={busy || u.id === meId} data-why="Không được tự đổi quyền của chính mình." onClick={() => remove(u)}>Bỏ</button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">Chưa có ai giữ</p>}

      {role.isSystem && <p className="muted">Vai trò hệ thống do Quản trị kỹ thuật chỉ định ở màn Người dùng.</p>}

      {editable && !role.active && <p className="muted">Vai trò đang ngừng dùng nên không thêm người được.</p>}

      {editable && role.active && (
        <form className="form-section holder-add" onSubmit={add}>
          <h4>Thêm người</h4>
          <label><span>Người dùng</span>
            <select value={userId} onChange={(e) => { setUserId(e.target.value); setDivisions([]); }}>
              <option value="">Chọn...</option>
              {candidates.map((u) => <option key={u.id} value={u.id}>{`${u.fullName} (${u.username})${u.department ? ` · ${u.department}` : ''}`}</option>)}
            </select>
          </label>
          {person && needScope && (
            <>
              <small>Vai trò này chỉ làm việc trong Phòng ban được gán. Bấm để gán thêm; phạm vi dùng chung cho mọi vai trò của người này.</small>
              <div className="checks">
                {directory.divisions.map((d) => {
                  const has = person.divisions.includes(d.code);
                  const on = has || divisions.includes(d.code);
                  return (
                    <button type="button" key={d.code} title={d.name} className={`check ${on ? 'on' : ''}`} aria-pressed={on} disabled={has} data-why="Đã có. Muốn bỏ thì mở màn Người dùng." onClick={() => flip(d.code)}>{d.code}</button>
                  );
                })}
              </div>
              {!person.divisions.length && !divisions.length && <div className="alert warn">Chưa gán Phòng ban nào: người này sẽ không thấy hồ sơ.</div>}
            </>
          )}
          <div>
            <button type="submit" disabled={busy || !person} data-why="Chọn người dùng trước.">Thêm vào vai trò</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
