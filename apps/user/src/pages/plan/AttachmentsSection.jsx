import { api } from '../../api';
import { Icon } from '../../icons';
import { saveFile } from '../../review';
import { dayTime } from './flow';

const size = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const ext = (name) => name.split('.').pop().toUpperCase();

export default function AttachmentsSection({ planId, files, onError }) {
  const path = (f) => `/budget-plans/${planId}/signed-files/${f.id}`;
  const view = async (f) => {
    // Mở cửa sổ ngay khi bấm để trình duyệt không chặn.
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const data = await api(path(f));
      const bytes = Uint8Array.from(atob(data.contentBase64), (ch) => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      if (win) win.location = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      win?.close();
      onError(e.message);
    }
  };
  return (
    <section className="card">
      <h3>Tài liệu và bằng chứng đính kèm</h3>
      {!files.length && <p className="muted">Chưa có tệp đính kèm.</p>}
      <div className="file-chips">
        {files.map((f) => (
          <div key={f.id} className="file-chip">
            <span className="file-type"><Icon name="file" size={18} />{ext(f.name)}</span>
            <div><b title={f.name}>{f.name}</b><small>{`${size(f.size)} · ${f.uploadedByName} · ${dayTime(f.createdAt)}`}</small></div>
            {ext(f.name) === 'PDF' && <button type="button" className="outline" onClick={() => void view(f)}>Xem</button>}
            <button type="button" className="outline" onClick={() => saveFile(path(f)).catch((e) => onError(e.message))}>
              <Icon name="download" size={16} /> Tải về
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
