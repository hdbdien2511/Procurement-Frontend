import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROLE_ABOUT, SCREEN_ABOUT } from '../about';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { ROLE_LABEL } from '../status';
import { Alerts, PageHead, Skeleton } from '../ui';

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
};

const roleName = (code, list) => ROLE_LABEL[code] || list.find((r) => r.code === code)?.name || code;

export default function MyAccess({ sections }) {
  const { user } = useAuth();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/auth/me?detail=1').then(setDetail).catch((e) => setError(e.message));
  }, []);

  if (!detail) return error ? <Alerts error={error} /> : <Skeleton />;
  // Máy chủ bản cũ không trả phần chi tiết.
  if (!detail.permissionDetails) return <Alerts error="Máy chủ chưa cập nhật bản có trang này." />;

  const modules = [...new Set(detail.permissionDetails.map((p) => p.module))];
  const limits = Object.entries(detail.limits || {}).flatMap(([role, byType]) => Object.entries(byType).map(([type, amount]) => ({ role, type, amount })));
  const isSystem = user.roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN');
  const scope = detail.readAll ? 'Xem mọi Phòng ban' : user.divisions.join(', ') || 'Chưa được gán Phòng ban';

  return (
    <>
      <PageHead title="Quyền của tôi" note="Bạn đang là ai, mở được chức năng nào và đã đăng nhập thế nào." />

      {!user.roles.length && <div className="alert warn">Tài khoản chưa được gán vai trò. Liên hệ Quản trị nghiệp vụ mua sắm để được cấp quyền.</div>}

      <div className="card">
        <dl className="info-grid">
          <div><dt>Họ tên</dt><dd>{user.fullName}</dd></div>
          <div><dt>Tên đăng nhập</dt><dd>{user.username}</dd></div>
          <div><dt>Vai trò</dt><dd>{user.roles.map((r) => <span className="badge" key={r}>{roleName(r, detail.roleDetails)}</span>)}</dd></div>
          <div><dt>Phạm vi xem dữ liệu</dt><dd>{scope}</dd></div>
          <div><dt>Phạm vi lập, sửa dữ liệu</dt><dd>{isSystem ? 'Không lập, không duyệt số liệu nghiệp vụ' : user.writeAll ? 'Mọi Phòng ban' : user.divisions.join(', ') || 'Không có'}</dd></div>
        </dl>
      </div>

      {detail.roleDetails.length > 0 && (
        <>
          <h3>Vai trò của bạn nghĩa là gì</h3>
          <div className="access-grid">
            {detail.roleDetails.map((r) => (
              <div className="card" key={r.code}>
                <b>{roleName(r.code, detail.roleDetails)}</b>
                <p className="about">{ROLE_ABOUT[r.code] || r.name}</p>
              </div>
            ))}
          </div>
        </>
      )}
      <details className="card">
        <summary>Xem mô tả tất cả vai trò trong hệ thống</summary>
        <dl className="role-guide">
          {Object.entries(ROLE_ABOUT).map(([code, text]) => (
            <div key={code}><dt>{roleName(code, detail.roleDetails)}</dt><dd>{text}</dd></div>
          ))}
        </dl>
      </details>

      <h3>Chức năng bạn mở được</h3>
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
                {limits.map((l) => <li key={`${l.role}-${l.type}`}><span>{`${roleName(l.role, detail.roleDetails)} · ${LIMIT_TYPE[l.type] || l.type}: ${money(l.amount)} VND`}</span></li>)}
              </ul>
            </>
          )}
          {detail.delegations.length > 0 && (
            <>
              <h4>Đang được ủy quyền duyệt thay</h4>
              <ul className="access-list">
                {detail.delegations.map((d) => <li key={`${d.from}-${d.role}`}><span>{`${d.from} · ${roleName(d.role, detail.roleDetails)}`}</span></li>)}
              </ul>
            </>
          )}
        </div>
      )}

      <h3>Lần đăng nhập gần đây</h3>
      <div className="card">
        <small>Thấy lần đăng nhập lạ thì đổi mật khẩu ngay.</small>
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
        <div className="form-actions"><Link className="btn outline" to="/password">Đổi mật khẩu</Link></div>
      </div>
    </>
  );
}
