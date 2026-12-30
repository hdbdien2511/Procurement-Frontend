import { useCallback, useState } from 'react';
import { Icon } from '../../icons';
import FilePreviewModal, { canPreview } from './FilePreviewModal';

const extension = (name) => name.split('.').pop().toLowerCase();

export default function FileCard({ name, meta, badges, load, onDownload }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ext = extension(name);
  const viewable = canPreview(name);
  return (
    <div className="file-card">
      <button type="button" className={`file-type ${ext}`} disabled={!viewable} onClick={() => setOpen(true)} aria-label="Xem" title="Xem">
        <Icon name="file" size={26} />{ext.toUpperCase()}
      </button>
      <div>
        <button type="button" className="file-name" title={name} disabled={!viewable} onClick={() => setOpen(true)}>{name}</button>
        {badges && <span className="file-badges">{badges}</span>}
        <small>{meta}</small>
        <span className="row-actions">
          {viewable && <button type="button" className="outline" onClick={() => setOpen(true)}>Xem</button>}
          <button type="button" className="outline" onClick={onDownload}>Tải về</button>
        </span>
      </div>
      {open && <FilePreviewModal name={name} load={load} onDownload={onDownload} onClose={close} />}
    </div>
  );
}
