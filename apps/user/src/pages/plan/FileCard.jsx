import { Icon } from '../../icons';
import { isPdf } from './openFile';

const extension = (name) => name.split('.').pop().toLowerCase();

export default function FileCard({ name, meta, badges, onView, onDownload }) {
  const ext = extension(name);
  return (
    <div className="file-card">
      <span className={`file-type ${ext}`}><Icon name="file" size={26} />{ext.toUpperCase()}</span>
      <div>
        <b title={name}>{name}</b>
        {badges && <span className="file-badges">{badges}</span>}
        <small>{meta}</small>
        <span className="row-actions">
          {isPdf(name) && <button type="button" className="outline" onClick={onView} title="Mở ở tab mới">Xem</button>}
          <button type="button" className="outline" onClick={onDownload}>Tải về</button>
        </span>
      </div>
    </div>
  );
}
