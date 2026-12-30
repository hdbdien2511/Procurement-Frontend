import { useEffect, useState } from 'react';
import { readDocx } from '../../readers';
import { Alerts, Modal, Skeleton } from '../../ui';
import { compareLines, toLines } from './docDiff';

const lines = async (load) => toLines(await readDocx(await new Blob([await load()]).arrayBuffer()));

const Row = ({ row }) => {
  if (row.type === 'same') return <p>{row.text}</p>;
  if (row.type === 'ins') return <p className="diff-row"><ins>{row.text}</ins></p>;
  if (row.type === 'del') return <p className="diff-row"><del>{row.text}</del></p>;
  return (
    <p className="diff-row">
      {row.parts.map((p, i) => {
        if (p.type === 'ins') return <ins key={i}>{p.value}</ins>;
        if (p.type === 'del') return <del key={i}>{p.value}</del>;
        return <span key={i}>{p.value}</span>;
      })}
    </p>
  );
};

// before, after: { label, load }.
export default function CompareModal({ name, before, after, onClose }) {
  const [rows, setRows] = useState(null);
  const [onlyChanges, setOnlyChanges] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    Promise.all([lines(before.load), lines(after.load)])
      .then(([a, b]) => { if (live) setRows(compareLines(a, b)); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, []);
  const changed = rows?.filter((r) => r.type !== 'same') || [];
  return (
    <Modal title={`So sánh: ${name}`} wide onClose={onClose}>
      <p className="muted">{`${before.label} → ${after.label}. Chỉ so chữ, không so định dạng và ghi chú (comment).`}</p>
      <Alerts error={error} />
      {!rows && !error && <Skeleton />}
      {rows && (
        <>
          <div className="row">
            <strong>{`${changed.length} đoạn thay đổi`}</strong>
            <span className="spacer" />
            <label><input type="checkbox" checked={onlyChanges} onChange={(e) => setOnlyChanges(e.target.checked)} /> Chỉ hiện đoạn thay đổi</label>
          </div>
          <div className="doc-preview diff">
            {!changed.length && <p>Nội dung chữ của hai bản giống nhau.</p>}
            {(onlyChanges ? changed : rows).map((row, i) => <Row key={i} row={row} />)}
          </div>
        </>
      )}
    </Modal>
  );
}
