import { useCallback, useEffect, useRef, useState } from 'react';
import { api, money } from '../../api';
import { useAuth } from '../../auth';
import { Icon } from '../../icons';
import { encodeFiles, saveFile } from '../../review';
import { dayTime } from './flow';

const CATEGORY = { TEMPLATE: 'Mẫu phát hành', EVIDENCE: 'Minh chứng' };
const size = (n) => `${money(Math.max(1, Math.round(n / 1024)))} KB`;

// Tệp của kỳ và của phiếu, giữ mọi phiên bản.
export default function BudgetFiles({ d, codes, editable, onError }) {
  const { can } = useAuth();
  const [files, setFiles] = useState([]);
  const [costCode, setCostCode] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);

  const load = useCallback(() => {
    api(`/budget-attachments?planId=${d.id}`).then(setFiles).catch((e) => onError(e.message));
  }, [d.id]);
  useEffect(load, [load]);

  const upload = async (list) => {
    if (!list.length) return;
    setBusy(true);
    onError('');
    try {
      await api('/budget-attachments', { method: 'POST', body: { category: 'EVIDENCE', planId: d.id, costCode: costCode || null, files: await encodeFiles(list) } });
      load();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h3>{`Minh chứng và mẫu của kỳ (${files.length})`}</h3>
      {editable && can('budget_plan.edit') && (
        <div className="head-actions">
          <select aria-label="Mã chi phí của tệp" value={costCode} onChange={(e) => setCostCode(e.target.value)}>
            <option value="">Cả phiếu</option>
            {codes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button type="button" className="outline" disabled={busy} data-why="Đang tải tệp lên." onClick={() => picker.current.click()}>
            <Icon name="upload" size={16} /> Đính minh chứng
          </button>
          <input ref={picker} type="file" multiple accept=".docx,.xlsx,.pdf,.msg" hidden onChange={(e) => { void upload([...e.target.files]); e.target.value = ''; }} />
        </div>
      )}
      <table>
        <thead><tr><th>Tệp</th><th>Loại</th><th>Mã chi phí</th><th className="num">Phiên bản</th><th>Người tải lên</th><th className="num">Dung lượng</th><th /></tr></thead>
        <tbody>
          {files.map((f) => (
            <tr key={f.id}>
              <td>{f.name}</td>
              <td>{CATEGORY[f.category] || f.category}</td>
              <td>{f.costCode || '-'}</td>
              <td className="num">{f.version}</td>
              <td>{f.uploadedByName}<br /><small className="muted">{dayTime(f.uploadedAt)}</small></td>
              <td className="num">{size(f.size)}</td>
              <td><button type="button" className="outline" onClick={() => saveFile(`/budget-attachments/${f.id}/download`).catch((e) => onError(e.message))}>Tải về</button></td>
            </tr>
          ))}
          {!files.length && <tr><td colSpan="7" className="empty">Chưa có tệp nào.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
