import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';
import { ask } from '../dialog';
import CostCodeOwners, { OwnerOptions, ownerKey, ownerName, ownerOf } from './CostCodeOwners';
import MainItems from './MainItems';

const KINDS = [
  ['cost-codes', 'costCodes', 'Mã chi phí'],
  ['cost-centers', 'costCenters', 'Cost Center'],
  ['projects', 'projects', 'Dự án'],
  ['currencies', 'currencies', 'Loại tiền'],
];
const MAIN_ITEMS = ['main-items', 'mainItems', 'Main Item'];

export default function Catalog() {
  const [kind, setKind] = useState(KINDS[0]);
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [path, key, title] = kind;
  const isMoney = path === 'currencies';
  const isCost = path === 'cost-codes';
  const isMain = path === MAIN_ITEMS[0];
  const { can } = useAuth();
  const tabs = can('catalog.manage') ? [...KINDS, MAIN_ITEMS] : KINDS;
  const base = isMoney ? '/currencies' : `/catalog/${path}`;
  const close = useCallback(() => { setForm(null); setError(''); }, []);

  const load = useCallback(() => {
    Promise.all([api('/catalog'), api('/currencies')])
      .then(([catalog, currencies]) => setData({ ...catalog, currencies }))
      .catch((e) => setError(e.message));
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

  const payload = (row) => ({ name: row.name, active: row.active, ...(isMoney ? { rate: Number(row.rate) } : {}), ...(isCost ? { expenseType: row.expenseType || 'BAU', consultGroup: row.consultGroup || null, ownerGroup: row.ownerGroup || null, ownerDivision: row.ownerDivision || null } : {}) });

  const save = (e) => {
    e.preventDefault();
    void run(
      () => (form.isNew
        ? api(base, { method: 'POST', body: { code: form.code, ...payload(form) } })
        : api(`${base}/${form.code}`, { method: 'PUT', body: payload(form) })),
      'Đã lưu.',
    );
  };

  const remove = async (row) => {
    if (await ask(`Xóa mã ${row.code}?`)) void run(() => api(`${base}/${row.code}`, { method: 'DELETE' }), 'Đã xóa.');
  };

  // Khối suy ra từ đơn vị được giao: giao cho Phòng ban thì lấy Khối của Phòng ban đó.
  const blockName = (r) => {
    if (r.ownerGroup) return r.ownerGroup;
    if (!r.ownerDivision) return 'Dùng chung';
    return data?.divisions?.find((d) => d.code === r.ownerDivision)?.groupName || 'Chưa gán Khối';
  };

  const columns = [
    { key: 'code', label: 'Mã' },
    { key: 'name', label: `Tên ${title.toLowerCase()}` },
    ...(isCost ? [
      { key: 'ownerBlock', label: 'Khối quản lý ngân sách', value: blockName },
      { key: 'owner', label: 'Đơn vị quản lý', value: ownerName },
      { key: 'expenseType', label: 'BAU/NEW' },
    ] : []),
    ...(isMoney ? [{ key: 'rate', label: 'Tỷ giá quy đổi VND', num: true, render: (r) => Number(r.rate).toLocaleString('vi-VN') }] : []),
    {
      key: 'active',
      label: 'Trạng thái',
      value: (r) => (r.active ? 'Đang dùng' : 'Ngừng dùng'),
      render: (r) => <span className={`badge ${r.active ? 'ACTIVE' : ''}`}>{r.active ? 'Đang dùng' : 'Ngừng dùng'}</span>,
    },
  ];

  return (
    <>
      <PageHead title="Danh mục" note={isMain ? 'Mỗi mã thuộc một Main Item. Các màn gom theo Main Item hiện tại của mã, kể cả năm cũ.' : isMoney ? 'Tỷ giá được chụp lại vào từng dòng ngân sách khi lưu.' : 'Mã đã sử dụng chỉ có thể ngừng dùng.'}>
        {isCost && <button className="outline" onClick={() => { setError(''); setMsg(''); setAssigning(true); }}>Giao mã cho đơn vị</button>}
        {!isMain && <button onClick={() => { setError(''); setMsg(''); setForm({ isNew: true, code: '', name: '', rate: '', active: true }); }}>+ Thêm {title.toLowerCase()}</button>}
      </PageHead>
      <div className="tabs">
        {tabs.map((k) => (
          <button key={k[0]} className={k[0] === path ? 'on' : ''} onClick={() => { setKind(k); setForm(null); setError(''); setMsg(''); }}>{k[2]}</button>
        ))}
      </div>
      <Alerts error={form ? '' : error} msg={msg} />
      {isMain && <MainItems costCodes={data?.costCodes || []} onChanged={load} />}
      {!isMain && <DataTable
        key={path}
        columns={columns}
        rows={data?.[key] || []}
        rowKey="code"
        exportName={`danh-muc-${path}`}
        actions={(r) => (
          <>
            <button className="outline" onClick={() => { setError(''); setMsg(''); setForm({ ...r, isNew: false }); }}>Sửa</button>
            {r.code !== 'VND' && <button className="outline" onClick={() => void run(() => api(`${base}/${r.code}`, { method: 'PUT', body: payload({ ...r, active: !r.active }) }), 'Đã cập nhật.')}>{r.active ? 'Ngừng dùng' : 'Dùng lại'}</button>}
            {r.code !== 'VND' && <button className="danger" onClick={() => remove(r)}>Xóa</button>}
          </>
        )}
      />}
      {assigning && <CostCodeOwners data={data} onClose={() => setAssigning(false)} onSaved={() => { setAssigning(false); setMsg('Đã lưu.'); load(); }} />}
      {form && (
        <Modal title={form.isNew ? `Thêm ${title.toLowerCase()}` : `Sửa ${form.code}`} onClose={close}>
          <form className="form-grid" onSubmit={save}>
            <label><span>Mã<Req /></span><input required value={form.code} disabled={!form.isNew} maxLength={isMoney ? 3 : 30} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>
            <label className="full"><span>Tên<Req /></span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            {isCost && (
              <label className="full">Đơn vị quản lý
                <select value={ownerKey(form)} onChange={(e) => setForm({ ...form, ...ownerOf(e.target.value) })}>
                  <option value="">Dùng chung (mọi Phòng ban)</option>
                  <OwnerOptions data={data} />
                </select>
              </label>
            )}
            {isCost && (
              <label>BAU/NEW mặc định
                <select value={form.expenseType || 'BAU'} onChange={(e) => setForm({ ...form, expenseType: e.target.value })}>
                  <option>BAU</option>
                  <option>NEW</option>
                </select>
              </label>
            )}
            {isCost && (
              <label>Nhóm thẩm định chuyên môn
                <select value={form.consultGroup || ''} onChange={(e) => setForm({ ...form, consultGroup: e.target.value })}>
                  <option value="">Không cần</option>
                  {data?.consultGroups?.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
                </select>
              </label>
            )}
            {isMoney && <label><span>Tỷ giá (VND cho 1 đơn vị)<Req /></span><input required type="number" min={0} step="any" value={form.rate} disabled={form.code === 'VND' && !form.isNew} onChange={(e) => setForm({ ...form, rate: e.target.value })} /></label>}
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={!form.code.trim() || !form.name.trim() || (isMoney && !(Number(form.rate) > 0))} data-why="Nhập mã và tên; tiền tệ cần tỷ giá lớn hơn 0.">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
