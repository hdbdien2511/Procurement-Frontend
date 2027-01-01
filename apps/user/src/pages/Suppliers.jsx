import MoneyInput from '../MoneyInput';
import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { cancelRecord } from '../cancel';
import FlowMap from '../FlowMap';
import { Badge, Duty, STATUS_LABEL, kindOf } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';
import { notify } from '../notify';
import { ask, askText } from '../dialog';

const EMPTY = {
  legalName: '', taxCode: '', address: '', bankName: '', bankAccount: '',
  groupId: '', approvalType: 'ANNUAL', linkedValue: '', adhocReason: '',
};

export default function Suppliers() {
  const { can } = useAuth();
  const [rows, setRows] = useState([]);
  const [groups, setGroups] = useState([]);
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const canCreate = can('supplier.create');
  const canGroup = can('supplier_group.manage');
  const [routeId, setRouteId] = useState(null);
  const closeRoute = useCallback(() => setRouteId(null), []);

  const load = useCallback(() => {
    api('/suppliers').then(setRows).catch((e) => setError(e.message));
    api('/suppliers/groups').then(setGroups).catch(() => setGroups([]));
  }, []);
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

  const complete = (s) => {
    setError('');
    setForm({ ...EMPTY, id: s.id, legalName: s.legalName, groupId: s.groupId });
    setOpen(true);
  };

  const create = () => run(async () => {
    const adhoc = form.approvalType === 'AD_HOC';
    const saved = await api(form.id ? `/suppliers/${form.id}` : '/suppliers', {
      method: form.id ? 'PUT' : 'POST',
      body: {
        ...form,
        groupId: Number(form.groupId),
        linkedValue: adhoc ? Number(form.linkedValue) : null,
        adhocReason: adhoc ? form.adhocReason : null,
      },
    });
    setForm(EMPTY);
    setOpen(false);
    setRouteId(form.id || saved.id);
  }, 'Đã gửi hồ sơ NCC.');

  const decide = async (s, decision) => {
    if (decision === 'APPROVE' && !await ask(`Duyệt nhà cung cấp ${s.legalName}?`)) return;
    const comment = decision === 'REJECT' ? await askText('Lý do từ chối?') || '' : '';
    if (decision === 'REJECT' && !comment) { notify('Cần ghi lý do từ chối. Chưa thực hiện.'); return; }
    void run(() => api(`/suppliers/${s.id}/decision`, { method: 'POST', body: { decision, comment: comment || null } }));
  };

  const columns = [
    { key: 'id', label: '#', num: true },
    { key: 'legalName', label: 'Tên pháp lý' },
    { key: 'taxCode', label: 'MST' },
    { key: 'groupName', label: 'Nhóm' },
    { key: 'approvalType', label: 'Loại', value: (x) => (x.approvalType === 'AD_HOC' ? 'Đột xuất' : 'Định kỳ') },
    { key: 'linkedValue', label: 'Giá trị gói', num: true, render: (x) => (x.linkedValue ? money(x.linkedValue) : '-') },
    { key: 'score', label: 'Điểm', num: true, render: (x) => (x.score === null ? '-' : `${x.score.toFixed(1)} (${x.evaluationYear})`) },
    { key: 'rank', label: 'Hạng', value: (x) => x.rank || '', render: (x) => x.rank || '-' },
    {
      key: 'status',
      label: 'Trạng thái',
      value: (x) => STATUS_LABEL[x.status],
      render: (x) => (
        <>
          <Badge status={x.status} />
          <small>
            {x.status === 'PENDING' ? <><Duty kind={kindOf(x.flow, x.stepIndex)} /> {x.flow[x.stepIndex]?.name}</> : x.decisionComment}
          </small>
        </>
      ),
    },
  ];
  const field = (key, label, must) => <label><span>{label}{must && <Req />}</span><input required={must} value={form[key]} onChange={set(key)} /></label>;

  return (
    <>
      <PageHead title="Danh mục nhà cung cấp">
        {canGroup && (
          <button
            className="outline"
            onClick={async () => {
              const name = await askText('Tên nhóm hàng hóa / dịch vụ mới');
              if (name !== null && !name.trim()) notify('Chưa nhập tên nhóm.');
              if (name?.trim()) void run(() => api('/suppliers/groups', { method: 'POST', body: { name: name.trim() } }), 'Đã tạo nhóm.');
            }}
          >+ Nhóm hàng hóa</button>
        )}
        {canCreate && <button onClick={() => { setForm(EMPTY); setError(''); setOpen(true); }}>+ Tạo hồ sơ NCC</button>}
      </PageHead>
      <Alerts error={open ? '' : error} msg={msg} />
      <DataTable
        columns={columns}
        rows={rows.filter((x) => !status || x.status === status)}
        exportName="nha-cung-cap"
        empty="Chưa có nhà cung cấp nào."
        filters={(
          <select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            {['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
          </select>
        )}
        actions={(x) => (
          <>
            <button className="outline" onClick={() => setRouteId(x.id)}>Chi tiết</button>
            {canCreate && x.status === 'DRAFT' && <button className="outline" onClick={() => complete(x)}>Bổ sung hồ sơ</button>}
            {x.canDecide && (
              <>
                <button onClick={() => decide(x, 'APPROVE')}>Duyệt</button>
                <button className="danger" onClick={() => decide(x, 'REJECT')}>Từ chối</button>
              </>
            )}
            {can('record.cancel') && ['DRAFT', 'PENDING'].includes(x.status) && (
              <button className="danger" onClick={() => void run(() => cancelRecord('supplier', x.id))}>Hủy</button>
            )}
          </>
        )}
      />
      {open && (
        <Modal title={form.id ? 'Bổ sung hồ sơ và gửi duyệt' : 'Tạo hồ sơ nhà cung cấp'} wide onClose={close}>
          <div className="form-grid">
            {field('legalName', 'Tên pháp lý', true)}
            {field('taxCode', 'Mã số thuế', true)}
            <label className="full"><span>Địa chỉ<Req /></span><input required value={form.address} onChange={set('address')} /></label>
            {field('bankName', 'Ngân hàng', true)}
            {field('bankAccount', 'Số tài khoản', true)}
            <label><span>Nhóm<Req /></span>
              <select required value={form.groupId} onChange={set('groupId')}>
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
            {form.approvalType === 'AD_HOC' && (
              <>
                <label><span>Giá trị gói liên quan<Req /></span><MoneyInput required value={form.linkedValue} onChange={(linkedValue) => setForm((f) => ({ ...f, linkedValue }))} /></label>
                <label><span>Lý do bổ sung<Req /></span><input required value={form.adhocReason} onChange={set('adhocReason')} /></label>
              </>
            )}
            <div className="full">
              <FlowMap type="supplier" url="/suppliers/route-preview" body={{ approvalType: form.approvalType, linkedValue: Number(form.linkedValue) || 0 }} />
            </div>
            <div className="full"><Alerts error={error} /><small>Số bước duyệt theo cấu hình luồng phê duyệt.</small></div>
            <div className="full form-actions"><button type="button" disabled={!form.legalName || !form.taxCode || !form.groupId || !form.address.trim() || !form.bankName.trim() || !form.bankAccount.trim()} data-why="Nhập đủ các mục có dấu *." onClick={() => void create()}>{form.id ? 'Gửi duyệt' : 'Tạo hồ sơ'}</button></div>
          </div>
        </Modal>
      )}
      {routeId && (
        <Modal title={`Nhà cung cấp #${routeId}`} onClose={closeRoute}>
          {rows.filter((x) => x.id === routeId).map((x) => (
            <dl className="plan-info" key={x.id}>
              {[['Tên pháp lý', x.legalName], ['Mã số thuế', x.taxCode], ['Địa chỉ', x.address], ['Ngân hàng', x.bankName], ['Số tài khoản', x.bankAccount],
                ['Nhóm', x.groupName], ['Người lập', x.createdByName], ...(x.approvalType === 'AD_HOC' ? [['Giá trị gói liên quan', money(x.linkedValue)], ['Lý do bổ sung', x.adhocReason]] : [])]
                .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '-'}</dd></div>)}
            </dl>
          ))}
          <FlowMap type="supplier" url={`/suppliers/${routeId}/route`} />
        </Modal>
      )}
    </>
  );
}
