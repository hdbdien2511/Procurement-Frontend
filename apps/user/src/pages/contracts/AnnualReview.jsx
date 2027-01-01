// FAD, Pháp chế ghi kết quả rà soát hàng năm của hợp đồng tự gia hạn.
import { useState } from 'react';
import { api } from '../../api';
import { useSubmit } from '../../review';
import { Alerts, Modal, Req } from '../../ui';

export const SIDE_NAME = { FAD: 'FAD', LEGAL: 'Pháp chế' };
export const DECISION = { KEEP: 'Tiếp tục gia hạn', RENEGOTIATE: 'Đàm phán lại', TERMINATE: 'Không gia hạn' };

export default function AnnualReview({ contract, sides, onClose, onDone }) {
  const [side, setSide] = useState(sides.find((s) => !contract.review.sides[s]) || sides[0]);
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, submit } = useSubmit();
  const ready = decision && (decision === 'KEEP' || note.trim());

  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      await api(`/contracts/${contract.id}/annual-review`, { method: 'POST', body: { side, decision, note } });
      onDone();
    });
  };

  return (
    <Modal title={`Rà soát tự gia hạn ${contract.number}`} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        {contract.renewalClause && <p className="full muted">{contract.renewalClause}</p>}
        <label>Bên rà soát
          <select value={side} onChange={(e) => setSide(e.target.value)}>
            {sides.map((s) => <option key={s} value={s}>{SIDE_NAME[s]}</option>)}
          </select>
        </label>
        <label><span>Kết quả<Req /></span>
          <select value={decision} onChange={(e) => setDecision(e.target.value)}>
            <option value="">-- chọn --</option>
            {Object.entries(DECISION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="full">Lý do, đề xuất<textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !ready} data-why="Chọn kết quả; đàm phán lại hoặc không gia hạn thì nhập lý do.">{busy ? 'Đang lưu...' : 'Lưu kết quả rà soát'}</button>
        </div>
      </form>
    </Modal>
  );
}
