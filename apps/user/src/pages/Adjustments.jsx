import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { Badge } from '../status';

const TYPE_LABEL = { SUPPLEMENT: 'Bổ sung', TRANSFER: 'Điều chuyển', ADJUST: 'Điều chỉnh giảm' };

export default function Adjustments() {
  const { hasRole } = useAuth();
  const [rows, setRows] = useState([]);
  const [lines, setLines] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [type, setType] = useState('SUPPLEMENT');
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState('');
  const canCreate = hasRole('REQUESTER', 'BUDGET_OWNER', 'FAD_BUDGET');

  const load = useCallback(() => {
    api('/budget-adjustments').then(setRows).catch((e) => setError(e.message));
    api('/budget-control').then((r) => setLines(r.rows)).catch(() => setLines([]));
  }, []);
  useEffect(load, [load]);

  const label = (l) => `#${l.lineId} ${l.year} ${l.division} ${l.costCode}/${l.costCenter} (còn ${money(l.remaining)})`;

  const create = async () => {
    setError('');
    setMsg('');
    try {
      await api('/budget-adjustments', {
        method: 'POST',
        body: {
          type,
          sourceLineId: type === 'SUPPLEMENT' ? null : Number(source) || null,
          targetLineId: type === 'ADJUST' ? null : Number(target) || null,
          amount,
          reason,
        },
      });
      setMsg('Đã gửi đề nghị.');
      setReason('');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const decide = async (id, decision) => {
    const comment = decision === 'REJECT' ? window.prompt('Lý do từ chối?') || '' : '';
    if (decision === 'REJECT' && !comment) return;
    setError('');
    setMsg('');
    try {
      await api(`/budget-adjustments/${id}/decision`, { method: 'POST', body: { decision, comment: comment || null } });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const select = (value, set) => (
    <select value={value} onChange={(e) => set(e.target.value)}>
      <option value="">-- chọn dòng --</option>
      {lines.map((l) => <option key={l.lineId} value={l.lineId}>{label(l)}</option>)}
    </select>
  );

  return (
    <>
      <h2>Điều chỉnh / điều chuyển / bổ sung ngân sách</h2>
      {error && <div className="error">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      {canCreate && (
        <div className="card">
          <div className="row">
            <label>Loại
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {type !== 'SUPPLEMENT' && <label>Nguồn{select(source, setSource)}</label>}
            {type !== 'ADJUST' && <label>Đích{select(target, setTarget)}</label>}
            <label>Số tiền<input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></label>
            <label style={{ flex: 1 }}>Lý do (bắt buộc)<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            <button disabled={!amount || !reason.trim()} onClick={() => void create()}>Gửi đề nghị</button>
          </div>
          <p className="muted">Danh sách dòng lấy từ ngân sách đang hiệu lực mà bạn có quyền xem (Budget Control).</p>
        </div>
      )}

      <table>
        <thead>
          <tr><th>#</th><th>Loại</th><th>Nguồn</th><th>Đích</th><th className="num">Số tiền</th><th>Lý do</th><th>Người lập</th><th>Trạng thái</th><th /></tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td>{a.id}</td><td>{TYPE_LABEL[a.type]}</td>
              <td>{a.sourceLineId ? `#${a.sourceLineId} ${a.sourceDivision}/${a.sourceCostCode}` : '-'}</td>
              <td>{a.targetLineId ? `#${a.targetLineId} ${a.targetDivision}/${a.targetCostCode}` : '-'}</td>
              <td className="num">{money(a.amount)}</td><td>{a.reason}</td><td>{a.createdByName}</td>
              <td><Badge status={a.status} />{a.status === 'PENDING' && <small>{a.flow[a.stepIndex]?.name}</small>}{a.decisionComment ? ` - ${a.decisionComment}` : ''}</td>
              <td>
                {a.canDecide && (
                  <>
                    <button onClick={() => void decide(a.id, 'APPROVE')}>Duyệt</button>{' '}
                    <button className="danger" onClick={() => void decide(a.id, 'REJECT')}>Từ chối</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={9} className="muted">Chưa có đề nghị nào.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
