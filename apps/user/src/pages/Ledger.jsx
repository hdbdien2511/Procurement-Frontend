import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api';
import { useAuth } from '../auth';

export default function Ledger() {
  const { hasRole } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [lineId, setLineId] = useState('');
  const [amount, setAmount] = useState(0);
  const [refId, setRefId] = useState('TEST-PR-001');
  const canTest = hasRole('FAD_BUDGET');

  const load = useCallback(() => {
    api('/budget-ledger').then(setRows).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const move = async (kind) => {
    setError('');
    setMsg('');
    try {
      await api(`/budget-ledger/${kind}`, {
        method: 'POST',
        body: { lineId: Number(lineId), amount, refType: 'TEST', refId },
      });
      setMsg(kind === 'reserve' ? 'Đã tạm giữ.' : 'Đã hoàn trả.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>Sổ biến động ngân sách</h2>
      {error && <div className="error">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      {canTest && (
        <div className="card">
          <strong>Giả lập tạm giữ / hoàn trả (thay cho PR/PO, chỉ để kiểm thử AC-01, AC-07)</strong>
          <div className="row" style={{ marginTop: 8 }}>
            <label>Mã dòng ngân sách<input value={lineId} onChange={(e) => setLineId(e.target.value)} /></label>
            <label>Số tiền<input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></label>
            <label>Mã hồ sơ<input value={refId} onChange={(e) => setRefId(e.target.value)} /></label>
            <button disabled={!lineId || !amount} onClick={() => void move('reserve')}>Tạm giữ</button>
            <button className="secondary" disabled={!lineId || !amount} onClick={() => void move('release')}>Hoàn trả</button>
          </div>
        </div>
      )}

      <table>
        <thead>
          <tr><th>#</th><th>Thời điểm</th><th>Dòng</th><th>Loại</th><th className="num">Số tiền</th><th>Hồ sơ</th><th>Người thực hiện</th><th>Ghi chú</th></tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id}>
              <td>{e.id}</td><td>{new Date(e.createdAt).toLocaleString('vi-VN')}</td>
              <td>#{e.lineId} {e.year} {e.division} {e.costCode}/{e.costCenter}</td>
              <td>{e.type}</td><td className="num">{money(e.amount)}</td>
              <td>{e.refType} {e.refId}</td><td>{e.actorName}</td><td>{e.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
