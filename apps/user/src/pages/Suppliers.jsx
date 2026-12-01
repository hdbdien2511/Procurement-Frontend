import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api';
import { useAuth } from '../auth';

const STATUS_LABEL = {
  PENDING_BMS: 'Chờ BMS duyệt',
  PENDING_APPROVER: 'Chờ Người phê duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
};
const EMPTY = {
  legalName: '', taxCode: '', address: '', bankName: '', bankAccount: '',
  groupId: '', approvalType: 'ANNUAL', linkedValue: 0, adhocReason: '',
};

export default function Suppliers() {
  const { hasRole } = useAuth();
  const [rows, setRows] = useState([]);
  const [groups, setGroups] = useState([]);
  const [filter, setFilter] = useState({ q: '', status: '' });
  const [form, setForm] = useState(EMPTY);
  const [groupName, setGroupName] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const canCreate = hasRole('BMS_OFFICER');
  const canGroup = hasRole('BMS_MANAGER');

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (filter.q) qs.set('q', filter.q);
    if (filter.status) qs.set('status', filter.status);
    api(`/suppliers?${qs}`).then(setRows).catch((e) => setError(e.message));
    api('/suppliers/groups').then(setGroups).catch(() => setGroups([]));
  }, [filter]);
  useEffect(load, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const run = async (fn, ok) => {
    setError('');
    setMsg('');
    try {
      await fn();
      if (ok) setMsg(ok);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const create = () => run(async () => {
    const adhoc = form.approvalType === 'AD_HOC';
    await api('/suppliers', {
      method: 'POST',
      body: {
        ...form,
        groupId: Number(form.groupId),
        linkedValue: adhoc ? Number(form.linkedValue) : null,
        adhocReason: adhoc ? form.adhocReason : null,
      },
    });
    setForm(EMPTY);
  }, 'Đã tạo hồ sơ NCC.');

  const decide = (s, decision) => {
    const comment = decision === 'REJECT' ? window.prompt('Lý do từ chối?') || '' : '';
    if (decision === 'REJECT' && !comment) return;
    void run(() => api(`/suppliers/${s.id}/decision`, { method: 'POST', body: { decision, comment: comment || null } }));
  };

  const canDecide = (s) =>
    (s.status === 'PENDING_BMS' && hasRole('BMS_MANAGER')) ||
    (s.status === 'PENDING_APPROVER' && hasRole('APPROVER'));

  return (
    <>
      <h2>Danh mục nhà cung cấp</h2>
      {error && <div className="error">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      {canGroup && (
        <div className="card">
          <div className="row">
            <label style={{ flex: 1 }}>Nhóm hàng hóa / dịch vụ mới
              <input value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            </label>
            <button
              disabled={!groupName.trim()}
              onClick={() => void run(async () => {
                await api('/suppliers/groups', { method: 'POST', body: { name: groupName } });
                setGroupName('');
              }, 'Đã tạo nhóm.')}
            >Thêm nhóm</button>
          </div>
        </div>
      )}

      {canCreate && (
        <div className="card">
          <div className="row">
            <label>Tên pháp lý<input value={form.legalName} onChange={set('legalName')} /></label>
            <label>MST<input value={form.taxCode} onChange={set('taxCode')} /></label>
            <label style={{ flex: 1 }}>Địa chỉ<input value={form.address} onChange={set('address')} /></label>
          </div>
          <div className="row">
            <label>Ngân hàng<input value={form.bankName} onChange={set('bankName')} /></label>
            <label>Số tài khoản<input value={form.bankAccount} onChange={set('bankAccount')} /></label>
            <label>Nhóm
              <select value={form.groupId} onChange={set('groupId')}>
                <option value="">-- chọn nhóm --</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <label>Loại duyệt
              <select value={form.approvalType} onChange={set('approvalType')}>
                <option value="ANNUAL">Định kỳ đầu năm</option>
                <option value="AD_HOC">Bổ sung đột xuất</option>
              </select>
            </label>
          </div>
          {form.approvalType === 'AD_HOC' && (
            <div className="row">
              <label>Giá trị gói liên quan
                <input type="number" min={0} value={form.linkedValue} onChange={set('linkedValue')} />
              </label>
              <label style={{ flex: 1 }}>Lý do bổ sung<input value={form.adhocReason} onChange={set('adhocReason')} /></label>
            </div>
          )}
          <button
            disabled={!form.legalName || !form.taxCode || !form.groupId}
            onClick={() => void create()}
          >Tạo hồ sơ NCC</button>
          <p className="muted">Gói đột xuất trên ngưỡng cần thêm bước Người phê duyệt (ngưỡng chờ chốt Q-05).</p>
        </div>
      )}

      <div className="row">
        <label style={{ flex: 1 }}>Tìm theo tên / MST
          <input value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
        </label>
        <label>Trạng thái
          <select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="">Tất cả</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>

      <table>
        <thead>
          <tr><th>#</th><th>Tên pháp lý</th><th>MST</th><th>Nhóm</th><th>Loại</th><th className="num">Giá trị gói</th><th>Trạng thái</th><th /></tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td>{s.id}</td><td>{s.legalName}</td><td>{s.taxCode}</td><td>{s.groupName}</td>
              <td>{s.approvalType === 'AD_HOC' ? 'Đột xuất' : 'Định kỳ'}</td>
              <td className="num">{s.linkedValue ? money(s.linkedValue) : '-'}</td>
              <td><span className={`badge ${s.status}`}>{STATUS_LABEL[s.status]}</span>{s.decisionComment ? ` - ${s.decisionComment}` : ''}</td>
              <td>
                {canDecide(s) && (
                  <>
                    <button onClick={() => decide(s, 'APPROVE')}>Duyệt</button>{' '}
                    <button className="danger" onClick={() => decide(s, 'REJECT')}>Từ chối</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={8} className="muted">Chưa có nhà cung cấp nào.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
