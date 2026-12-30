import { useCallback, useState } from 'react';
import { Icon } from '../../icons';
import FilePreviewModal, { canPreview } from './FilePreviewModal';

const extension = (name) => name.split('.').pop().toLowerCase();
const flatten = (folders) => folders.flatMap((f) => [f, ...(f.children || [])]);

// files: { id, name, info, by, badges, warn, load, onDownload }. folders: { key, label, match, warn, children }.
export default function DocumentBox({ title, files, folders = [], onAdd }) {
  const [active, setActive] = useState('all');
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState(null);
  const close = useCallback(() => setViewing(null), []);
  const tree = [
    { key: 'all', label: 'Tất cả chứng từ', match: () => true },
    ...(files.some((f) => f.warn) ? [{ key: 'warn', label: 'Cảnh báo mã độc', warn: true, match: (f) => f.warn }] : []),
    ...folders,
  ];
  const folder = flatten(tree).find((f) => f.key === active) || tree[0];
  const needle = query.trim().toLowerCase();
  const shown = files.filter((f) => folder.match(f) && f.name.toLowerCase().includes(needle));

  const node = (f, child) => (
    <button key={f.key} type="button" className={`folder ${child ? 'child' : ''} ${f.warn ? 'warn' : ''}`} aria-pressed={folder.key === f.key} onClick={() => setActive(f.key)}>
      <Icon name={f.warn ? 'alert' : 'folder'} size={16} />
      <span>{f.label}</span>
      <span className="folder-count">{`(${files.filter(f.match).length})`}</span>
    </button>
  );

  return (
    <section className="card">
      <div className="docbox-head">
        <h3>{title}</h3>
        <label className="docbox-search">
          <Icon name="search" size={16} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm kiếm tài liệu..." aria-label="Tìm kiếm tài liệu..." />
        </label>
        {onAdd && <button type="button" onClick={onAdd}><Icon name="plus" size={16} />Thêm tài liệu</button>}
      </div>
      <div className="docbox">
        <nav className="docbox-tree" aria-label="Thư mục tài liệu">
          {tree.map((f) => [node(f), ...(f.children || []).map((c) => node(c, true))])}
        </nav>
        <ul className="docbox-list">
          {!shown.length && <li className="docbox-empty">{files.length ? 'Không có tài liệu phù hợp.' : 'Chưa có tài liệu.'}</li>}
          {shown.map((f) => {
            const ext = extension(f.name);
            const viewable = canPreview(f.name);
            return (
              <li key={f.id} className="doc-row">
                <span className={`file-type ${ext}`}><Icon name="file" size={24} />{ext.toUpperCase()}</span>
                <div className="doc-name">
                  <button type="button" className="file-name" title={f.name} disabled={!viewable} onClick={() => setViewing(f)}>{f.name}</button>
                  <small>{f.info}</small>
                </div>
                <div className="doc-meta">
                  <small>{f.by}</small>
                  {f.badges && <span className="file-badges">{f.badges}</span>}
                </div>
                <span className="doc-actions">
                  {viewable && <button type="button" className="outline" onClick={() => setViewing(f)}><Icon name="eye" size={16} />Xem nhanh</button>}
                  <button type="button" className="outline" onClick={f.onDownload}><Icon name="download" size={16} />Tải về</button>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {viewing && <FilePreviewModal name={viewing.name} load={viewing.load} onDownload={viewing.onDownload} onClose={close} />}
    </section>
  );
}
