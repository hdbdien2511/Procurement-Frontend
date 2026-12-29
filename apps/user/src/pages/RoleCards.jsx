import { groupRoles, ROLE_ABOUT } from '../about';

export function Grouped({ codes, catalog }) {
  const list = catalog.filter((p) => codes.includes(p.code));
  return (
    <dl className="perm-list">
      {[...new Set(list.map((p) => p.module))].map((module) => (
        <div key={module}>
          <dt>{module}</dt>
          {list.filter((p) => p.module === module).map((p) => <dd key={p.code}>{p.label}</dd>)}
        </div>
      ))}
    </dl>
  );
}

// Không truyền onToggle thì chỉ xem.
export default function RoleCards({ roles, selected, catalog, roleName, onToggle }) {
  const total = [...new Set(roles.filter((r) => selected.includes(r.code)).flatMap((r) => r.permissions || []))];
  return (
    <>
      {groupRoles(roles).map(([group, list]) => (
        <section className="role-block" key={group}>
          <div className="role-block-head">
            <b>{group}</b>
            {list.some((r) => selected.includes(r.code)) && <span className="badge ACTIVE">{`Đã chọn ${list.filter((r) => selected.includes(r.code)).length}`}</span>}
          </div>
          <div className="role-cards">
            {list.map((r) => {
              const on = selected.includes(r.code);
              const count = (r.permissions || []).length;
              return (
                <div key={r.code} className={`role-card ${on ? 'on' : ''}`}>
                  <label>
                    <input type="checkbox" checked={on} disabled={!onToggle} onChange={() => onToggle?.(r.code)} />
                    <b>{roleName(r.code)}</b>
                  </label>
                  <small>{ROLE_ABOUT[r.code] || r.name}</small>
                  <span className="badge">{r.writeAll ? 'Lập, sửa mọi Phòng ban' : r.readAll ? 'Xem mọi Phòng ban' : 'Trong Phòng ban được gán'}</span>
                  {count ? (
                    <details>
                      <summary>{`Xem ${count} quyền`}</summary>
                      <Grouped codes={r.permissions} catalog={catalog} />
                    </details>
                  ) : <span className="badge PENDING">Chưa có quyền nào</span>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <div className="role-total">
        <b>Người này sẽ làm được</b>
        {total.length ? <Grouped codes={total} catalog={catalog} /> : <small>Chưa chọn vai trò nào có quyền.</small>}
      </div>
    </>
  );
}
