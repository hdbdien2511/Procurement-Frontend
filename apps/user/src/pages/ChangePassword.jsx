import { useState } from 'react';
import { useAuth } from '../auth';
import { Alerts, Req } from '../ui';

const EMPTY = { currentPassword: '', newPassword: '', confirm: '' };

export default function ChangePassword() {
  const { changePassword } = useAuth();
  const [v, setV] = useState(EMPTY);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    if (v.newPassword !== v.confirm) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }
    setBusy(true);
    try {
      await changePassword(v.currentPassword, v.newPassword);
      setV(EMPTY);
      setMsg('Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị đăng xuất.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, autoComplete) => (
    <label>
      <span>{label}<Req /></span>
      <input required type="password" value={v[key]} onChange={set(key)} autoComplete={autoComplete} />
    </label>
  );

  return (
    <form className="card narrow" onSubmit={submit}>
      <h3>Đổi mật khẩu</h3>
      {field('currentPassword', 'Mật khẩu hiện tại', 'current-password')}
      {field('newPassword', 'Mật khẩu mới (tối thiểu 8 ký tự, có chữ và số)', 'new-password')}
      {field('confirm', 'Nhập lại mật khẩu mới', 'new-password')}
      <Alerts error={error} msg={msg} />
      <div className="form-actions">
        <button type="submit" disabled={busy || !v.currentPassword || !v.newPassword || !v.confirm} data-why="Nhập mật khẩu hiện tại, mật khẩu mới và xác nhận.">Đổi mật khẩu</button>
      </div>
    </form>
  );
}
