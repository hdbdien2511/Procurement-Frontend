import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ROLE_LABEL } from '../status';

const EMPTY = { id: null, username: '', fullName: '', password: '', roles: [], divisions: [], active: true };

const flip = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export default function AdminUsers() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    api('/admin/users').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (action, ok) => {
    setError('');
    setMsg('');
    try {
      await action();
      setMsg(ok);
      setForm(null);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const save = () => {
    const { id, username, password, fullName, roles, divisions, active } = form;
    const profile = { fullName, roles, divisions, active };
    void run(
      () => (id
        ? api(`/admin/users/${id}`, { method: 'PUT', body: profile })
        : api('/admin/users', { method: 'POST', body: { ...profile, username, password } })),
      id ? 'Đã cập nhật tài khoản.' : 'Đã tạo tài khoản.',
    );
  };

  const resetPassword = (u) => {
    const password = window.prompt(`Mật khẩu tạm mới cho ${u.username} (tối thiểu 8 ký tự, có chữ và số)`);
    if (!password) return;
    void run(() => api(`/admin/users/${u.id}/password`, { method: 'POST', body: { password } }), 'Đã đặt lại mật khẩu và mở khóa.');
  };

  if (!data) return error ? <div className="error">{error}</div> : <p>Đang tải...</p>;

  const keyword = search.trim().toLowerCase();
  const users = data.users.filter((u) => !keyword || `${u.username} ${u.fullName}`.toLowerCase().includes(keyword));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const chips = (field, list) => (
    <div className="checks">
      {list.map(([code, label]) => (
        <button type="button" key={code} className={`check ${form[field].includes(code) ? 'on' : ''}`} aria-pressed={form[field].includes(code)} onClick={() => setForm({ ...form, [field]: flip(form[field], code) })}>
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div className="page-head">
        <h2>Người dùng và phân quyền</h2>
        <button onClick={() => setForm(EMPTY)}>+ Thêm người dùng</button>
      </div>
      {error && <div className="error">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      {form && (
        <div className="card">
          <h3>{form.id ? `Sửa tài khoản ${form.username}` : 'Tài khoản mới'}</h3>
          <div className="row">
            {!form.id && <label>Tên đăng nhập<input value={form.username} onChange={set('username')} /></label>}
            <label style={{ flex: 1 }}>Họ tên<input value={form.fullName} onChange={set('fullName')} /></label>
            {!form.id && <label>Mật khẩu tạm<input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /></label>}
          </div>
          <h4>Vai trò</h4>
          {chips('roles', data.roles.map((r) => [r.code, ROLE_LABEL[r.code] || r.name]))}
          <h4>Phạm vi Khối</h4>
          {chips('divisions', data.divisions.map((d) => [d.code, d.code]))}
          {form.id && (
            <div className="checks" style={{ marginTop: 12 }}>
              <button type="button" className={`check ${form.active ? 'on' : ''}`} aria-pressed={form.active} onClick={() => setForm({ ...form, active: !form.active })}>
                {form.active ? 'Đang hoạt động' : 'Đã khóa'}
              </button>
            </div>
          )}
          <div className="row" style={{ marginTop: 12 }}>
            <button disabled={!form.fullName || !form.roles.length || (!form.id && (!form.username || !form.password))} onClick={save}>Lưu</button>
            <button className="secondary" onClick={() => setForm(null)}>Hủy</button>
          </div>
          <p className="muted">Quản trị hệ thống không được kiêm vai trò phê duyệt nghiệp vụ.</p>
        </div>
      )}

      <div className="card">
        <div className="row"><input style={{ flex: 1 }} aria-label="Tìm người dùng" placeholder="Tìm theo tên hoặc tên đăng nhập" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <table>
          <thead><tr><th>Tên đăng nhập</th><th>Họ tên</th><th>Vai trò</th><th>Khối</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.username}</td>
                <td>{u.fullName}</td>
                <td>{u.roles.map((r) => <span className="badge" key={r}>{ROLE_LABEL[r] || r}</span>)}</td>
                <td>{u.divisions.join(', ') || '-'}</td>
                <td>
                  <span className={`badge ${u.active ? 'ACTIVE' : 'REJECTED'}`}>{u.active ? 'Hoạt động' : 'Đã khóa'}</span>
                  {u.locked && <span className="badge PENDING">Tạm khóa</span>}
                </td>
                <td className="actions">
                  {u.id !== user.id && <button className="outline" onClick={() => setForm({ ...EMPTY, ...u })}>Sửa</button>}
                  {u.id !== user.id && <button className="outline" onClick={() => resetPassword(u)}>Đặt lại mật khẩu</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
