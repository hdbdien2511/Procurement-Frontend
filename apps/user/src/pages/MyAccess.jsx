import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { groupRoles, ROLE_ABOUT, SCREEN_ABOUT } from '../about';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { ROLE_LABEL } from '../status';
import { Alerts, PageHead, Skeleton } from '../ui';
import ChangePassword from './ChangePassword';

const LOGIN = {
  LOGIN: ['ACTIVE', 'Đăng nhập bằng mật khẩu'],
  LOGIN_SSO_MOCK: ['ACTIVE', 'Đăng nhập SSO mô phỏng'],
  LOGIN_FAILED: ['REJECTED', 'Đăng nhập không thành công'],
};
const LIMIT_TYPE = {
  budget_plan: 'Phiếu dự toán',
  budget_adjustment: 'Điều chỉnh ngân sách',
  supplier: 'Nhà cung cấp',
  supplier_evaluation: 'Đánh giá NCC',
  supplier_list: 'Danh sách NCC năm',
};
const TABS = [['info', 'Thông tin và mật khẩu'], ['roles', 'Vai trò và quyền'], ['screens', 'Chức năng được dùng']];

const roleName = (code, list) => ROLE_LABEL[code] || list.find((r) => r.code === code)?.name || code;

export default function MyAccess({ sections }) {
  const { user } = useAuth();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('info');
  useEffect(() => {
    api('/auth/me?detail=1').then(setDetail).catch((e) => setError(e.message));
  }, []);

  // Máy chủ bản cũ không trả phần chi tiết; đổi mật khẩu vẫn phải dùng được.
  const ready = !!detail?.permissionDetails;
  const missing = error || (detail && !ready ? 'Máy chủ chưa cập nhật bản có trang này.' : '');
  const roleDetails = detail?.roleDetails || [];
  const modules = ready ? [...new Set(detail.permissionDetails.map((p) => p.module))] : [];
  const limits = Object.entries(detail?.limits || {}).flatMap(([role, byType]) => Object.entries(byType).map(([type, amount]) => ({ role, type, amount })));
  const isSystem = user.roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN');
  const scope = detail?.readAll ? 'Xem mọi Phòng ban' : user.divisions.join(', ') || 'Chưa được gán Phòng ban';
  const allRoles = Object.keys(ROLE_ABOUT).map((code) => ({ code }));

  return (
    <>
      <PageHead title="Tài khoản của tôi" />
      {!user.roles.length && <div className="alert warn">Tài khoản chưa được gán vai trò. Liên hệ Quản trị nghiệp vụ mua sắm để được cấp quyền.</div>}
      <Alerts error={missing} />

      <div className="tabs">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'info' && (
        <>
          <div className="grid-2">
            <div className="card">
              <h3>Thông tin người dùng</h3>
              <dl className="info-grid">
                <div><dt>Họ tên</dt><dd>{user.fullName}</dd></div>
                <div><dt>Tên đăng nhập</dt><dd>{user.username}</dd></div>
                <div><dt>Vai trò</dt><dd>{user.roles.map((r) => <span className="badge" key={r}>{roleName(r, roleDetails)}</span>)}</dd></div>
                <div><dt>Phạm vi xem dữ liệu</dt><dd>{scope}</dd></div>
                <div><dt>Phạm vi lập, sửa dữ liệu</dt><dd>{isSystem ? 'Không lập, không duyệt số liệu nghiệp vụ' : user.writeAll ? 'Mọi Phòng ban' : user.divisions.join(', ') || 'Không có'}</dd></div>
              </dl>
            </div>
            <ChangePassword />
          </div>
          {ready && (
            <div className="card table-card">
              <div className="toolbar"><b>Lần đăng nhập gần đây</b><span className="muted">Thấy lần đăng nhập lạ thì đổi mật khẩu ngay.</span></div>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Thời gian</th><th>Cách truy cập</th></tr></thead>
                  <tbody>
                    {detail.logins.map((l) => (
                      <tr key={`${l.createdAt}-${l.action}`}>
                        <td>{new Date(l.createdAt).toLocaleString('vi-VN')}</td>
                        <td><span className={`badge ${LOGIN[l.action][0]}`}>{LOGIN[l.action][1]}</span></td>
                      </tr>
                    ))}
                    {!detail.logins.length && <tr><td colSpan={2} className="empty">Chưa có dữ liệu.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab !== 'info' && !detail && !error && <Skeleton />}

      {tab === 'roles' && ready && (
        <>
          {roleDetails.length > 0 && (
            <>
              <h3>Vai trò của bạn nghĩa là gì</h3>
              <div className="access-grid">
                {roleDetails.map((r) => (
                  <div className="card" key={r.code}>
                    <b>{roleName(r.code, roleDetails)}</b>
                    <p className="about">{ROLE_ABOUT[r.code] || r.name}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3>Thao tác bạn được phép</h3>
          <div className="access-grid">
            {modules.map((module) => (
              <div className="card" key={module}>
                <h4>{module}</h4>
                <ul className="access-list">
                  {detail.permissionDetails.filter((p) => p.module === module).map((p) => <li key={p.code}><span>{p.label}</span></li>)}
                </ul>
              </div>
            ))}
            {!modules.length && <div className="card"><span className="muted">Chưa có quyền thao tác nào.</span></div>}
          </div>

          {(limits.length > 0 || detail.delegations.length > 0) && (
            <div className="card">
              {limits.length > 0 && (
                <>
                  <h4>Hạn mức phê duyệt</h4>
                  <ul className="access-list">
                    {limits.map((l) => <li key={`${l.role}-${l.type}`}><span>{`${roleName(l.role, roleDetails)} · ${LIMIT_TYPE[l.type] || l.type}: ${money(l.amount)} VND`}</span></li>)}
                  </ul>
                </>
              )}
              {detail.delegations.length > 0 && (
                <>
                  <h4>Đang được ủy quyền duyệt thay</h4>
                  <ul className="access-list">
                    {detail.delegations.map((d) => <li key={`${d.from}-${d.role}`}><span>{`${d.from} · ${roleName(d.role, roleDetails)}`}</span></li>)}
                  </ul>
                </>
              )}
            </div>
          )}

          <details className="card">
            <summary>Xem mô tả tất cả vai trò trong hệ thống</summary>
            {groupRoles(allRoles).map(([group, list]) => (
              <div key={group}>
                <h4>{group}</h4>
                <dl className="role-guide">
                  {list.map((r) => (
                    <div key={r.code}><dt>{roleName(r.code, roleDetails)}</dt><dd>{ROLE_ABOUT[r.code]}</dd></div>
                  ))}
                </dl>
              </div>
            ))}
          </details>
        </>
      )}

      {tab === 'screens' && (
        <div className="access-grid">
          {sections.map(([name, list]) => (
            <div className="card" key={name}>
              <h4>{name}</h4>
              <ul className="access-list">
                {list.map(([path, label, icon]) => (
                  <li key={path}>
                    <Link to={path}><Icon name={icon} size={16} /> <span>{label}</span></Link>
                    <small>{SCREEN_ABOUT[path]}</small>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
