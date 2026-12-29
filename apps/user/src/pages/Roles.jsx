import { useCallback, useEffect, useState } from 'react';
import { ROLE_ABOUT } from '../about';
import { api, money } from '../api';
import { ROLE_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton } from '../ui';

const EMPTY = { code: '', name: '', active: true, readAll: false, writeAll: false, permissions: [], limits: {}, isNew: true };
const TYPE_LABEL = { budget_plan: 'phiếu dự toán', budget_adjustment: 'điều chỉnh', supplier: 'nhà cung cấp' };

export default function Roles() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [view, setView] = useState('list');
  const close = useCallback(() => { setForm(null); setError(''); }, []);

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
  const nameOf = (r) => ROLE_LABEL[r.code] || r.name;

  // Tick duyệt thì tự tick xem; bỏ xem thì bỏ luôn duyệt.
  const toggle = (code) => {
    const set = new Set(form.permissions);
    const [type, action] = code.split('.');
    if (set.has(code)) {
      set.delete(code);
      if (action === 'view') set.delete(`${type}.approve`);
    } else {
      set.add(code);
      if (action === 'approve') set.add(`${type}.view`);
    }
    setForm({ ...form, permissions: [...set] });
  };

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

  const remove = (r) => {
    if (window.confirm(`Xóa vai trò ${r.code}?`)) void run(() => api(`/admin/roles/${r.code}`, { method: 'DELETE' }), 'Đã xóa vai trò.');
  };

  const columns = [
    { key: 'code', label: 'Mã vai trò' },
    { key: 'name', label: 'Tên', value: nameOf },
    { key: 'about', label: 'Mô tả', value: (r) => ROLE_ABOUT[r.code] || '-' },
    { key: 'count', label: 'Số quyền', num: true, value: (r) => r.permissions.length },
    { key: 'userCount', label: 'Người giữ', num: true },
    { key: 'limits', label: 'Hạn mức', value: (r) => Object.entries(r.limits).map(([t, v]) => `${TYPE_LABEL[t]}: ${money(v)}`).join('; ') },
    {
      key: 'active',
      label: 'Trạng thái',
      value: (r) => (r.isSystem ? 'Hệ thống' : r.active ? 'Hoạt động' : 'Ngừng dùng'),
    },
  ];

  const flag = (key, label) => (
    <button type="button" className={`check ${form[key] ? 'on' : ''}`} aria-pressed={form[key]} onClick={() => setForm({ ...form, [key]: !form[key] })}>{label}</button>
  );

  return (
    <>
      <PageHead title="Vai trò và quyền" note="SUPER_ADMIN và ADMIN là vai trò hệ thống, không sửa được.">
        <button onClick={() => { setForm(EMPTY); setError(''); setMsg(''); }}>+ Thêm vai trò</button>
      </PageHead>
      <Alerts error={form ? '' : error} msg={msg} />
      <div className="tabs">
        {[['list', 'Danh sách'], ['matrix', 'Ma trận quyền']].map(([k, label]) => (
          <button key={k} type="button" className={view === k ? 'on' : ''} aria-pressed={view === k} onClick={() => setView(k)}>{label}</button>
        ))}
      </div>
      {view === 'matrix' ? (
        <div className="card table-card">
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Quyền</th>{data.roles.filter((r) => !r.isSystem && r.active).map((r) => <th key={r.code}>{nameOf(r)}</th>)}</tr>
              </thead>
              <tbody>
                {grantable.map((p) => (
                  <tr key={p.code}>
                    <td>{p.label}<small>{p.module}</small></td>
                    {data.roles.filter((r) => !r.isSystem && r.active).map((r) => <td key={r.code}>{r.permissions.includes(p.code) ? '✓' : ''}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : <DataTable
        columns={columns}
        rows={data.roles}
        rowKey="code"
        exportName="vai-tro"
        actions={(r) => !r.isSystem && (
          <>
            <button className="outline" onClick={() => { setForm({ ...r, isNew: false }); setError(''); setMsg(''); }}>Phân quyền</button>
            <button className="danger" onClick={() => remove(r)}>Xóa</button>
          </>
        )}
      />}
      {form && (
        <Modal title={form.isNew ? 'Vai trò mới' : `Vai trò ${form.code}`} wide onClose={close}>
          <form className="form-grid" onSubmit={save}>
            {ROLE_ABOUT[form.code] && <p className="full about">{ROLE_ABOUT[form.code]}</p>}
            {form.isNew && <label><span>Mã vai trò<Req /></span><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>}
            <label><span>Tên<Req /></span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <div className="full checks">
              {flag('active', 'Đang dùng')}
              {flag('readAll', 'Xem mọi Phòng ban')}
              {flag('writeAll', 'Lập, sửa mọi Phòng ban')}
            </div>
            {modules.map((m) => (
              <div className="full" key={m}>
                <h4>{m}</h4>
                <div className="checks">
                  {grantable.filter((p) => p.module === m).map((p) => (
                    <button type="button" key={p.code} className={`check ${form.permissions.includes(p.code) ? 'on' : ''}`} aria-pressed={form.permissions.includes(p.code)} onClick={() => toggle(p.code)}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {approveTypes.map((t) => (
              <label key={t}>Hạn mức duyệt {TYPE_LABEL[t]} (VND)
                <input type="number" min={0} value={form.limits[t] ?? ''} placeholder="không giới hạn" onChange={(e) => setForm({ ...form, limits: { ...form.limits, [t]: e.target.value } })} />
              </label>
            ))}
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={!form.name || (form.isNew && !form.code)}>Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
