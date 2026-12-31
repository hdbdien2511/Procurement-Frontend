import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { Icon } from '../../icons';
import { encodeFiles, saveFile } from '../../review';
import { Alerts, Modal, Skeleton } from '../../ui';
import { dayTime } from './flow';

// Mẫu và hướng dẫn FAD phát hành cùng kỳ. Người lập thấy trong phiếu; tải lại cùng tên tạo phiên bản mới.
export default function CycleFiles({ cycle, onClose }) {
  const [files, setFiles] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);

  const load = useCallback(() => {
    api(`/budget-attachments?year=${cycle.year}`).then(setFiles).catch((e) => setError(e.message));
  }, [cycle.year]);
  useEffect(load, [load]);

  const upload = async (list) => {
    if (!list.length) return;
    setBusy(true);
    setError('');
    try {
      await api('/budget-attachments', { method: 'POST', body: { category: 'TEMPLATE', year: cycle.year, note: note || null, files: await encodeFiles(list) } });
      setNote('');
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Mẫu và hướng dẫn kỳ ${cycle.year}`} wide onClose={onClose}>
      <Alerts error={error} />
      {cycle.status !== 'CLOSED' && (
        <div className="head-actions">
          <input aria-label="Ghi chú cho tệp" placeholder="Ghi chú cho tệp" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" disabled={busy} data-why="Đang tải tệp lên." onClick={() => picker.current.click()}>
            <Icon name="upload" size={16} /> Đính tài liệu
          </button>
          <input ref={picker} type="file" multiple accept=".docx,.xlsx,.pdf,.msg" hidden onChange={(e) => { void upload([...e.target.files]); e.target.value = ''; }} />
        </div>
      )}
      {!files ? <Skeleton /> : (
        <table>
          <thead><tr><th>Tệp</th><th className="num">Phiên bản</th><th>Ghi chú</th><th>Người tải lên</th><th /></tr></thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.id}>
                <td>{f.name}</td>
                <td className="num">{f.version}</td>
                <td>{f.note || '-'}</td>
                <td>{f.uploadedByName}<br /><small className="muted">{dayTime(f.uploadedAt)}</small></td>
                <td><button type="button" className="outline" onClick={() => saveFile(`/budget-attachments/${f.id}/download`).catch((e) => setError(e.message))}>Tải về</button></td>
              </tr>
            ))}
            {!files.length && <tr><td colSpan="5" className="empty">Chưa có tệp nào.</td></tr>}
          </tbody>
        </table>
      )}
    </Modal>
  );
}
