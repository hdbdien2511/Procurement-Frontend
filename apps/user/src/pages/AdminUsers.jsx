import { useCallback, useEffect, useState } from 'react';
import { groupRoles, ROLE_ABOUT } from '../about';
import { api } from '../api';
import { useAuth } from '../auth';
import { DUTY, Duty, ROLE_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton } from '../ui';
import RoleCards from './RoleCards';
import { notify } from '../notify';

const EMPTY = { id: null, username: '', fullName: '', password: '', systemRole: '', roles: [], divisions: [], active: true, department: '', employeeCode: '', email: '' };
const SYSTEM_ROLES = ['SUPER_ADMIN', 'ADMIN'];
const ACCESS_CHOICES = [
  ['', 'Người dùng nghiệp vụ', 'Lập, duyệt, theo dõi theo vai trò do Quản trị mua sắm gán.'],
  ['ADMIN', 'Quản trị nghiệp vụ mua sắm', 'Gán vai trò, Phòng ban, luồng duyệt, danh mục. Xem số liệu, không lập hay duyệt.'],
  ['SUPER_ADMIN', 'Quản trị hệ thống (CNTT)', 'Tài khoản, mật khẩu, triển khai, giám sát. Không xem số liệu nghiệp vụ.'],
];
const systemRoleOf = (u) => u.roles.find((r) => SYSTEM_ROLES.includes(r)) || '';

const flip = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export default function AdminUsers() {
  const { user, can } = useAuth();
  // SUPER_ADMIN quản lý tài khoản, ADMIN gán vai trò: hai việc không chồng nhau.
  const manage = can('user.manage');
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [role, setRole] = useState('');
  const [state, setState] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [detail, setDetail] = useState(null);
  const closeDetail = useCallback(() => setDetail(null), []);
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
    const { id, username, password, fullName, systemRole, roles, divisions, active, department, employeeCode, email } = form;
    if (!manage) {
      void run(() => api(`/admin/users/${id}/access`, { method: 'PUT', body: { roles, divisions } }), 'Đã cập nhật phân quyền.');
      return;
    }
    const account = { fullName, active, systemRole: systemRole || null, department: department || null, employeeCode: employeeCode || null, email: email?.trim() || null };
    void run(
      () => (id
        ? api(`/admin/users/${id}`, { method: 'PUT', body: account })
        : api('/admin/users', { method: 'POST', body: { ...account, username, password } })),
      id ? 'Đã cập nhật tài khoản.' : 'Đã tạo tài khoản.',
    );
  };

  const resetPassword = (u) => {
    const password = window.prompt(`Mật khẩu tạm mới cho ${u.username} (tối thiểu 8 ký tự, có chữ và số)`);
    if (password === '') notify('Chưa nhập mật khẩu tạm.');
    if (!password) return;
    void run(() => api(`/admin/users/${u.id}/password`, { method: 'POST', body: { password } }), 'Đã đặt lại mật khẩu và mở khóa.');
  };

  // Vô hiệu hóa giữ nguyên dữ liệu và nhật ký, phiên đang mở bị chặn ngay.
  const toggleActive = (u) => {
    if (u.active && !window.confirm(`Vô hiệu hóa tài khoản ${u.username}? Người này sẽ không đăng nhập được.`)) return;
    const body = {
      fullName: u.fullName, active: !u.active, systemRole: systemRoleOf(u) || null,
      department: u.department || null, employeeCode: u.employeeCode || null, email: u.email || null,
    };
    void run(() => api(`/admin/users/${u.id}`, { method: 'PUT', body }), u.active ? 'Đã vô hiệu hóa tài khoản.' : 'Đã kích hoạt lại tài khoản.');
  };

  const remove = (u) => {
    if (window.confirm(`Xóa tài khoản ${u.username}?`)) void run(() => api(`/admin/users/${u.id}`, { method: 'DELETE' }), 'Đã xóa tài khoản.');
  };

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;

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
  // Vai trò chính: quản trị, rồi phê duyệt, kiểm soát, còn lại.
  const weight = (code) => {
    if (SYSTEM_ROLES.includes(code)) return 0;
    const duties = data.duties?.[code] || [];
    return duties.includes(DUTY.APPROVE[0]) ? 1 : duties.includes(DUTY.CONTROL[0]) ? 2 : 3;
  };
  const mainRoles = (u) => [...u.roles].sort((a, b) => weight(a) - weight(b));
  const roleChip = (code) => <span key={code} className={`role-chip ${SYSTEM_ROLES.includes(code) ? 'system' : ''}`}>{roleName(code)}</span>;
  const canAssign = (u) => u.id !== user.id && !manage && !systemRoleOf(u);
  const openAssign = (u) => { setError(''); setMsg(''); setDetail(null); setForm({ ...EMPTY, ...u }); };
  const businessRoles = data.roles.filter((r) => !r.isSystem && (r.active || form?.roles.includes(r.code)));

  const columns = [
    { key: 'username', label: 'Tên đăng nhập' },
    { key: 'fullName', label: 'Họ tên' },
    { key: 'email', label: 'Email', value: (u) => u.email || '' },
    { key: 'department', label: 'Phòng ban', value: (u) => u.department || '' },
    { key: 'groupName', label: 'Khối', value: (u) => u.groupName || '' },
    {
      key: 'roles',
      label: 'Vai trò chính',
      value: roleNames,
      render: (u) => (u.roles.length ? (
        <div className="role-chips">
          {mainRoles(u).slice(0, 2).map(roleChip)}
          {u.roles.length > 2 && <span className="muted">+{u.roles.length - 2}</span>}
        </div>
      ) : '-'),
    },
    {
      key: 'roleCount',
      label: 'Chi tiết quyền',
      value: (u) => u.roles.length,
      render: (u) => (u.roles.length
        ? <button type="button" className="link-btn role-more" onClick={() => setDetail(u)}>Xem {u.roles.length} vai trò →</button>
        : '-'),
    },
    { key: 'divisions', label: 'Phạm vi dữ liệu', value: (u) => u.divisions.join(', ') },
    {
      key: 'duties',
      label: 'L / KS / PD',
      value: (u) => dutiesOf(u).map((k) => DUTY[k][0]).join(' '),
      render: (u) => dutiesOf(u).map((k) => <Duty key={k} kind={k} />),
    },
    {
      key: 'active',
      label: 'Trạng thái',
      value: (u) => (u.active ? 'Hoạt động' : 'Vô hiệu'),
      render: (u) => (
        <>
          <span className={`badge ${u.active ? 'ACTIVE' : 'REJECTED'}`}>{u.active ? 'Hoạt động' : 'Vô hiệu'}</span>
          {u.locked && <span className="badge PENDING">Tạm khóa</span>}
        </>
      ),
    },
  ];

  return (
    <>
      <PageHead title="Người dùng và phân quyền" note={`${data.users.length} tài khoản`}>
        {manage && <button onClick={() => { setError(''); setMsg(''); setForm(EMPTY); }}>+ Thêm người dùng</button>}
      </PageHead>
      <Alerts error={form ? '' : error} msg={msg} />
      {manage && !data.users.some((u) => u.active && u.roles.includes('ADMIN')) && (
        <div className="alert warn">
          Chưa có tài khoản Quản trị nghiệp vụ mua sắm, nên chưa ai gán được vai trò và cấu hình quyền.
          Bấm "Thêm người dùng", chọn "Vai trò quản trị" là "{roleName('ADMIN')}", rồi đăng nhập bằng tài khoản đó.
        </div>
      )}
      <DataTable
        columns={columns}
        rows={data.users.filter((u) => (!role || u.roles.includes(role)) && (!state || u.active === (state === '1')))}
        exportName="nguoi-dung"
        filters={(
          <>
          <select aria-label="Trạng thái" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            <option value="1">Hoạt động</option>
            <option value="0">Vô hiệu</option>
          </select>
          <select aria-label="Vai trò" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Mọi vai trò</option>
            {data.roles.map((r) => <option key={r.code} value={r.code}>{roleName(r.code)}</option>)}
          </select>
          </>
        )}
        actions={(u) => {
          if (u.id === user.id) return null;
          if (!manage) {
            return systemRoleOf(u) ? null : <button className="outline" onClick={() => openAssign(u)}>Phân quyền</button>;
          }
          return (
            <>
              <button className="outline" onClick={() => { setError(''); setMsg(''); setForm({ ...EMPTY, ...u, systemRole: systemRoleOf(u) }); }}>Sửa</button>
              <button className="outline" onClick={() => resetPassword(u)}>Mật khẩu</button>
              <button className={u.active ? 'danger' : 'outline'} onClick={() => toggleActive(u)}>{u.active ? 'Vô hiệu hóa' : 'Kích hoạt'}</button>
              <button className="danger" onClick={() => remove(u)}>Xóa</button>
            </>
          );
        }}
      />
      {detail && (
        <Modal title={`Phân quyền chi tiết: ${detail.fullName}`} drawer onClose={closeDetail}>
          {groupRoles(detail.roles.map((code) => ({ code }))).map(([name, list]) => (
            <section className="role-detail" key={name}>
              <h4>{name}</h4>
              {list.map(({ code }) => (
                <div key={code}>
                  <b>{roleName(code)}</b>
                  {(data.duties?.[code] || []).map((d) => <span key={d} className={`duty ${d}`}>{d}</span>)}
                  {ROLE_ABOUT[code] && <small>{ROLE_ABOUT[code]}</small>}
                </div>
              ))}
            </section>
          ))}
          <section className="role-detail">
            <h4>Phạm vi dữ liệu</h4>
            <p>{detail.divisions.join(', ') || '-'}</p>
          </section>
          {canAssign(detail) && <div className="form-actions"><button type="button" onClick={() => openAssign(detail)}>Phân quyền</button></div>}
        </Modal>
      )}
      {form && (
        <Modal title={form.id ? `${manage ? 'Sửa tài khoản' : 'Phân quyền'} ${form.username}` : 'Tài khoản mới'} wide onClose={close}>
          <form className="form-grid" onSubmit={save}>
            {manage ? (
              <>
                <fieldset className="full form-section">
                  <legend>Thông tin cá nhân</legend>
                  <div className="form-grid">
                    {!form.id && <label><span>Tên đăng nhập<Req /></span><input required value={form.username} onChange={set('username')} placeholder="3-50 ký tự, không dấu" /></label>}
                    <label><span>Họ tên<Req /></span><input required value={form.fullName} onChange={set('fullName')} /></label>
                    {!form.id && <label><span>Mật khẩu tạm<Req /></span><input required type="password" value={form.password} onChange={set('password')} autoComplete="new-password" placeholder="từ 8 ký tự, có chữ và số" /></label>}
                    <label>Email<input type="email" value={form.email || ''} maxLength={254} onChange={set('email')} placeholder="dùng cho cổng rà soát hồ sơ" /></label>
                    <label>Mã nhân viên<input value={form.employeeCode || ''} maxLength={30} onChange={set('employeeCode')} placeholder="dùng khi nối hệ thống nhân sự" /></label>
                  </div>
                </fieldset>
                <fieldset className="full form-section">
                  <legend>Đơn vị và trạng thái</legend>
                  <div className="form-grid">
                    <label>Phòng ban
                      <select value={form.department || ''} onChange={set('department')}>
                        <option value="">-- chưa chọn --</option>
                        {data.divisions.map((d) => <option key={d.code} value={d.code}>{d.code}{d.groupName ? ` (${d.groupName})` : ''}</option>)}
                      </select>
                    </label>
                    {form.id && (
                      <label>Trạng thái
                        <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                          <option value="1">Hoạt động</option>
                          <option value="0">Vô hiệu</option>
                        </select>
                      </label>
                    )}
                  </div>
                </fieldset>
                <fieldset className="full form-section">
                  <legend>Loại tài khoản</legend>
                  <div className="choices">
                    {ACCESS_CHOICES.map(([value, label, hint]) => (
                      <label key={value} className={`choice ${form.systemRole === value ? 'on' : ''}`}>
                        <input type="radio" name="systemRole" value={value} checked={form.systemRole === value} onChange={set('systemRole')} />
                        <span><b>{label}</b><small>{hint}</small></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                {!form.systemRole && (
                  <fieldset className="full form-section">
                    <legend>Vai trò nghiệp vụ</legend>
                    <small>Đăng nhập bằng tài khoản Quản trị nghiệp vụ mua sắm, mở trang Người dùng, bấm Phân quyền để gán. Tài khoản CNTT không tự gán được.</small>
                    <RoleCards roles={data.roles.filter((r) => !r.isSystem && r.active)} selected={form.roles} catalog={data.permissions || []} roleName={roleName} />
                  </fieldset>
                )}
              </>
            ) : (
              <>
                <fieldset className="full form-section">
                  <legend>Vai trò</legend>
                  <small>Được chọn nhiều vai trò, quyền cộng dồn. Bấm "Xem quyền" để biết từng vai trò làm được gì.</small>
                  <RoleCards roles={businessRoles} selected={form.roles} catalog={data.permissions || []} roleName={roleName} onToggle={(code) => setForm({ ...form, roles: flip(form.roles, code) })} />
                </fieldset>
                <fieldset className="full form-section"><legend>Phạm vi Phòng ban</legend>{chips('divisions', data.divisions.map((d) => [d.code, d.code]))}</fieldset>
              </>
            )}
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={manage && (!form.fullName || (!form.id && (!form.username || !form.password)))} data-why="Nhập họ tên, tên đăng nhập và mật khẩu.">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
