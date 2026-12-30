import { Fragment, useCallback, useState } from 'react';
import { Icon } from '../../icons';
import { Alerts } from '../../ui';
import FilePreviewModal, { canPreview } from './FilePreviewModal';
import { openPreviewTab } from './openPreview';

const extension = (name) => name.split('.').pop().toLowerCase();
const hasFiles = (e) => e.dataTransfer.types.includes('Files');

// files: { id, name, info, by, badges, load, onDownload, onRemove, onEditWord, onCompare, group, move: { label, run } }.
// Các tệp cùng group nằm liền nhau, có dòng tiêu đề nhóm.
// onDropFiles: bỏ trống khi người dùng không được thêm tệp.
export default function DocumentBox({ title, files, onAdd, onDropFiles }) {
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const close = useCallback(() => setViewing(null), []);
  const needle = query.trim().toLowerCase();
  const shown = files.filter((f) => f.name.toLowerCase().includes(needle));

  const over = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    setDragging(true);
  };
  const leave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
  };
  const drop = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (!onDropFiles) setError('Bạn không thêm được tệp ở trạng thái này.');
    else if (dropped.length) {
      setError('');
      onDropFiles(dropped);
    }
  };

  return (
    <section className={`card docbox-card ${dragging ? 'dragging' : ''}`} onDragOver={over} onDragLeave={leave} onDrop={drop}>
      <div className="docbox-head">
        <h3>{title}</h3>
        <label className="docbox-search">
          <Icon name="search" size={16} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm kiếm tài liệu..." aria-label="Tìm kiếm tài liệu..." />
        </label>
        {onAdd && <button type="button" onClick={onAdd}><Icon name="plus" size={16} />Thêm tài liệu</button>}
      </div>
      <Alerts error={error} />
      {onDropFiles && <p className="docbox-hint"><Icon name="upload" size={16} /><span>Kéo thả tệp vào khung này để tải lên.</span></p>}
      <ul className="docbox-list">
        {!shown.length && <li className="docbox-empty">{files.length ? 'Không có tài liệu phù hợp.' : 'Chưa có tài liệu.'}</li>}
        {shown.map((f, index) => {
          const ext = extension(f.name);
          const viewable = canPreview(f.name);
          return (
            <Fragment key={f.id}>
            {f.group && f.group !== shown[index - 1]?.group && <li className="doc-group">{f.group}</li>}
            <li className="doc-row">
              <span className={`file-type ${ext}`}><Icon name="file" size={24} />{ext.toUpperCase()}</span>
              <div className="doc-name">
                <button type="button" className="file-name" title={f.name} disabled={!viewable} data-why="Loại tệp này không xem trước được. Hãy tải về." onClick={() => setViewing(f)}>{f.name}</button>
                <small>{f.info}</small>
              </div>
              <div className="doc-meta">
                <small>{f.by}</small>
                {f.badges && <span className="file-badges">{f.badges}</span>}
              </div>
              <span className="doc-actions">
                {viewable && <button type="button" className="outline" onClick={() => setViewing(f)}><Icon name="eye" size={16} />Xem nhanh</button>}
                {viewable && <button type="button" className="outline" onClick={() => openPreviewTab(f.name, f.load).catch((e) => setError(e.message))}><Icon name="external" size={16} />Mở tab mới</button>}
                {f.onEditWord && (
                  <button type="button" className="outline" onClick={f.onEditWord}><Icon name="pencil" size={16} />{ext === 'xlsx' ? 'Sửa bằng Excel' : 'Sửa bằng Word'}</button>
                )}
                {f.onCompare && <button type="button" className="outline" onClick={f.onCompare}><Icon name="swap" size={16} />So sánh</button>}
                <button type="button" className="outline" onClick={f.onDownload}><Icon name="download" size={16} />Tải về</button>
                {f.move && <button type="button" className="outline" onClick={f.move.run}><Icon name="swap" size={16} />{f.move.label}</button>}
                {f.onRemove && <button type="button" className="danger" onClick={f.onRemove}><Icon name="trash" size={16} />Xóa</button>}
              </span>
            </li>
            </Fragment>
          );
        })}
      </ul>
      {viewing && <FilePreviewModal name={viewing.name} load={viewing.load} onDownload={viewing.onDownload} onClose={close} />}
    </section>
  );
}
