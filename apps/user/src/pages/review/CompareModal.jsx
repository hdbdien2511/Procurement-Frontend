import { useEffect, useState } from 'react';
import { readDocx, readDocxComments } from '../../readers';
import { Alerts, Modal, Skeleton } from '../../ui';
import { compareLines, toLines } from './docDiff';

const bytes = async (load) => new Blob([await load()]).arrayBuffer();

// side: 'before' chỉ hiện phần bị xóa, 'after' chỉ hiện phần được thêm.
export const Cell = ({ row, side }) => {
  const Mark = side === 'before' ? 'del' : 'ins';
  const own = side === 'before' ? 'del' : 'ins';
  if (row.type === 'same') return <div className="diff-cell">{row.text}</div>;
  if (row.type === 'edit') {
    return (
      <div className="diff-cell changed">
        {row.parts.map((p, i) => {
          if (p.type === 'same') return <span key={i}>{p.value}</span>;
          return p.type === own ? <Mark key={i}>{p.value}</Mark> : null;
        })}
      </div>
    );
  }
  return row.type === own ? <div className="diff-cell changed"><Mark>{row.text}</Mark></div> : <div className="diff-cell empty" />;
};

// Đọc và so hai bản. before, after: { id, load }. Chỉ tải tệp khi enabled.
export function useCompare(before, after, enabled = true) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    setResult(null);
    setError('');
    Promise.all([bytes(before.load), bytes(after.load)])
      .then(async ([a, b]) => {
        const [oldBlocks, newBlocks, comments] = await Promise.all([readDocx(a), readDocx(b), readDocxComments(b)]);
        if (live) setResult({ rows: compareLines(toLines(oldBlocks), toLines(newBlocks)), comments });
      })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [before.id, after.id, enabled]);

  return { result, error };
}

export function DiffResult({ before, after, result, error }) {
  const [onlyChanges, setOnlyChanges] = useState(true);
  const changed = result?.rows.filter((r) => r.type !== 'same') || [];
  return (
    <>
      <Alerts error={error} />
      {!result && !error && <Skeleton />}
      {result && (
        <>
          {result.comments.length > 0 && (
            <section className="diff-comments">
              <strong>{`Ghi chú trong bản so sánh (${result.comments.length})`}</strong>
              <ul>
                {result.comments.map((c, i) => (
                  <li key={i}>
                    <b>{c.author}</b>: {c.text}
                    {c.anchor && <small>{`Tại: “${c.anchor}”`}</small>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="row">
            <strong>{`${changed.length} đoạn thay đổi`}</strong>
            <span className="spacer" />
            <label><input type="checkbox" checked={onlyChanges} onChange={(e) => setOnlyChanges(e.target.checked)} /> Chỉ hiện đoạn thay đổi</label>
          </div>
          {!changed.length && <p>Nội dung chữ của hai bản giống nhau.</p>}
          <div className="diff-grid">
            <b>{before.label}</b>
            <b>{after.label}</b>
            {(onlyChanges ? changed : result.rows).map((row, i) => [
              <Cell key={`a${i}`} row={row} side="before" />,
              <Cell key={`b${i}`} row={row} side="after" />,
            ])}
          </div>
        </>
      )}
    </>
  );
}

// versions: [{ id, label, load }]. baseId, targetId: hai bản chọn sẵn.
export default function CompareModal({ versions, baseId, targetId, onClose }) {
  const [ids, setIds] = useState([baseId, targetId]);
  const [before, after] = ids.map((id) => versions.find((v) => v.id === id));
  const compared = useCompare(before, after);

  const pick = (index, label) => (
    <label>
      {label}
      <select value={ids[index]} onChange={(e) => setIds(ids.map((id, i) => (i === index ? Number(e.target.value) : id)))}>
        {versions.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
      </select>
    </label>
  );

  return (
    <Modal title="So sánh hai bản Word" wide onClose={onClose}>
      <div className="diff-pick">{pick(0, 'Bản gốc')}{pick(1, 'Bản so sánh')}</div>
      <p className="muted">So chữ trong thân văn bản; không so định dạng, đầu trang và chân trang.</p>
      <DiffResult before={before} after={after} {...compared} />
    </Modal>
  );
}
