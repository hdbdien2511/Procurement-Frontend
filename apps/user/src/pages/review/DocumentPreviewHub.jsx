import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../../icons';
import { checkFiles, fileSize } from '../../review';
import { Req } from '../../ui';
import FilePreviewModal, { canPreview } from '../plan/FilePreviewModal';
import { isPdfName, openInTab } from '../plan/openFile';
import { checklistState } from './checklist';

export default function DocumentPreviewHub({ docType, entries, linked, limits, onAdd, onReplace, onRemove, onKind, missingReason, onMissingReason }) {
  const [active, setActive] = useState(null);
  const [url, setUrl] = useState('');
  const [hint, setHint] = useState('');
  const [viewing, setViewing] = useState(null);
  const closeViewing = useCallback(() => setViewing(null), []);
  const [over, setOver] = useState(false);
  const shown = entries.find((e) => e.id === active) || entries[0];
  const file = shown?.file;

  useEffect(() => {
    if (!file || !isPdfName(file.name)) {
      setUrl('');
      return undefined;
    }
    const next = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  const accept = limits?.extensions.join(',');
  const items = checklistState(docType, entries, linked);
  const required = items.filter((i) => i.need > 0);
  const ready = required.filter((i) => i.done).length;
  const missing = required.filter((i) => !i.done);
  const problem = checkFiles(entries.map((e) => e.file), limits);

  return (
    <div>
      <section className="card">
        <h3>3. Chứng từ đính kèm<Req /></h3>
        <label
          className={`drop-area ${over ? 'over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const dropped = Array.from(e.dataTransfer.files);
            setHint(dropped.length ? '' : 'Trình duyệt không nhận được thư kéo thẳng từ Outlook. Hãy lưu thư thành tệp .msg rồi chọn hoặc kéo tệp đó vào đây.');
            onAdd(dropped);
          }}
        >
          <Icon name="upload" />
          <b>Kéo thả tệp vào đây hoặc bấm để chọn</b>
          {limits && <small>{`Nhận ${limits.extensions.join(', ')} · tối đa ${fileSize(limits.maxFileBytes)}/tệp, ${fileSize(limits.maxTotalBytes)}/lần gửi`}</small>}
          <input type="file" multiple hidden accept={accept} onChange={(e) => { onAdd(Array.from(e.target.files)); e.target.value = ''; }} />
        </label>
        {hint && <div className="alert warn">{hint}</div>}
        {problem && <div className="alert error" role="alert">{problem}</div>}
        {entries.map((entry) => (
          <div key={entry.id} className={`file-row ${entry === shown ? 'on' : ''}`}>
            <div>
              <button type="button" className="file-name" disabled={!canPreview(entry.file.name)} data-why="Loại tệp này không xem trước được." onClick={() => { setActive(entry.id); setViewing(entry.file); }}>{entry.file.name}</button>
              <small>{fileSize(entry.file.size)}</small>
              {items.length > 0 && (
                <select aria-label="Loại chứng từ" value={entry.kind} onChange={(e) => onKind(entry.id, e.target.value)}>
                  {items.map((i) => <option key={i.key} value={i.key}>{i.name}</option>)}
                </select>
              )}
            </div>
            <span className="row-actions">
              {canPreview(entry.file.name) && <button type="button" className="outline" onClick={() => { setActive(entry.id); setViewing(entry.file); }}>Xem</button>}
              <label className="btn outline">
                Thay thế
                <input type="file" hidden accept={accept} onChange={(e) => { if (e.target.files[0]) onReplace(entry.id, e.target.files[0]); e.target.value = ''; }} />
              </label>
              <button type="button" className="icon-btn" onClick={() => onRemove(entry.id)} aria-label="Bỏ tệp" title="Bỏ tệp"><Icon name="close" size={16} /></button>
            </span>
          </div>
        ))}
      </section>

      {file && (
        <section className="card">
          <div className="preview-head">
            <h3 title={file.name}>{file.name}</h3>
            {url && <button type="button" className="outline" onClick={() => void openInTab(async () => file)}>Mở ở tab mới</button>}
          </div>
          {url
            ? <iframe className="pdf-pane" src={url} title={file.name} />
            : <p className="muted">Bấm Xem để đọc nội dung tệp này.</p>}
        </section>
      )}

      <section className="card">
        <div className="preview-head">
          <h3>Điều kiện gửi</h3>
          {docType && <span className={`badge ${missing.length ? 'PENDING' : 'ACTIVE'}`}>{`${ready}/${required.length} tài liệu đã sẵn sàng`}</span>}
        </div>
        {!docType && <p className="muted">Chọn loại hồ sơ để hiện danh sách chứng từ cần nộp.</p>}
        <ul className="checklist">
          {items.map((i) => (
            <li key={i.key}>
              <span className={`badge ${i.done ? 'ACTIVE' : i.need ? 'PENDING' : 'DRAFT'}`}>{i.done ? 'Đủ' : i.need ? 'Thiếu' : 'Tùy chọn'}</span>
              <div>
                <b>{i.name}</b>
                {i.key === 'approval' && linked && <small>{`Đã lấy từ ${linked.code}`}</small>}
              </div>
            </li>
          ))}
        </ul>
        {missing.length > 0 && entries.length > 0 && (
          <label><span>Còn thiếu chứng từ, ghi lý do để vẫn gửi được<Req /></span><input value={missingReason} onChange={(e) => onMissingReason(e.target.value)} /></label>
        )}
      </section>
      {viewing && <FilePreviewModal name={viewing.name} load={async () => viewing} onClose={closeViewing} />}
    </div>
  );
}
