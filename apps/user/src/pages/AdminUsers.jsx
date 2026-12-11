import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ROLE_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead } from '../ui';

const EMPTY = { id: null, username: '', fullName: '', password: '', roles: [], divisions: [], active: true };

const flip = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export default function AdminUsers() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const close = useCallback(() => { setForm(null); setError(''); }, []);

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

  const save = (e) => {
    e.preventDefault();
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

  const remove = (u) => {
    if (window.confirm(`Xóa tài khoản ${u.username}?`)) void run(() => api(`/admin/users/${u.id}`, { method: 'DELETE' }), 'Đã xóa tài khoản.');
  };

  if (!data) return error ? <Alerts error={error} /> : <p>Đang tải...</p>;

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
  const roleNames = (u) => u.roles.map((r) => ROLE_LABEL[r] || r).join(', ');

  const columns = [
    { key: 'username', label: 'Tên đăng nhập' },
    { key: 'fullName', label: 'Họ tên' },
    { key: 'roles', label: 'Vai trò', value: roleNames },
    { key: 'divisions', label: 'Khối', value: (u) => u.divisions.join(', ') },
    {
      key: 'active',
      label: 'Trạng thái',
      value: (u) => (u.active ? 'Hoạt động' : 'Đã khóa'),
      render: (u) => (
        <>
          <span className={`badge ${u.active ? 'ACTIVE' : 'REJECTED'}`}>{u.active ? 'Hoạt động' : 'Đã khóa'}</span>
          {u.locked && <span className="badge PENDING">Tạm khóa</span>}
        </>
      ),
    },
  ];

  return (
    <>
      <PageHead title="Người dùng và phân quyền" note={`${data.users.length} tài khoản`}>
        <button onClick={() => setForm(EMPTY)}>+ Thêm người dùng</button>
      </PageHead>
      <Alerts error={form ? '' : error} msg={msg} />
      <DataTable
        columns={columns}
        rows={data.users.filter((u) => !role || u.roles.includes(role))}
        exportName="nguoi-dung"
        filters={(
          <select aria-label="Vai trò" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Mọi vai trò</option>
            {data.roles.map((r) => <option key={r.code} value={r.code}>{ROLE_LABEL[r.code] || r.name}</option>)}
          </select>
        )}
        actions={(u) => u.id !== user.id && (
          <>
            <button className="outline" onClick={() => setForm({ ...EMPTY, ...u })}>Sửa</button>
            <button className="outline" onClick={() => resetPassword(u)}>Mật khẩu</button>
            <button className="danger" onClick={() => remove(u)}>Xóa</button>
          </>
        )}
      />
      {form && (
        <Modal title={form.id ? `Sửa tài khoản ${form.username}` : 'Tài khoản mới'} wide onClose={close}>
          <form className="form-grid" onSubmit={save}>
            {!form.id && <label>Tên đăng nhập<input value={form.username} onChange={set('username')} /></label>}
            <label>Họ tên<input value={form.fullName} onChange={set('fullName')} /></label>
            {!form.id && <label>Mật khẩu tạm<input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /></label>}
            {form.id && (
              <label>Trạng thái
                <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                  <option value="1">Hoạt động</option>
                  <option value="0">Khóa</option>
                </select>
              </label>
            )}
            <div className="full"><h4>Vai trò</h4>{chips('roles', data.roles.map((r) => [r.code, ROLE_LABEL[r.code] || r.name]))}</div>
            <div className="full"><h4>Phạm vi Khối</h4>{chips('divisions', data.divisions.map((d) => [d.code, d.code]))}</div>
            <div className="full"><Alerts error={error} /><small>Quản trị hệ thống không được kiêm vai trò phê duyệt nghiệp vụ.</small></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={!form.fullName || !form.roles.length || (!form.id && (!form.username || !form.password))}>Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
