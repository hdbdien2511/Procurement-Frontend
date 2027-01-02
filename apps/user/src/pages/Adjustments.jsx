import { useCallback, useEffect, useState } from 'react';
import { Kpis } from '../workspace';
import { useSearchParams } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { cancelRecord } from '../cancel';
import FlowMap from '../FlowMap';
import { Badge, STATUS_LABEL } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';
import { notify } from '../notify';
import { askText } from '../dialog';

const TYPE_LABEL = { SUPPLEMENT: 'Bổ sung', TRANSFER: 'Điều chuyển', ADJUST: 'Điều chỉnh giảm' };

export default function Adjustments() {
  const { can } = useAuth();
  const [rows, setRows] = useState([]);
  const [params] = useSearchParams();
  const [open, setOpen] = useState(params.has('new') && can('budget_adjustment.create'));
  const close = useCallback(() => setOpen(false), []);
  // null: đang tải.
  const [lines, setLines] = useState(null);
  const [linesError, setLinesError] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [type, setType] = useState('SUPPLEMENT');
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState('');
  const canCreate = can('budget_adjustment.create');
  const [routeId, setRouteId] = useState(null);
  const closeRoute = useCallback(() => setRouteId(null), []);
  const sourceLineId = type === 'SUPPLEMENT' ? null : Number(source) || null;
  const targetLineId = type === 'ADJUST' ? null : Number(target) || null;
  const ready = amount > 0 && (type === 'SUPPLEMENT' || sourceLineId) && (type === 'ADJUST' || targetLineId);

  const load = useCallback(() => {
    api('/budget-adjustments').then(setRows).catch((e) => setError(e.message));
    if (!canCreate) return;
    setLinesError('');
    api('/budget-adjustments/lines').then(setLines).catch((e) => setLinesError(e.message));
  }, [canCreate]);
  useEffect(load, [load]);

  const label = (l) => `#${l.lineId} ${l.year} ${l.division} ${l.costCode}/${l.costCenter}${l.projectCode ? `/${l.projectCode}` : ''} ${l.expenseType} (còn ${money(l.remaining)})`;

  const create = async () => {
    setError('');
    setMsg('');
    try {
      const created = await api('/budget-adjustments', {
        method: 'POST',
        body: {
          type,
          sourceLineId,
          targetLineId,
          amount,
          reason,
        },
      });
      setMsg('Đã gửi đề nghị.');
      setReason('');
      setOpen(false);
      setRouteId(created.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const decide = async (id, decision) => {
    const comment = decision === 'REJECT' ? await askText('Lý do từ chối?') || '' : '';
    if (decision === 'REJECT' && !comment) { notify('Cần ghi lý do từ chối. Chưa thực hiện.'); return; }
    setError('');
    setMsg('');
    try {
      await api(`/budget-adjustments/${id}/decision`, { method: 'POST', body: { decision, comment: comment || null } });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const cancel = async (id) => {
    setError('');
    setMsg('');
    try {
      if (await cancelRecord('budget_adjustment', id)) load();
    } catch (e) {
      setError(e.message);
    }
  };

  const noLines = lines?.length === 0 ? 'Không có dòng ngân sách đang hiệu lực thuộc Phòng ban của bạn, nên chưa lập được đề nghị.' : '';

  // Điều chuyển: dòng đích phải cùng Phòng ban và cùng năm với dòng nguồn.
  const from = type === 'TRANSFER' ? lines?.find((l) => l.lineId === sourceLineId) : undefined;
  const select = (value, set, like) => (
    <select value={value} onChange={(e) => set(e.target.value)}>
      <option value="">-- chọn dòng --</option>
      {lines?.filter((l) => !like || (l.lineId !== like.lineId && l.year === like.year && l.division === like.division)).map((l) => <option key={l.lineId} value={l.lineId}>{label(l)}</option>)}
    </select>
  );

  const place = (id, division, code) => (id ? `#${id} ${division}/${code}` : '-');
  const columns = [
    { key: 'id', label: '#', num: true },
    { key: 'type', label: 'Loại', value: (a) => TYPE_LABEL[a.type] },
    { key: 'source', label: 'Nguồn', value: (a) => place(a.sourceLineId, a.sourceDivision, a.sourceCostCode) },
    { key: 'target', label: 'Đích', value: (a) => place(a.targetLineId, a.targetDivision, a.targetCostCode) },
    { key: 'amount', label: 'Số tiền (VND)', num: true, render: (a) => money(a.amount) },
    { key: 'reason', label: 'Lý do' },
    { key: 'createdByName', label: 'Người lập' },
    {
      key: 'status',
      label: 'Trạng thái',
      value: (a) => STATUS_LABEL[a.status],
      render: (a) => (
        <>
          <Badge status={a.status} />
          <small>{a.status === 'PENDING' ? a.flow[a.stepIndex]?.name : a.decisionComment}</small>
        </>
      ),
    },
  ];

  return (
    <>
      <PageHead title="Điều chỉnh, điều chuyển, bổ sung ngân sách">
        {canCreate && <button onClick={() => setOpen(true)}>+ Tạo đề nghị</button>}
      </PageHead>
      <Alerts error={open ? '' : error || linesError} msg={msg} />
      <Kpis items={[
        { label: 'Tổng số đề nghị', value: rows.length },
        { label: 'Chờ bạn duyệt', value: rows.filter((x) => x.canDecide).length },
        { label: 'Đang chờ duyệt', value: rows.filter((x) => x.status === 'PENDING').length },
        { label: 'Đã duyệt', value: rows.filter((x) => x.status === 'APPROVED').length },
        { label: 'Từ chối', value: rows.filter((x) => x.status === 'REJECTED').length },
      ]} />
      <DataTable
        columns={columns}
        rows={rows}
        exportName="dieu-chinh"
        empty="Chưa có đề nghị nào."
        actions={(a) => (
          <>
            <button className="outline" onClick={() => setRouteId(a.id)}>Lưu đồ</button>
            {a.canDecide && (
              <>
                <button onClick={() => void decide(a.id, 'APPROVE')}>Duyệt</button>
                <button className="danger" onClick={() => void decide(a.id, 'REJECT')}>Từ chối</button>
              </>
            )}
            {can('record.cancel') && a.status === 'PENDING' && <button className="danger" onClick={() => void cancel(a.id)}>Hủy</button>}
          </>
        )}
      />
      {open && (
        <Modal title="Tạo đề nghị" onClose={close}>
          <div className="form-grid">
            <label><span>Loại<Req /></span>
              <select required value={type} onChange={(e) => setType(e.target.value)}>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label><span>Số tiền (VND)<Req /></span><input required type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></label>
            {type !== 'SUPPLEMENT' && <label className="full"><span>Nguồn<Req /></span>{select(source, (v) => { setSource(v); setTarget(''); })}</label>}
            {type !== 'ADJUST' && <label className="full"><span>Đích<Req /></span>{select(target, setTarget, from)}</label>}
            <label className="full"><span>Lý do<Req /></span><input required value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            {ready && <div className="full"><FlowMap type="budget_adjustment" url="/budget-adjustments/route-preview" body={{ sourceLineId, targetLineId, amount }} /></div>}
            {noLines && <div className="full alert warn">{noLines}</div>}
            <div className="full"><Alerts error={error || linesError} /></div>
            <div className="full form-actions"><button type="button" disabled={!ready || !reason.trim()} data-why="Chọn dòng ngân sách, nhập số tiền và lý do." onClick={() => void create()}>Gửi đề nghị</button></div>
          </div>
        </Modal>
      )}
      {routeId && (
        <Modal title={`Đề nghị điều chỉnh #${routeId}`} onClose={closeRoute}>
          <FlowMap type="budget_adjustment" url={`/budget-adjustments/${routeId}/route`} />
        </Modal>
      )}
    </>
  );
}
