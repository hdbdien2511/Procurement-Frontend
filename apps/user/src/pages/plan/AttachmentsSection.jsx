import { saveFile } from '../../review';
import DocumentBox from './DocumentBox';
import { dayTime } from './flow';
import { serverFile } from './openFile';

const size = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function AttachmentsSection({ planId, files, onDropFiles, onError }) {
  const path = (f) => `/budget-plans/${planId}/signed-files/${f.id}`;
  const rows = files.map((f) => ({
    id: f.id,
    name: f.name,
    info: size(f.size),
    by: `${f.uploadedByName} (${dayTime(f.createdAt)})`,
    load: serverFile(path(f)),
    onDownload: () => saveFile(path(f)).catch((e) => onError(e.message)),
  }));
  return <DocumentBox title={`Tài liệu và bằng chứng đính kèm (${files.length} tệp)`} files={rows} onDropFiles={onDropFiles} />;
}
