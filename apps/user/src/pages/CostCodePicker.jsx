import { useState } from 'react';

const prefixOf = (code) => code.split(/[_.-]/)[0] || code;

// Nhiều mã dán vào (cách nhau bởi dấu phẩy, chấm phẩy, khoảng trắng, xuống dòng) thì khớp đúng mã.
function matcher(query) {
  const q = query.trim().toLowerCase();
  const list = q.split(/[\s,;]+/).filter(Boolean);
  if (list.length > 1) {
    const wanted = new Set(list);
    return (c) => wanted.has(c.code.toLowerCase());
  }
  return (c) => !q || `${c.code} ${c.name}`.toLowerCase().includes(q);
}

// owners: Map mã -> đơn vị khác đang giữ mã đó. "Chọn tất cả" bỏ qua các mã này, bấm từng mã thì chuyển đơn vị.
// takeAll: "Chọn tất cả" và chọn nhóm lấy cả các mã đó.
export default function CostCodePicker({ codes, value, owners, onChange, takeAll }) {
  const [query, setQuery] = useState('');
  const chosen = new Set(value);
  const shown = codes.filter(matcher(query));
  const groups = new Map();
  for (const c of shown) {
    const key = prefixOf(c.code);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  const free = (list) => (takeAll ? list : list.filter((c) => !owners.has(c.code)));
  const add = (list) => onChange([...new Set([...value, ...list.map((c) => c.code)])]);
  const drop = (list) => {
    const out = new Set(list.map((c) => c.code));
    onChange(value.filter((code) => !out.has(code)));
  };
  const toggleGroup = (list) => (free(list).every((c) => chosen.has(c.code)) && list.some((c) => chosen.has(c.code)) ? drop(list) : add(free(list)));

  return (
    <div className="code-picker">
      <div className="code-tools">
        <input
          type="search"
          aria-label="Tìm mã chi phí"
          placeholder="Tìm mã, tên hoặc dán danh sách mã"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
        />
        <button type="button" className="outline" disabled={!free(shown).length} data-why="Không có mã nào chọn được trong danh sách đang hiện." onClick={() => add(free(shown))}>Chọn tất cả đang hiện</button>
        <button type="button" className="outline" disabled={!shown.some((c) => chosen.has(c.code))} data-why="Chưa chọn mã nào trong danh sách đang hiện." onClick={() => drop(shown)}>Bỏ chọn đang hiện</button>
        <span className="code-count">{`Đã chọn ${value.length}/${codes.length} mã`}</span>
      </div>
      <div className="code-groups">
        {[...groups].map(([prefix, list]) => (
          <section key={prefix}>
            <button type="button" className="link-btn code-group" title="Chọn hoặc bỏ cả nhóm" onClick={() => toggleGroup(list)}>
              {prefix} <small>{`${list.filter((c) => chosen.has(c.code)).length}/${list.length}`}</small>
            </button>
            <div className="checks">
              {list.map((c) => {
                const on = chosen.has(c.code);
                const owner = owners.get(c.code);
                return (
                  <button type="button" key={c.code} title={owner ? `${c.name} - Đang thuộc ${owner}` : c.name} className={`check ${on ? 'on' : ''} ${owner && !on ? 'taken' : ''}`} aria-pressed={on} onClick={() => (on ? drop([c]) : add([c]))}>{c.code}</button>
                );
              })}
            </div>
          </section>
        ))}
        {!shown.length && <p className="muted">Không có mã nào khớp.</p>}
      </div>
    </div>
  );
}
