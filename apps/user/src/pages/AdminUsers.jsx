import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useColumns } from '../columns';
import { tr } from '../i18n';
import { notify } from '../notify';
import { Alerts, downloadCsv, Modal, Req, Skeleton } from '../ui';
import RoleCards from './RoleCards';
import { COLUMNS, exportRows, makeModel, systemRoleOf } from './users/model';
import UserFilterBar, { PILLS } from './users/UserFilterBar';
import UserPermissionsDrawer from './users/UserPermissionsDrawer';
import UsersDataTable from './users/UsersDataTable';
import UsersHeader from './users/UsersHeader';
import { ask, askText } from '../dialog';
import { Kpis } from '../workspace';

const EMPTY = { id: null, username: '', fullName: '', password: '', systemRole: '', roles: [], divisions: [], active: true, department: '', employeeCode: '', email: '' };
const ACCESS_CHOICES = [
  ['', 'Người dùng nghiệp vụ', 'Lập, duyệt, theo dõi theo vai trò do Quản trị mua sắm gán.'],
  ['ADMIN', 'Hệ thống - Quản trị nghiệp vụ (Mua sắm)', 'Gán vai trò, Phòng ban, luồng duyệt, danh mục. Xem số liệu, không lập hay duyệt.'],
  ['SUPER_ADMIN', 'Hệ thống - Quản trị kỹ thuật (CNTT)', 'Tài khoản, mật khẩu, triển khai, giám sát. Không xem số liệu nghiệp vụ.'],
];
const NO_FILTER = { pill: 'all', search: '', unit: '', role: '', state: '' };
const PAGE_SIZES = [15, 30, 50, 100];

export default function AdminUsers() {
  const { user, can } = useAuth();
  // SUPER_ADMIN quản lý tài khoản, ADMIN gán vai trò: hai việc không chồng nhau.
  const manage = can('user.manage');
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState(NO_FILTER);
  const [selected, setSelected] = useState([]);
  const columns = useColumns('columns:/quan-tri/users', COLUMNS);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(() => Number(localStorage.getItem('pageSize')) || PAGE_SIZES[0]);
  const closeDrawer = useCallback(() => setDrawer(null), []);
  const close = useCallback(() => { setForm(null); setError(''); }, []);

  const load = useCallback(() => {
    api('/admin/users').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const done = (message) => {
    notify(message, 'ok');
    load();
  };
  const run = async (action, ok) => {
    setError('');
    try {
      await action();
      setForm(null);
      done(ok);
    } catch (e) {
      setError(e.message);
    }
  };

  const save = (e) => {
    e.preventDefault();
    const { id, username, password, fullName, systemRole, active, department, employeeCode, email } = form;
    const account = { fullName, active, systemRole: systemRole || null, department: department || null, employeeCode: employeeCode || null, email: email?.trim() || null };
    void run(
      () => (id
        ? api(`/admin/users/${id}`, { method: 'PUT', body: account })
        : api('/admin/users', { method: 'POST', body: { ...account, username, password } })),
      id ? 'Đã cập nhật tài khoản.' : 'Đã tạo tài khoản.',
    );
  };

  const saveAccess = async (id, body) => {
    const saved = await api(`/admin/users/${id}/access`, { method: 'PUT', body });
    setDrawer(null);
    done('Đã cập nhật phân quyền.');
    (saved?.warnings || []).forEach((text) => notify(text));
  };

  const openForm = (u) => { setError(''); setForm(u ? { ...EMPTY, ...u, systemRole: systemRoleOf(u) } : EMPTY); };

  const resetPassword = async (u) => {
    const password = await askText(`Mật khẩu tạm mới cho ${u.username} (tối thiểu 8 ký tự, có chữ và số)`);
    if (password === '') notify('Chưa nhập mật khẩu tạm.');
    if (!password) return;
    void run(() => api(`/admin/users/${u.id}/password`, { method: 'POST', body: { password } }), 'Đã đặt lại mật khẩu và mở khóa.');
  };

  // Vô hiệu hóa giữ nguyên dữ liệu và nhật ký, phiên đang mở bị chặn ngay.
  const toggleActive = async (u) => {
    if (u.active && !await ask(`Vô hiệu hóa tài khoản ${u.username}? Người này sẽ không đăng nhập được.`)) return;
    const body = {
      fullName: u.fullName, active: !u.active, systemRole: systemRoleOf(u) || null,
      department: u.department || null, employeeCode: u.employeeCode || null, email: u.email || null,
    };
    void run(() => api(`/admin/users/${u.id}`, { method: 'PUT', body }), u.active ? 'Đã vô hiệu hóa tài khoản.' : 'Đã kích hoạt lại tài khoản.');
  };

  const remove = async (u) => {
    if (await ask(`Xóa tài khoản ${u.username}?`)) void run(() => api(`/admin/users/${u.id}`, { method: 'DELETE' }), 'Đã xóa tài khoản.');
  };

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;

  const model = makeModel(data);
  const canAssign = (u) => u.id !== user.id && !manage && !systemRoleOf(u);
  const canHistory = can('audit.view');
  const noteFor = (u) => {
    if (canAssign(u)) return '';
    if (u.id === user.id) return 'Không được tự đổi quyền của chính mình.';
    if (systemRoleOf(u)) return 'Tài khoản quản trị không nhận vai trò nghiệp vụ.';
    return 'Chỉ Quản trị nghiệp vụ mua sắm gán được vai trò và phạm vi.';
  };

  const menuFor = (u) => {
    const own = u.id === user.id;
    return [
      manage && !own && { label: 'Sửa tài khoản', run: () => openForm(u) },
      manage && !own && { label: 'Đặt lại mật khẩu', run: () => resetPassword(u) },
      manage && !own && { label: u.active ? 'Khóa tài khoản' : 'Kích hoạt lại', run: () => toggleActive(u) },
      canHistory && { label: 'Xem lịch sử phân quyền', run: () => setDrawer({ user: u, tab: 'history' }) },
      manage && !own && { label: 'Xóa tài khoản', danger: true, run: () => remove(u) },
    ].filter(Boolean);
  };

  const keyword = filter.search.trim().toLowerCase();
  const pill = PILLS.find(([key]) => key === filter.pill)[2];
  const inUnit = (u) => !filter.unit
    || (filter.unit.startsWith('g:') ? u.groupName === filter.unit.slice(2) : u.department === filter.unit.slice(2));
  const matches = (u) => !keyword
    || [u.username, u.fullName, u.email, ...u.roles.flatMap((r) => [model.roleName(r), tr(model.roleName(r))])]
      .some((v) => String(v || '').toLowerCase().includes(keyword));
  const list = data.users.filter((u) => pill(u) && inUnit(u) && matches(u)
    && (!filter.role || u.roles.includes(filter.role))
    && (!filter.state || u.active === (filter.state === '1')));
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(page, pages - 1);
  const shown = list.slice(current * size, (current + 1) * size);
  const picked = data.users.filter((u) => selected.includes(u.id));
  const counts = Object.fromEntries(PILLS.map(([key, , test]) => [key, data.users.filter(test).length]));

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <Kpis items={PILLS.slice(0, 5).map(([key, label]) => ({ label, value: counts[key], on: filter.pill === key, onClick: () => { setFilter({ ...filter, pill: key }); setPage(0); } }))} />
      <UsersHeader
        total={data.users.length}
        onExport={() => downloadCsv('nguoi-dung', ...exportRows(picked.length ? picked : list, model))}
        onAdd={manage ? () => openForm(null) : null}
      />
      <Alerts error={form ? '' : error} />
      {manage && !data.users.some((u) => u.active && u.roles.includes('ADMIN')) && (
        <div className="alert warn">
          Chưa có tài khoản Quản trị nghiệp vụ mua sắm, nên chưa ai gán được vai trò và cấu hình quyền.
          Bấm "Thêm người dùng", chọn "Vai trò quản trị" là "{model.roleName('ADMIN')}", rồi đăng nhập bằng tài khoản đó.
        </div>
      )}
      <div className="card table-card">
        <UserFilterBar
          counts={counts}
          filter={filter}
          onFilter={(next) => { setFilter(next); setPage(0); }}
          model={model}
          roles={data.roles}
          divisions={data.divisions}
          selected={picked.length}
          total={data.users.length}
          columns={columns}
        />
        <UsersDataTable
          rows={shown}
          model={model}
          columns={columns}
          selected={selected}
          onSelect={setSelected}
          canAssign={canAssign}
          onOpen={(u) => setDrawer({ user: u, tab: 'access' })}
          menuFor={menuFor}
        />
        <div className="pager">
          <span>{list.length ? `${current * size + 1}-${current * size + shown.length} / ${list.length} dòng` : '0 dòng'}</span>
          <span className="spacer" />
          <select aria-label="Số dòng mỗi trang" value={size} onChange={(e) => { setSize(Number(e.target.value)); localStorage.setItem('pageSize', e.target.value); setPage(0); }}>
            {PAGE_SIZES.map((n) => <option key={n} value={n}>{`${n} dòng/trang`}</option>)}
          </select>
          <button type="button" className="outline" disabled={current === 0} data-why="Đang ở trang đầu." onClick={() => setPage(current - 1)} aria-label="Trang trước">‹</button>
          <span>{`Trang ${current + 1}/${pages}`}</span>
          <button type="button" className="outline" disabled={current >= pages - 1} data-why="Đang ở trang cuối." onClick={() => setPage(current + 1)} aria-label="Trang sau">›</button>
        </div>
      </div>
      {drawer && (
        <UserPermissionsDrawer
          key={`${drawer.user.id}-${drawer.tab}`}
          user={drawer.user}
          startTab={drawer.tab}
          data={data}
          model={model}
          editable={canAssign(drawer.user)}
          note={noteFor(drawer.user)}
          canHistory={canHistory}
          onSave={saveAccess}
          onClose={closeDrawer}
        />
      )}
      {form && (
        <Modal title={form.id ? `Sửa tài khoản ${form.username}` : 'Tài khoản mới'} wide onClose={close}>
          <form className="form-grid" onSubmit={save}>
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
                    <RoleCards roles={data.roles.filter((r) => !r.isSystem && r.active)} selected={form.roles} catalog={data.permissions || []} roleName={model.roleName} />
                  </fieldset>
                )}
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={(!form.fullName || (!form.id && (!form.username || !form.password)))} data-why="Nhập họ tên, tên đăng nhập và mật khẩu.">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
