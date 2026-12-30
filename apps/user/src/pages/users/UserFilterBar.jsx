import { Icon } from '../../icons';
import { COLUMNS, systemRoleOf } from './model';

export const PILLS = [
  ['all', 'Tất cả', () => true],
  ['admin', 'Quản trị viên', (u) => Boolean(systemRoleOf(u))],
  ['norole', 'Chờ phân quyền', (u) => !u.roles.length],
  ['active', 'Đang hoạt động', (u) => u.active],
];

export default function UserFilterBar({ counts, filter, onFilter, model, roles, divisions, selected, total, hidden, onToggleColumn }) {
  const set = (key) => (e) => onFilter({ ...filter, [key]: e.target.value });
  return (
    <>
      <div className="pills" role="group" aria-label="Lọc nhanh">
        {PILLS.map(([key, label]) => (
          <button type="button" key={key} className={`pill ${filter.pill === key ? 'on' : ''}`} aria-pressed={filter.pill === key} onClick={() => onFilter({ ...filter, pill: key })}>
            {key === 'active' && <i className="dot ok" />}
            <span>{label}</span>
            <b>{counts[key]}</b>
          </button>
        ))}
      </div>
      <div className="toolbar users-toolbar">
        <div className="search">
          <Icon name="search" size={16} />
          <input aria-label="Tìm kiếm" placeholder="Tìm kiếm tên, email, vai trò..." value={filter.search} onChange={set('search')} />
        </div>
        <select aria-label="Bộ phận / Khối" value={filter.unit} onChange={set('unit')}>
          <option value="">Bộ phận / Khối: Tất cả</option>
          {model.groups.map((g) => <option key={g} value={`g:${g}`}>{g}</option>)}
          {divisions.map((d) => <option key={d.code} value={`d:${d.code}`}>{`${d.code} · ${d.name}`}</option>)}
        </select>
        <select aria-label="Vai trò" value={filter.role} onChange={set('role')}>
          <option value="">Vai trò: Tất cả vai trò</option>
          {roles.map((r) => <option key={r.code} value={r.code}>{model.roleName(r.code)}</option>)}
        </select>
        <select aria-label="Trạng thái" value={filter.state} onChange={set('state')}>
          <option value="">Trạng thái: Tất cả</option>
          <option value="1">Trạng thái: Hoạt động</option>
          <option value="0">Trạng thái: Vô hiệu</option>
        </select>
        <span className="spacer" />
        <span className="picked">{`Đã chọn ${selected}/${total}`}</span>
        <details className="columns-menu">
          <summary className="btn outline"><Icon name="panel" size={16} /> <span>Cấu hình cột</span></summary>
          <div className="popover">
            {COLUMNS.map(([key, label]) => (
              <label key={key} className="tick">
                <input type="checkbox" checked={!hidden.includes(key)} onChange={() => onToggleColumn(key)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </details>
      </div>
    </>
  );
}
