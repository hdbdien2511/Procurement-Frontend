import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { Alerts } from '../../ui';

const WHAT = {
  FORBID: 'Cụm thường bị bỏ khi rà soát',
  REQUIRE: 'Cụm thường được thêm khi rà soát',
  NOISY: 'Quy tắc hay được chấp nhận khi ký, nên xem lại',
};

// Đề xuất rút từ hợp đồng đã ký; chỉ thành quy tắc khi người điều phối lưu.
export default function RuleSuggestions({ version, onUse }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api('/review/rule-suggestions').then(setList).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load, version]);
  const dismiss = (key) => {
    api('/review/rule-suggestions/dismiss', { method: 'POST', body: { key } }).then(load).catch((e) => setError(e.message));
  };
  return (
    <section className="card">
      <h3>Đề xuất từ các lần rà soát</h3>
      <Alerts error={error} />
      {list && !list.length && <p className="muted">Chưa có đề xuất. Cần ít nhất 2 hợp đồng đã ký có cùng một thay đổi.</p>}
      <ul className="rule-list">
        {(list || []).map((s) => (
          <li key={s.key}>
            <span className="badge NEW">{`${s.cases} hợp đồng`}</span> <span>{WHAT[s.type]}</span>: <b>{s.type === 'NOISY' ? `${s.code} ${s.phrase}` : `“${s.phrase}”`}</b>
            {s.example && <div className="muted">{s.example}</div>}
            <div className="row-actions">
              <button type="button" className="outline" onClick={() => onUse(s)}>{s.type === 'NOISY' ? 'Sửa quy tắc' : 'Tạo quy tắc'}</button>
              <button type="button" className="outline" onClick={() => dismiss(s.key)}>Bỏ qua</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
