// Bổ sung giá trị, mã ngân sách cho hồ sơ còn thiếu (vào bằng email hoặc có từ trước).
import { useState } from 'react';
import { readAmount, showAmount } from '../../amount';
import { api } from '../../api';
import { useSubmit } from '../../review';
import { Alerts, Modal, Req } from '../../ui';

export default function FillValueModal({ item, onClose, onDone }) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(item.currency || 'VND');
  const [budgetCode, setBudgetCode] = useState('');
  const { busy, error, submit } = useSubmit();
  const gap = item.valueGap;
  const ready = (!gap.amount || Number(amount) > 0) && (!gap.budgetCode || budgetCode.trim());
  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    void submit(async () => {
      await api(`/review/cases/${item.id}/value`, { method: 'PUT', body: {
        ...(gap.amount ? { amount: Number(amount), currency } : {}),
        ...(gap.budgetCode ? { budgetCode: budgetCode.trim() } : {}),
      } });
      onDone('Đã bổ sung hồ sơ.');
    });
  };
  return (
    <Modal title="Bổ sung thông tin hồ sơ" onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        {gap.amount && (
          <>
            <label><span>Giá trị hồ sơ<Req /></span>
              <input inputMode="decimal" className="money" value={showAmount(amount)} onChange={(e) => {
                const next = readAmount(e.target.value, currency === 'VND' ? 0 : 2);
                if (next !== null) setAmount(next);
              }} />
            </label>
            <label>Tiền tệ
              <select value={currency} onChange={(e) => { setCurrency(e.target.value); setAmount(''); }}>
                {['VND', 'USD', 'HKD'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </>
        )}
        {gap.budgetCode && (
          <label className="full"><span>Mã ngân sách / chi phí (L8)<Req /></span><input list="fill-code-options" maxLength={50} value={budgetCode} onChange={(e) => setBudgetCode(e.target.value)} />
            <datalist id="fill-code-options">{gap.codes.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</datalist>
          </label>
        )}
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !ready} data-why="Nhập đủ các mục bắt buộc.">{busy ? 'Đang gửi...' : 'Bổ sung'}</button>
        </div>
      </form>
    </Modal>
  );
}
