import { useEffect, useState } from 'react';
import { api } from '../../api';
import { Alerts, Modal, Skeleton } from '../../ui';
import { Cell } from './CompareModal';

export const Flags = ({ flags }) => flags.map((f) => <span key={f} className="badge PENDING">{f}</span>);

function ChangesModal({ item, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/review/cases/${item.caseId}/changes`).then(setData).catch((e) => setError(e.message));
  }, [item.caseId]);
  return (
    <Modal title="Thay đổi so với bản trước" wide onClose={onClose}>
      <Alerts error={error} />
      {!data && !error && <Skeleton />}
      {data && (
        <>
          {data.flags.length > 0 && <p><b>Cần chú ý:</b> <Flags flags={data.flags} /></p>}
          <p className="muted">So chữ trong thân văn bản; không so định dạng, đầu trang và chân trang.</p>
          {data.total > data.rows.length && <p>{`Hiện ${data.rows.length} trong ${data.total} đoạn thay đổi. Mở hồ sơ để xem đủ.`}</p>}
          <div className="diff-grid">
            <b>{data.before}</b>
            <b>{data.after}</b>
            {data.rows.map((row, i) => [
              <Cell key={`a${i}`} row={row} side="before" />,
              <Cell key={`b${i}`} row={row} side="after" />,
            ])}
          </div>
        </>
      )}
    </Modal>
  );
}

// Cột "Thay đổi" cho danh sách hồ sơ. Trả về cột và cửa sổ xem.
export function useChangeColumn(rows) {
  const [byId, setById] = useState({});
  const [viewing, setViewing] = useState(null);
  const ids = rows.map((r) => r.id).join(',');
  useEffect(() => {
    let live = true;
    const all = ids ? ids.split(',') : [];
    (async () => {
      // Máy chủ nhận tối đa 50 hồ sơ một lần.
      for (let i = 0; i < all.length && live; i += 50) {
        const list = await api(`/review/changes?ids=${all.slice(i, i + 50).join(',')}`);
        if (live) setById((old) => ({ ...old, ...Object.fromEntries(list.map((x) => [x.caseId, x])) }));
      }
    })().catch(() => {});
    return () => { live = false; };
  }, [ids]);
  const column = {
    key: 'changes',
    label: 'Thay đổi',
    value: (r) => byId[r.id]?.total ?? '',
    render: (r) => {
      const x = byId[r.id];
      if (!x) return <span className="muted">-</span>;
      return (
        <>
          <button type="button" className="more" onClick={() => setViewing(x)}>{`${x.total} đoạn thay đổi`}</button>
          <div className="file-badges"><Flags flags={x.flags} /></div>
        </>
      );
    },
  };
  return { column, modal: viewing && <ChangesModal item={viewing} onClose={() => setViewing(null)} /> };
}
