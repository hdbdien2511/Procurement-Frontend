import { useEffect, useState } from 'react';
import { Icon } from '../../icons';
import ApprovalLevelMatrix from './ApprovalLevelMatrix';
import { COLUMNS, initials, statusText, SYSTEM_ROLES } from './model';

// Menu định vị fixed để không bị khung cuộn của bảng cắt mất.
function RowMenu({ items, label }) {
  const [at, setAt] = useState(null);
  useEffect(() => {
    if (!at) return undefined;
    const close = () => setAt(null);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const onDown = (e) => { if (!e.target.closest?.('.row-menu')) close(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [at]);
  const open = (e) => {
    if (at) { setAt(null); return; }
    const box = e.currentTarget.getBoundingClientRect();
    const height = items.length * 36 + 14;
    const top = box.bottom + height > window.innerHeight ? box.top - height - 4 : box.bottom + 4;
    setAt({ top, right: document.documentElement.clientWidth - box.right });
  };
  return (
    <span className="row-menu">
      <button type="button" className="icon-btn" onClick={open} aria-haspopup="menu" aria-expanded={Boolean(at)} aria-label={label} title={label}>⋯</button>
      {at && (
        <span className="popover" role="menu" style={at}>
          {items.map((x) => (
            <button type="button" role="menuitem" key={x.label} className={x.danger ? 'bad' : ''} onClick={() => { setAt(null); x.run(); }}>{x.label}</button>
          ))}
        </span>
      )}
    </span>
  );
}

export default function UsersDataTable({ rows, model, hidden, selected, onSelect, canAssign, onOpen, menuFor }) {
  const show = (key) => !hidden.includes(key);
  const allOn = rows.length > 0 && rows.every((u) => selected.includes(u.id));
  const toggleAll = () => {
    const ids = rows.map((u) => u.id);
    onSelect(allOn ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]);
  };
  const toggle = (id) => onSelect(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const shownColumns = COLUMNS.filter(([key]) => show(key));

  return (
    <div className="table-scroll">
      <table className="users-table">
        <colgroup>
          <col className="c-check" />
          <col className="c-user" />
          {shownColumns.map(([key]) => <col key={key} className={`c-${key}`} />)}
          <col className="c-actions" />
        </colgroup>
        <thead>
          <tr>
            <th><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Chọn tất cả" /></th>
            <th>Người dùng</th>
            {shownColumns.map(([key, label]) => <th key={key}>{key === 'duties' ? 'Cấp duyệt (L·KS·PD)' : label}</th>)}
            <th className="num">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => {
            const roles = model.mainRoles(u);
            const scope = model.scopeOf(u.roles, u.divisions);
            const line = [u.username, u.email].filter(Boolean).join(' · ');
            const unit = [u.department, model.divisionName(u.department)].filter(Boolean).join(' · ');
            return (
              <tr key={u.id} className={selected.includes(u.id) ? 'selected' : ''}>
                <td><input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} aria-label={`Chọn ${u.username}`} /></td>
                <td>
                  <div className="who">
                    <span className="avatar">{initials(u.fullName)}</span>
                    <div><b title={u.fullName}>{u.fullName}</b><small title={line}>{line}</small></div>
                  </div>
                </td>
                {show('unit') && (
                  <td>
                    <div className="one-line" title={u.groupName || ''}>{u.groupName || '-'}</div>
                    <small className="one-line" title={unit}>{unit || '-'}</small>
                  </td>
                )}
                {show('roles') && (
                  <td>
                    <div className="role-chips">
                      {roles.slice(0, 2).map((r) => <span key={r} className={`role-chip ${SYSTEM_ROLES.includes(r) ? 'system' : ''}`} title={model.roleName(r)}>{model.roleName(r)}</span>)}
                      {roles.length > 2 && <button type="button" className="more" onClick={() => onOpen(u)}>{`+${roles.length - 2} vai trò`}</button>}
                      {!roles.length && <span className="badge PENDING">Chờ phân quyền</span>}
                    </div>
                  </td>
                )}
                {show('scope') && <td><span className={`scope ${scope.kind}`} title={u.divisions.join(', ')}>{scope.text}</span></td>}
                {show('duties') && <td><ApprovalLevelMatrix duties={model.dutiesOf(u)} /></td>}
                {show('status') && (
                  <td>
                    <span className="state"><i className={`dot ${!u.active ? 'bad' : u.locked ? 'warn' : 'ok'}`} /><span>{statusText(u)}</span></span>
                  </td>
                )}
                <td className="row-end">
                  <button type="button" className="outline assign" onClick={() => onOpen(u)}>{canAssign(u) ? 'Phân quyền' : 'Xem quyền'}</button>
                  <RowMenu items={menuFor(u)} label={`Thao tác khác với ${u.username}`} />
                </td>
              </tr>
            );
          })}
          {!rows.length && <tr><td colSpan={shownColumns.length + 3} className="empty">Không có tài khoản phù hợp.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
