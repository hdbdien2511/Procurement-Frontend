import { useEffect, useState } from 'react';
import { api } from '../../api';
import { Flags } from './Changes';
import { DiffResult, useCompare } from './CompareModal';
import { baseOf } from './docDiff';

// Bản Word mới nhất theo từng tên tệp và loại, kèm bản được so.
function pairs(files) {
  const latest = new Map();
  for (const f of [...files].sort((a, b) => a.id - b.id)) latest.set(`${f.kind}:${f.name.toLowerCase()}`, f);
  return [...latest.values()]
    .sort((a, b) => b.id - a.id)
    .map((target) => ({ target, base: baseOf(files, target) }))
    .filter((p) => p.base);
}

// Chỉ tải tệp khi dòng được mở lần đầu: mỗi lần tải đều ghi nhật ký.
function Pair({ before, after, first, onFull }) {
  const [opened, setOpened] = useState(first);
  const compared = useCompare(before, after, opened);
  return (
    <details open={first} onToggle={(e) => { if (e.currentTarget.open) setOpened(true); }}>
      <summary>{`${after.label} so với ${before.label}`}</summary>
      {opened && (
        <>
          <DiffResult before={before} after={after} {...compared} />
          <button type="button" className="outline" onClick={onFull}>Chọn bản khác để so</button>
        </>
      )}
    </details>
  );
}

// version(file) trả về { id, label, load }.
export default function AutoCompare({ caseId, files, version, onFull }) {
  const list = pairs(files);
  const [flags, setFlags] = useState([]);
  const newest = list[0]?.target.id;
  useEffect(() => {
    if (newest) api(`/review/changes?ids=${caseId}`).then((r) => setFlags(r[0]?.flags || [])).catch(() => {});
  }, [caseId, newest]);
  if (!list.length) return null;
  return (
    <section className="card">
      <h3>Thay đổi giữa các phiên bản</h3>
      {flags.length > 0 && <p><b>Cần chú ý:</b> <Flags flags={flags} /></p>}
      <p className="muted">So chữ trong thân văn bản; không so định dạng, đầu trang và chân trang.</p>
      {list.map(({ base, target }, i) => (
        <Pair key={`${base.id}-${target.id}`} before={version(base)} after={version(target)} first={i === 0}
          onFull={() => onFull({ baseId: base.id, targetId: target.id })} />
      ))}
    </section>
  );
}
