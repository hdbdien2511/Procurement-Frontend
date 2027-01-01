import { useCallback, useEffect, useRef, useState } from 'react';
import { api, money } from '../../api';
import { useAuth } from '../../auth';
import { Icon } from '../../icons';
import { encodeFiles, saveFile } from '../../review';
import DocumentBox from './DocumentBox';
import { dayTime } from './flow';
import { serverFile } from './openFile';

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

  const canUpload = editable && can('budget_plan.edit');
  // Xếp theo loại để các tệp cùng nhóm nằm liền nhau.
  const rows = [...files].sort((a, b) => a.category.localeCompare(b.category)).map((f) => {
    const url = `/budget-attachments/${f.id}/download`;
    return {
      id: f.id,
      name: f.name,
      group: CATEGORY[f.category] || f.category,
      info: <>{size(f.size)} · {`v${f.version}`} · {f.costCode || 'Cả phiếu'}</>,
      by: <>{f.uploadedByName} · {dayTime(f.uploadedAt)}</>,
      load: serverFile(url),
      onDownload: () => saveFile(url).catch((e) => onError(e.message)),
    };
  });

  return (
    <DocumentBox title={`Minh chứng và mẫu của kỳ (${files.length})`} files={rows} onDropFiles={canUpload ? upload : null}>
      {canUpload && (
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
    </DocumentBox>
  );
}
