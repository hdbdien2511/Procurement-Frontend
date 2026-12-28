import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { DUTY, Duty, ROLE_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead } from '../ui';

const EMPTY = { id: null, username: '', fullName: '', password: '', systemRole: '', roles: [], divisions: [], active: true };
const SYSTEM_ROLES = ['SUPER_ADMIN', 'ADMIN'];
const systemRoleOf = (u) => u.roles.find((r) => SYSTEM_ROLES.includes(r)) || '';

const flip = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export default function AdminUsers() {
  const { user, can } = useAuth();
  // SUPER_ADMIN quản lý tài khoản, ADMIN gán vai trò: hai việc không chồng nhau.
  const manage = can('user.manage');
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
    const { id, username, password, fullName, systemRole, roles, divisions, active } = form;
    if (!manage) {
      void run(() => api(`/admin/users/${id}/access`, { method: 'PUT', body: { roles, divisions } }), 'Đã cập nhật phân quyền.');
      return;
    }
    const account = { fullName, active, systemRole: systemRole || null };
    void run(
      () => (id
        ? api(`/admin/users/${id}`, { method: 'PUT', body: account })
        : api('/admin/users', { method: 'POST', body: { ...account, username, password } })),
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
  const roleName = (code) => ROLE_LABEL[code] || data.roles.find((r) => r.code === code)?.name || code;
  const roleNames = (u) => u.roles.map(roleName).join(', ');
  const dutiesOf = (u) => ['L', 'CONTROL', 'APPROVE']
    .filter((k) => u.roles.some((r) => (data.duties?.[r] || []).includes(DUTY[k][0])));
  const businessRoles = data.roles.filter((r) => !r.isSystem && (r.active || form?.roles.includes(r.code)));

  const columns = [
    { key: 'username', label: 'Tên đăng nhập' },
    { key: 'fullName', label: 'Họ tên' },
    { key: 'roles', label: 'Vai trò', value: roleNames },
    { key: 'divisions', label: 'Khối', value: (u) => u.divisions.join(', ') },
    {
      key: 'duties',
      label: 'L / KS / PD',
      value: (u) => dutiesOf(u).map((k) => DUTY[k][0]).join(' '),
      render: (u) => dutiesOf(u).map((k) => <Duty key={k} kind={k} />),
    },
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
        {manage && <button onClick={() => setForm(EMPTY)}>+ Thêm người dùng</button>}
      </PageHead>
      <Alerts error={form ? '' : error} msg={msg} />
      <DataTable
        columns={columns}
        rows={data.users.filter((u) => !role || u.roles.includes(role))}
        exportName="nguoi-dung"
        filters={(
          <select aria-label="Vai trò" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Mọi vai trò</option>
            {data.roles.map((r) => <option key={r.code} value={r.code}>{roleName(r.code)}</option>)}
          </select>
        )}
        actions={(u) => {
          if (u.id === user.id) return null;
          if (!manage) {
            return systemRoleOf(u) ? null : <button className="outline" onClick={() => setForm({ ...EMPTY, ...u })}>Phân quyền</button>;
          }
          return (
            <>
              <button className="outline" onClick={() => setForm({ ...EMPTY, ...u, systemRole: systemRoleOf(u) })}>Sửa</button>
              <button className="outline" onClick={() => resetPassword(u)}>Mật khẩu</button>
              <button className="danger" onClick={() => remove(u)}>Xóa</button>
            </>
          );
        }}
      />
      {form && (
        <Modal title={form.id ? `${manage ? 'Sửa tài khoản' : 'Phân quyền'} ${form.username}` : 'Tài khoản mới'} wide onClose={close}>
          <form className="form-grid" onSubmit={save}>
            {manage ? (
              <>
                {!form.id && <label>Tên đăng nhập<input value={form.username} onChange={set('username')} /></label>}
                <label>Họ tên<input value={form.fullName} onChange={set('fullName')} /></label>
                {!form.id && <label>Mật khẩu tạm<input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /></label>}
                <label>Vai trò quản trị
                  <select value={form.systemRole} onChange={set('systemRole')}>
                    <option value="">Không (người dùng nghiệp vụ)</option>
                    {SYSTEM_ROLES.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
                  </select>
                </label>
                {form.id && (
                  <label>Trạng thái
                    <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                      <option value="1">Hoạt động</option>
                      <option value="0">Khóa</option>
                    </select>
                  </label>
                )}
                <div className="full"><small>Vai trò nghiệp vụ và phạm vi Khối do ADMIN gán.</small></div>
              </>
            ) : (
              <>
                <div className="full"><h4>Vai trò</h4>{chips('roles', businessRoles.map((r) => [r.code, roleName(r.code)]))}</div>
                <div className="full"><h4>Phạm vi Khối</h4>{chips('divisions', data.divisions.map((d) => [d.code, d.code]))}</div>
              </>
            )}
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={manage && (!form.fullName || (!form.id && (!form.username || !form.password)))}>Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
