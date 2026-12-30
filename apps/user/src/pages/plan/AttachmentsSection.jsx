import { saveFile } from '../../review';
import FileCard from './FileCard';
import { dayTime } from './flow';
import { openInTab, serverFile } from './openFile';

const size = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function AttachmentsSection({ planId, files, onError }) {
  const path = (f) => `/budget-plans/${planId}/signed-files/${f.id}`;
  return (
    <section className="card">
      <h3>{`Tài liệu và bằng chứng đính kèm (${files.length} tệp)`}</h3>
      {!files.length && <p className="muted">Chưa có tệp đính kèm.</p>}
      <div className="file-cards">
        {files.map((f) => (
          <FileCard
            key={f.id}
            name={f.name}
            meta={`${size(f.size)} · ${f.uploadedByName} · ${dayTime(f.createdAt)}`}
            onView={() => openInTab(serverFile(path(f))).catch((e) => onError(e.message))}
            onDownload={() => saveFile(path(f)).catch((e) => onError(e.message))}
          />
        ))}
      </div>
    </section>
  );
}
