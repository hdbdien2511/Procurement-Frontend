import MoneyInput from '../MoneyInput';
import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { Alerts, DataTable, PageHead, Req } from '../ui';

export default function Ledger() {
  const { can } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [lineId, setLineId] = useState('');
  const [amount, setAmount] = useState('');
  const [refId, setRefId] = useState('TEST-PR-001');
  const canTest = can('budget_ledger.post');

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
        body: { lineId: Number(lineId), amount: Number(amount), refType: 'TEST', refId },
      });
      setMsg(kind === 'reserve' ? 'Đã tạm giữ.' : 'Đã hoàn trả.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const columns = [
    { key: 'id', label: '#', num: true },
    { key: 'createdAt', label: 'Thời điểm', render: (e) => new Date(e.createdAt).toLocaleString('vi-VN') },
    { key: 'line', label: 'Dòng', value: (e) => `#${e.lineId} ${e.year} ${e.division} ${e.costCode}/${e.costCenter}` },
    { key: 'type', label: 'Loại' },
    { key: 'amount', label: 'Số tiền (VND)', num: true, render: (e) => money(e.amount) },
    { key: 'ref', label: 'Hồ sơ', value: (e) => `${e.refType || ''} ${e.refId || ''}` },
    { key: 'actorName', label: 'Người thực hiện' },
    { key: 'note', label: 'Ghi chú' },
  ];

  return (
    <>
      <PageHead title="Sổ biến động ngân sách" />
      <Alerts error={error} msg={msg} />

      {canTest && (
        <details className="card">
          <summary>Giả lập tạm giữ / hoàn trả (thay cho PR/PO, chỉ để kiểm thử AC-01, AC-07)</summary>
          <div className="row">
            <label><span>Mã dòng ngân sách<Req /></span><input required value={lineId} onChange={(e) => setLineId(e.target.value)} /></label>
            <label><span>Số tiền<Req /></span><MoneyInput required value={amount} onChange={setAmount} /></label>
            <label><span>Mã hồ sơ<Req /></span><input required value={refId} onChange={(e) => setRefId(e.target.value)} /></label>
            <button disabled={!lineId || !(Number(amount) > 0)} data-why="Chọn dòng ngân sách và nhập số tiền." onClick={() => void move('reserve')}>Tạm giữ</button>
            <button className="outline" disabled={!lineId || !(Number(amount) > 0)} data-why="Chọn dòng ngân sách và nhập số tiền." onClick={() => void move('release')}>Hoàn trả</button>
          </div>
        </details>
      )}

      <DataTable columns={columns} rows={rows} exportName="so-bien-dong" />
    </>
  );
}
