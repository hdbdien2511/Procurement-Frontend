import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';
import { ask } from '../dialog';

export default function Org() {
  const [tab, setTab] = useState('divisions');
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const isGroup = tab === 'groups';
  const title = isGroup ? 'Khối' : 'Phòng ban';
  const close = useCallback(() => { setForm(null); setError(''); }, []);

  const load = useCallback(() => {
    api('/catalog').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (fn, ok) => {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      setForm(null);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const open = (row) => { setError(''); setMsg(''); setForm(row); };
  const payload = (row) => ({ name: row.name, active: row.active, groupName: row.groupName || null, costCodes: row.costCodes || [], budgetControl: row.budgetControl ?? true });

  const save = (e) => {
    e.preventDefault();
    void run(() => {
      if (isGroup) return api('/catalog/groups', { method: 'POST', body: { name: form.name } });
      return form.isNew
        ? api('/catalog/divisions', { method: 'POST', body: { code: form.code, ...payload(form) } })
        : api(`/catalog/divisions/${form.code}`, { method: 'PUT', body: payload(form) });
    }, 'Đã lưu.');
  };

  const remove = async (label, path) => {
    if (await ask(`Xóa ${label}?`)) void run(() => api(path, { method: 'DELETE' }), 'Đã xóa.');
  };

  const groups = (data?.groups || []).map((name) => ({ name, count: (data.divisions || []).filter((d) => d.groupName === name).length }));

  return (
    <>
      <PageHead title="Khối, Phòng ban" note="Chỉ tài khoản quản trị được thiết lập. Phòng ban đã có dữ liệu chỉ ngừng dùng được.">
        <button onClick={() => open(isGroup ? { isNew: true, name: '' } : { isNew: true, code: '', name: '', active: true, groupName: '', costCodes: [] })}>+ Thêm {title}</button>
      </PageHead>
      <div className="tabs">
        {[['divisions', 'Phòng ban'], ['groups', 'Khối']].map(([key, label]) => (
          <button key={key} className={tab === key ? 'on' : ''} onClick={() => { setTab(key); close(); setMsg(''); }}>{label}</button>
        ))}
      </div>
      <Alerts error={form ? '' : error} msg={msg} />
      {isGroup ? (
        <DataTable
          key="groups"
          columns={[{ key: 'name', label: 'Tên Khối' }, { key: 'count', label: 'Số Phòng ban', num: true }]}
          rows={groups}
          rowKey="name"
          exportName="khoi"
          empty="Chưa có Khối nào."
          actions={(r) => (
            <button className="danger" disabled={r.count > 0} title={r.count > 0 ? 'Khối còn Phòng ban' : ''} onClick={() => remove(`Khối ${r.name}`, `/catalog/groups/${encodeURIComponent(r.name)}`)}>Xóa</button>
          )}
        />
      ) : (
        <DataTable
          key="divisions"
          columns={[
            { key: 'code', label: 'Mã' },
            { key: 'name', label: 'Tên Phòng ban' },
            { key: 'groupName', label: 'Khối', value: (r) => r.groupName || '' },
            { key: 'budgetControl', label: 'Lập ngân sách', value: (r) => (r.budgetControl ? 'Có' : 'Không') },
            { key: 'costCodes', label: 'Mã chi phí', value: (r) => (r.costCodes?.length ? r.costCodes.join(', ') : 'Mọi mã') },
            {
              key: 'active',
              label: 'Trạng thái',
              value: (r) => (r.active ? 'Đang dùng' : 'Ngừng dùng'),
              render: (r) => <span className={`badge ${r.active ? 'ACTIVE' : ''}`}>{r.active ? 'Đang dùng' : 'Ngừng dùng'}</span>,
            },
          ]}
          rows={data?.divisions || []}
          rowKey="code"
          exportName="phong-ban"
          empty="Chưa có Phòng ban nào."
          actions={(r) => (
            <>
              <button className="outline" onClick={() => open({ ...r, isNew: false })}>Sửa</button>
              <button className="outline" onClick={() => void run(() => api(`/catalog/divisions/${r.code}`, { method: 'PUT', body: payload({ ...r, active: !r.active }) }), 'Đã cập nhật.')}>{r.active ? 'Ngừng dùng' : 'Dùng lại'}</button>
              <button className="danger" onClick={() => remove(`Phòng ban ${r.code}`, `/catalog/divisions/${r.code}`)}>Xóa</button>
            </>
          )}
        />
      )}
      {form && (
        <Modal title={form.isNew ? `Thêm ${title}` : `Sửa ${form.code}`} onClose={close}>
          <form className="form-grid" onSubmit={save}>
            {!isGroup && (
              <label><span>Mã<Req /></span><input required value={form.code} disabled={!form.isNew} maxLength={30} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>
            )}
            <label className="full"><span>Tên {title}<Req /></span><input required value={form.name} maxLength={isGroup ? 100 : 200} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            {!isGroup && (
              <>
                <label>Khối
                  <select value={form.groupName || ''} onChange={(e) => setForm({ ...form, groupName: e.target.value })}>
                    <option value="">Chưa thuộc Khối</option>
                    {(data?.groups || []).map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </label>
                <div className="checks">
                  <button type="button" className={`check ${form.budgetControl ?? true ? 'on' : ''}`} aria-pressed={form.budgetControl ?? true} onClick={() => setForm({ ...form, budgetControl: !(form.budgetControl ?? true) })}>
                    Thuộc phạm vi lập ngân sách
                  </button>
                </div>
                <div className="full">
                  <h4>Mã chi phí của Phòng ban</h4>
                  <small>Không chọn mã nào thì Phòng ban dùng được mọi mã.</small>
                  <div className="checks">
                    {(data?.costCodes || []).filter((c) => c.active || form.costCodes?.includes(c.code)).map((c) => {
                      const on = !!form.costCodes?.includes(c.code);
                      return (
                        <button type="button" key={c.code} title={c.name} className={`check ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setForm({ ...form, costCodes: on ? form.costCodes.filter((x) => x !== c.code) : [...(form.costCodes || []), c.code] })}>
                          {c.code}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={!form.name.trim() || (!isGroup && !form.code.trim())} data-why="Nhập mã và tên.">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
