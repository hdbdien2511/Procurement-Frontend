import { useEffect, useState } from 'react';
import { readDocx, readMsg } from '../../readers';
import { Alerts, Modal, Skeleton } from '../../ui';
import { readXlsx } from '../../xlsx';
import { openInTab } from './openFile';

const MAX_ROWS = 500;
export const canPreview = (name) => /\.(pdf|docx|xlsx|msg)$/i.test(name);

const Table = ({ rows }) => (
  <div className="table-scroll">
    <table className="preview-table">
      <tbody>
        {rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className={typeof cell === 'number' ? 'num' : ''}>{typeof cell === 'number' ? cell.toLocaleString('vi-VN') : cell}</td>)}</tr>)}
      </tbody>
    </table>
  </div>
);

export function Content({ view, name }) {
  if (view.type === 'pdf') return <iframe className="pdf-full" src={`${view.url}#view=FitH`} title={name} />;
  if (view.type === 'docx') {
    return (
      <div className="doc-preview">
        {view.blocks.map((b, i) => (b.rows ? <Table key={i} rows={b.rows} /> : <p key={i}>{b.text}</p>))}
      </div>
    );
  }
  if (view.type === 'xlsx') {
    return (
      <>
        <small>Chỉ hiện sheet đầu tiên; ngày tháng có thể hiện dạng số. Tải về để xem đầy đủ.</small>
        <Table rows={view.rows.slice(0, MAX_ROWS)} />
        {view.rows.length > MAX_ROWS && <small>{`Đang hiện ${MAX_ROWS}/${view.rows.length} dòng.`}</small>}
      </>
    );
  }
  const m = view.mail;
  return (
    <div className="doc-preview">
      <h4>{m.subject}</h4>
      {[['Người gửi', m.from], ['Người nhận', m.to], ['Đồng gửi', m.cc], ['Ngày gửi', m.sentAt?.toLocaleString('vi-VN')], ['Tệp đính kèm', m.attachments.join(', ')]]
        .filter(([, v]) => v).map(([label, value]) => <div key={label} className="mail-row"><span>{label}</span><span>{value}</span></div>)}
      <div className="pre mail-body">{m.body}</div>
    </div>
  );
}

export async function readView(name, load) {
  const type = name.split('.').pop().toLowerCase();
  const buffer = await new Blob([await load()]).arrayBuffer();
  if (type === 'pdf') return { type, url: URL.createObjectURL(new Blob([buffer], { type: 'application/pdf' })) };
  if (type === 'docx') return { type, blocks: await readDocx(buffer) };
  if (type === 'xlsx') return { type, rows: await readXlsx(buffer) };
  return { type, mail: readMsg(buffer) };
}

// load: trả về Blob hoặc mảng byte của tệp.
export default function FilePreviewModal({ name, load, onDownload, onClose }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    let url = '';
    readView(name, load).then((v) => {
      url = v.url || '';
      if (live) setView(v);
      else if (url) URL.revokeObjectURL(url);
    }).catch((e) => { if (live) setError(e.message); });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
  return (
    <Modal title={name} wide onClose={onClose}>
      <div className="row">
        <span className="spacer" />
        {view?.type === 'pdf' && <button type="button" className="outline" onClick={() => void openInTab(load)}>Mở ở tab mới</button>}
        {onDownload && <button type="button" className="outline" onClick={onDownload}>Tải về</button>}
      </div>
      <Alerts error={error} />
      {!view && !error && <Skeleton />}
      {view && <Content view={view} name={name} />}
    </Modal>
  );
}
