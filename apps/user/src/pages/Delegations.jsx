import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ROLE_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton } from '../ui';
import { ask } from '../dialog';

const EMPTY = { toUserId: '', roleCode: '', startsAt: '', endsAt: '', reason: '' };
const time = (v) => new Date(v).toLocaleString('vi-VN');

function stateOf(d) {
  if (d.revokedAt) return 'Đã thu hồi';
  if (new Date(d.endsAt) <= new Date()) return 'Hết hạn';
  return new Date(d.startsAt) > new Date() ? 'Chưa bắt đầu' : 'Đang hiệu lực';
}

export default function Delegations() {
  const { user, can } = useAuth();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const close = useCallback(() => { setForm(null); setError(''); }, []);

  const load = useCallback(() => {
    api('/delegations').then(setData).catch((e) => setError(e.message));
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

  const save = (e) => {
    e.preventDefault();
    void run(() => api('/delegations', {
      method: 'POST',
      body: {
        toUserId: Number(form.toUserId),
        roleCode: form.roleCode,
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: new Date(form.endsAt).toISOString(),
        reason: form.reason || null,
      },
    }), 'Đã tạo ủy quyền.');
  };

  const revoke = async (d) => {
    if (await ask(`Thu hồi ủy quyền cho ${d.toName}?`)) void run(() => api(`/delegations/${d.id}`, { method: 'DELETE' }), 'Đã thu hồi.');
  };

  const columns = [
    { key: 'fromName', label: 'Người ủy quyền' },
    { key: 'toName', label: 'Người nhận' },
    { key: 'roleCode', label: 'Vai trò', value: (d) => ROLE_LABEL[d.roleCode] || d.roleName },
    { key: 'startsAt', label: 'Từ', render: (d) => time(d.startsAt) },
    { key: 'endsAt', label: 'Đến', render: (d) => time(d.endsAt) },
    { key: 'reason', label: 'Lý do' },
    { key: 'state', label: 'Trạng thái', value: stateOf },
  ];
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <PageHead title="Ủy quyền phê duyệt" note="Người nhận chỉ duyệt thay trong thời hạn, không duyệt hồ sơ do mình hoặc người ủy quyền lập.">
        {data.roles.length > 0 && <button onClick={() => { setForm({ ...EMPTY, roleCode: data.roles[0].code }); setError(''); setMsg(''); }}>+ Ủy quyền</button>}
      </PageHead>
      <Alerts error={form ? '' : error} msg={msg} />
      <DataTable
        columns={columns}
        rows={data.items}
        empty="Chưa có ủy quyền nào."
        actions={(d) => !d.revokedAt && stateOf(d) !== 'Hết hạn' && (d.fromUserId === user.id || can('delegation.revoke')) && (
          <button className="danger" onClick={() => revoke(d)}>Thu hồi</button>
        )}
      />
      {form && (
        <Modal title="Ủy quyền phê duyệt" onClose={close}>
          <form className="form-grid" onSubmit={save}>
            <label><span>Người nhận<Req /></span>
              <select required value={form.toUserId} onChange={set('toUserId')}>
                <option value="">Chọn người nhận</option>
                {data.users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </select>
            </label>
            <label><span>Vai trò<Req /></span>
              <select required value={form.roleCode} onChange={set('roleCode')}>
                {data.roles.map((r) => <option key={r.code} value={r.code}>{ROLE_LABEL[r.code] || r.name}</option>)}
              </select>
            </label>
            <label><span>Từ<Req /></span><input required type="datetime-local" value={form.startsAt} onChange={set('startsAt')} /></label>
            <label><span>Đến<Req /></span><input required type="datetime-local" value={form.endsAt} onChange={set('endsAt')} /></label>
            <label className="full">Lý do<input value={form.reason} onChange={set('reason')} maxLength={500} /></label>
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={!form.toUserId || !form.startsAt || !form.endsAt} data-why="Chọn người được ủy quyền, ngày bắt đầu và ngày kết thúc.">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
