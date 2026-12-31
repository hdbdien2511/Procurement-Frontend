import { useCallback, useEffect, useState } from 'react';
import { groupRoles, ROLE_ABOUT } from '../about';
import { api, money } from '../api';
import { ROLE_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton } from '../ui';
import { Grouped } from './RoleCards';
import { ask } from '../dialog';

const EMPTY = { code: '', name: '', active: true, readAll: false, writeAll: false, permissions: [], limits: {}, isNew: true };
const TYPE_LABEL = { budget_plan: 'phiếu dự toán', budget_adjustment: 'điều chỉnh', supplier: 'nhà cung cấp' };
const VIEWS = [['tree', 'Theo nhóm'], ['matrix', 'Ma trận quyền'], ['list', 'Danh sách']];

const nameOf = (r) => ROLE_LABEL[r.code] || r.name;
const limitText = (r) => Object.entries(r.limits).map(([t, v]) => `${TYPE_LABEL[t]}: ${money(v)}`).join('; ');
const stateText = (r) => (r.isSystem ? 'Hệ thống' : r.active ? 'Hoạt động' : 'Ngừng dùng');
const holderNames = (r) => r.holders.map((u) => u.fullName).join(', ');

// Hai tên đầu, phần còn lại bấm để xem đủ.
function Holders({ role, onOpen }) {
  if (!role.holders.length) return <span className="muted">Chưa có ai giữ</span>;
  const more = role.holders.length - 2;
  return (
    <span className="holders">
      <span>{role.holders.slice(0, 2).map((u) => u.fullName).join(', ')}</span>
      <button type="button" className="link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOpen(role); }}>
        {more > 0 ? `+${more} người khác` : 'Xem chi tiết'}
      </button>
    </span>
  );
}

export default function Roles() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [view, setView] = useState('tree');
  const [group, setGroup] = useState('Ngân sách');
  const [holding, setHolding] = useState(null);
  const close = useCallback(() => { setForm(null); setError(''); }, []);
  const closeHolding = useCallback(() => setHolding(null), []);

  const load = useCallback(() => {
    api('/admin/roles').then(setData).catch((e) => setError(e.message));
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

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;

  const grantable = data.permissions.filter((p) => p.grantable);
  const modules = [...new Set(grantable.map((p) => p.module))];
  const approveTypes = form ? Object.keys(TYPE_LABEL).filter((t) => form.permissions.includes(`${t}.approve`)) : [];
  const groups = groupRoles(data.roles);
  const columnsInMatrix = groups
    .filter(([name]) => !group || name === group)
    .flatMap(([, list]) => list)
    .filter((r) => !r.isSystem && r.active);
  // Chỉ hiện quyền mà ít nhất một vai trò của nhóm đang chọn có.
  const rowsInMatrix = grantable.filter((p) => columnsInMatrix.some((r) => r.permissions.includes(p.code)));

  // Tick duyệt thì tự tick xem; bỏ xem thì bỏ luôn duyệt.
  const apply = (set, code, on) => {
    const [type, action] = code.split('.');
    if (on) {
      set.add(code);
      if (action === 'approve') set.add(`${type}.view`);
    } else {
      set.delete(code);
      if (action === 'view') set.delete(`${type}.approve`);
    }
  };
  const grant = (codes, on) => {
    const set = new Set(form.permissions);
    codes.forEach((code) => apply(set, code, on));
    setForm({ ...form, permissions: [...set] });
  };

  const open = (role) => { setForm(role); setError(''); setMsg(''); };

  const save = (e) => {
    e.preventDefault();
    const { code, name, active, readAll, writeAll, permissions, isNew } = form;
    const limits = Object.fromEntries(approveTypes
      .filter((t) => form.limits[t] !== undefined && form.limits[t] !== '')
      .map((t) => [t, Number(form.limits[t])]));
    const body = { name, active, readAll, writeAll, permissions, limits };
    void run(
      () => (isNew
        ? api('/admin/roles', { method: 'POST', body: { ...body, code } })
        : api(`/admin/roles/${code}`, { method: 'PUT', body })),
      isNew ? 'Đã tạo vai trò.' : 'Đã lưu vai trò. Quyền mới có hiệu lực ngay.',
    );
  };

  const remove = async (r) => {
    if (await ask(`Xóa vai trò ${r.code}?`)) void run(() => api(`/admin/roles/${r.code}`, { method: 'DELETE' }), 'Đã xóa vai trò.');
  };

  const actions = (r) => !r.isSystem && (
    <>
      <button type="button" className="outline" onClick={() => open({ ...r, isNew: false })}>Phân quyền</button>
      <button type="button" className="danger" onClick={() => remove(r)}>Xóa</button>
    </>
  );

  const columns = [
    { key: 'name', label: 'Tên vai trò', value: nameOf, render: (r) => <><b>{nameOf(r)}</b><small>{r.code}</small></> },
    { key: 'about', label: 'Mô tả', wrap: true, value: (r) => ROLE_ABOUT[r.code] || '-' },
    { key: 'count', label: 'Số quyền', num: true, value: (r) => r.permissions.length },
    { key: 'holders', label: 'Người giữ', wrap: true, value: holderNames, render: (r) => <Holders role={r} onOpen={setHolding} /> },
    { key: 'limits', label: 'Hạn mức', value: limitText },
    { key: 'active', label: 'Trạng thái', value: stateText },
  ];

  const tree = groups.map(([name, list]) => (
    <section className="role-group" key={name}>
      <h3>{name}<span className="badge">{list.length}</span></h3>
      {list.map((r) => (
        <details className="card role-node" key={r.code}>
          <summary>
            <div>
              <b>{nameOf(r)}</b>
              <small>{ROLE_ABOUT[r.code] || r.code}</small>
              <Holders role={r} onOpen={setHolding} />
            </div>
            <span className="badge">{`${r.permissions.length} quyền`}</span>
            <span className="badge">{`${r.userCount} người giữ`}</span>
            {!r.isSystem && !r.active && <span className="badge DRAFT">Ngừng dùng</span>}
            <span className="head-actions" onClick={(e) => e.preventDefault()}>{actions(r)}</span>
          </summary>
          <div className="role-node-body">
            <span className="badge">{r.writeAll ? 'Lập, sửa mọi Phòng ban' : r.readAll ? 'Xem mọi Phòng ban' : 'Trong Phòng ban được gán'}</span>
            {limitText(r) && <span className="badge PENDING">{limitText(r)}</span>}
            {r.permissions.length ? <Grouped codes={r.permissions} catalog={data.permissions} /> : <small>Chưa có quyền nào.</small>}
          </div>
        </details>
      ))}
    </section>
  ));

  const matrix = (
    <>
      <div className="checks row">
        {[...groups.map(([name]) => name).filter((n) => n !== 'Quản trị hệ thống'), ''].map((n) => (
          <button type="button" key={n || 'all'} className={`check ${group === n ? 'on' : ''}`} aria-pressed={group === n} onClick={() => setGroup(n)}>{n || 'Tất cả nhóm'}</button>
        ))}
      </div>
      <p className="muted">Chỉ hiện các quyền mà vai trò trong nhóm đang chọn có. Muốn cấp thêm quyền, mở tab Theo nhóm và bấm Phân quyền.</p>
      <div className="card table-card">
        <div className="table-scroll">
          <table className="matrix">
            <thead>
              <tr><th>Quyền</th>{columnsInMatrix.map((r) => <th key={r.code}>{nameOf(r)}</th>)}</tr>
            </thead>
            <tbody>
              {modules.filter((m) => rowsInMatrix.some((p) => p.module === m)).flatMap((m) => [
                <tr className="group" key={m}><td>{m}</td>{columnsInMatrix.map((r) => <td key={r.code} />)}</tr>,
                ...rowsInMatrix.filter((p) => p.module === m).map((p) => (
                  <tr key={p.code}>
                    <td>{p.label}</td>
                    {columnsInMatrix.map((r) => <td key={r.code}>{r.permissions.includes(p.code) ? <b>✓</b> : ''}</td>)}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  const tick = (key, label) => (
    <label className="tick"><input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />{label}</label>
  );

  return (
    <>
      <PageHead title="Vai trò và quyền" note="SUPER_ADMIN và ADMIN là vai trò hệ thống, không sửa được.">
        <button onClick={() => open(EMPTY)}>+ Thêm vai trò</button>
      </PageHead>
      <Alerts error={form ? '' : error} msg={msg} />
      <div className="tabs">
        {VIEWS.map(([k, label]) => (
          <button key={k} type="button" className={view === k ? 'on' : ''} aria-pressed={view === k} onClick={() => setView(k)}>{label}</button>
        ))}
      </div>
      {view === 'tree' && tree}
      {view === 'matrix' && matrix}
      {view === 'list' && <DataTable columns={columns} rows={data.roles} rowKey="code" exportName="vai-tro" actions={actions} />}

      {holding && (
        <Modal title={`Người giữ vai trò ${nameOf(holding)}`} onClose={closeHolding}>
          <table className="holder-table">
            <thead><tr><th>Họ tên</th><th>Phòng ban</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {holding.holders.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.fullName}</b><small>{u.username}</small></td>
                  <td>{u.department || '-'}</td>
                  <td><span className={`badge ${u.active ? 'ACTIVE' : 'DRAFT'}`}>{u.active ? 'Hoạt động' : 'Ngừng dùng'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}

      {form && (
        <Modal title={form.isNew ? 'Vai trò mới' : `Vai trò ${form.code}`} wide onClose={close}>
          <form className="form-grid" onSubmit={save}>
            {ROLE_ABOUT[form.code] && <p className="full about">{ROLE_ABOUT[form.code]}</p>}
            <fieldset className="form-section full">
              <legend>Thông tin và phạm vi dữ liệu</legend>
              <div className="form-grid">
                {form.isNew && <label><span>Mã vai trò<Req /></span><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>}
                <label><span>Tên<Req /></span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              </div>
              <div className="perm-grid">
                {tick('active', 'Đang dùng')}
                {tick('readAll', 'Xem mọi Phòng ban')}
                {tick('writeAll', 'Lập, sửa mọi Phòng ban')}
              </div>
            </fieldset>
            {modules.map((m) => {
              const codes = grantable.filter((p) => p.module === m).map((p) => p.code);
              const all = codes.every((c) => form.permissions.includes(c));
              return (
                <fieldset className="form-section full" key={m}>
                  <legend>{m}</legend>
                  <button type="button" className="link-btn" onClick={() => grant(codes, !all)}>{all ? 'Bỏ chọn cả nhóm' : 'Chọn cả nhóm'}</button>
                  <div className="perm-grid">
                    {grantable.filter((p) => p.module === m).map((p) => (
                      <label className="tick" key={p.code}>
                        <input type="checkbox" checked={form.permissions.includes(p.code)} onChange={(e) => grant([p.code], e.target.checked)} />
                        {p.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
            {approveTypes.length > 0 && (
              <fieldset className="form-section full">
                <legend>Hạn mức phê duyệt</legend>
                <div className="form-grid">
                  {approveTypes.map((t) => (
                    <label key={t}>Hạn mức duyệt {TYPE_LABEL[t]} (VND)
                      <input type="number" min={0} value={form.limits[t] ?? ''} placeholder="không giới hạn" onChange={(e) => setForm({ ...form, limits: { ...form.limits, [t]: e.target.value } })} />
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={!form.name || (form.isNew && !form.code)} data-why="Nhập mã và tên vai trò.">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
