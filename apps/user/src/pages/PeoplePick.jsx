// Chọn một hoặc nhiều người. Không chọn ai thì dùng mặc định của bước.
import { useState } from 'react';

export default function PeoplePick({ label, value, people, empty, onChange }) {
  const [query, setQuery] = useState('');
  const chosen = new Set(value);
  const flip = (id) => onChange(chosen.has(id) ? value.filter((x) => x !== id) : [...value, id]);
  const shown = people.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const gone = value.filter((id) => !people.some((p) => p.id === id));
  return (
    <fieldset className="full people-pick">
      <legend>{label}</legend>
      <div className="people-pick-bar">
        <span className="muted">{value.length ? `Đã chọn ${value.length} người, một người trong số đó xử lý là xong.` : empty}</span>
        {value.length > 0 && <button type="button" className="link-btn" onClick={() => onChange([])}>Bỏ chọn tất cả</button>}
      </div>
      {people.length > 8 && <input type="search" value={query} aria-label="Tìm người" placeholder="Tìm người" onChange={(e) => setQuery(e.target.value)} />}
      <div className="people-pick-list">
        {shown.map((p) => (
          <label key={p.id} className={chosen.has(p.id) ? 'on' : ''}>
            <input type="checkbox" checked={chosen.has(p.id)} onChange={() => flip(p.id)} /> <span>{p.name}</span>
          </label>
        ))}
        {gone.map((id) => (
          <label key={id} className="on"><input type="checkbox" checked onChange={() => flip(id)} /> <span className="neg">Người không còn đủ quyền</span></label>
        ))}
        {!people.length && !gone.length && <span className="neg">Chưa có ai đủ quyền, gán người ở màn Người dùng và phân quyền.</span>}
      </div>
    </fieldset>
  );
}
