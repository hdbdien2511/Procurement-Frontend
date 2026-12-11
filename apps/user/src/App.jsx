import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './api';
import logo from './assets/hsc-logo.png';
import { useAuth } from './auth';
import { Icon } from './icons';
import { ROLE_LABEL } from './status';
import { useTheme } from './ui';
import Adjustments from './pages/Adjustments';
import AdminUsers from './pages/AdminUsers';
import Announcements from './pages/Announcements';
import AuditLog from './pages/AuditLog';
import Catalog from './pages/Catalog';
import ChangePassword from './pages/ChangePassword';
import Control from './pages/Control';
import Dashboard from './pages/Dashboard';
import Feedback from './pages/Feedback';
import Import from './pages/Import';
import Ledger from './pages/Ledger';
import Login from './pages/Login';
import PlanDetail from './pages/PlanDetail';
import Plans from './pages/Plans';
import ReportBug from './pages/ReportBug';
import Suppliers from './pages/Suppliers';
import Workflows from './pages/Workflows';

const SUPPLIER_ROLES = [
  'BMS_OFFICER', 'BMS_MANAGER', 'REQUESTER', 'FAD_ACCOUNTANT', 'APPROVER', 'EXECUTIVE', 'INTERNAL_AUDITOR',
];
const PLAN_ROLES = ['REQUESTER', 'BUDGET_OWNER', 'FAD_BUDGET', 'APPROVER', 'EXECUTIVE', 'INTERNAL_AUDITOR'];
const COLLAPSE_KEY = 'navCollapsed';

export default function App() {
  const { user, loading, logout, hasRole } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [theme, toggleTheme] = useTheme();
  const [notices, setNotices] = useState([]);
  const [pending, setPending] = useState(0);
  const [reporting, setReporting] = useState(false);
  const { pathname } = useLocation();
  const closeReport = useCallback(() => setReporting(false), []);

  useEffect(() => {
    if (!user) return;
    api('/announcements').then((list) => setNotices(list.filter((a) => a.active))).catch(() => setNotices([]));
  }, [user, pathname]);

  useEffect(() => {
    if (!user || !hasRole(...PLAN_ROLES)) {
      setPending(0);
      return;
    }
    Promise.all([api('/budget-plans?status=PENDING'), api('/budget-adjustments')])
      .then(([p, a]) => setPending([...p, ...a].filter((x) => x.canDecide).length))
      .catch(() => setPending(0));
  }, [user, pathname]);

  if (loading) return <main>Đang tải...</main>;
  if (!user) return <Login />;

  const canBudget = hasRole(...PLAN_ROLES);
  const canControl = hasRole('BUDGET_OWNER', 'FAD_BUDGET', 'EXECUTIVE', 'APPROVER');
  const canAdmin = hasRole('SYSTEM_ADMIN');

  const sections = [
    ['Ngân sách', [
      ['/dashboard', 'Tổng quan', 'grid', canControl, <Dashboard />],
      ['/plans', 'Phiếu dự toán', 'file', canBudget, <Plans />],
      ['/control', 'Budget Control', 'gauge', canControl, <Control />],
      ['/adjustments', 'Điều chỉnh', 'swap', canBudget, <Adjustments />],
      ['/ledger', 'Sổ biến động', 'list', hasRole('FAD_BUDGET', 'INTERNAL_AUDITOR'), <Ledger />],
      ['/import', 'Nạp ngân sách', 'upload', hasRole('FAD_BUDGET'), <Import />],
      ['/catalog', 'Danh mục', 'tag', hasRole('FAD_BUDGET'), <Catalog />],
    ]],
    ['Nhà cung cấp', [
      ['/suppliers', 'Nhà cung cấp', 'building', hasRole(...SUPPLIER_ROLES), <Suppliers />],
    ]],
    ['Quản trị', [
      ['/quan-tri/users', 'Người dùng', 'users', canAdmin, <AdminUsers />],
      ['/quan-tri/workflows', 'Luồng phê duyệt', 'flow', canAdmin, <Workflows />],
      ['/quan-tri/announcements', 'Thông báo', 'megaphone', canAdmin, <Announcements />],
      ['/quan-tri/audit', 'Nhật ký truy vết', 'history', hasRole('SYSTEM_ADMIN', 'INTERNAL_AUDITOR'), <AuditLog />],
    ]],
    ['Hỗ trợ', [
      ['/feedback', canAdmin ? 'Xử lý báo lỗi' : 'Báo lỗi của tôi', 'bug', true, <Feedback />],
    ]],
  ]
    .map(([title, list]) => [title, list.filter((i) => i[3])])
    .filter(([, list]) => list.length);

  const items = sections.flatMap(([, list]) => list);
  const title = items.find(([path]) => pathname.startsWith(path))?.[1] || 'eProcurement';

  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  };

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <img src={logo} alt="HSC" />
          <span>eProcurement</span>
        </div>
        <nav>
          {sections.map(([name, list]) => (
            <div key={name}>
              <h4>{name}</h4>
              {list.map(([path, label, icon]) => (
                <NavLink key={path} to={path} className="nav-item" title={label}>
                  <Icon name={icon} size={18} /><span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <button className="nav-item toggle" onClick={toggle} aria-expanded={!collapsed} title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}>
          <Icon name="panel" size={18} /><span>Thu gọn menu</span>
        </button>
      </aside>

      <div className="content">
        <header className="topbar">
          <strong className="title">{title}</strong>
          <button type="button" className="outline" onClick={() => setReporting(true)}><Icon name="bug" size={16} /> Báo lỗi</button>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'} title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          {canControl && (
            <Link className="icon-btn bell" to="/dashboard" title={`${pending} hồ sơ chờ bạn duyệt`} aria-label={`${pending} hồ sơ chờ bạn duyệt`}>
              <Icon name="bell" />{pending > 0 && <b>{pending}</b>}
            </Link>
          )}
          <div className="user">
            <span className="avatar">{user.fullName.trim().charAt(0)}</span>
            <span>
              {user.fullName.replace(/\s*\(.*\)$/, '')}
              <small>{user.roles.map((r) => ROLE_LABEL[r] || r).join(', ')}</small>
            </span>
          </div>
          <Link className="icon-btn" to="/password" title="Đổi mật khẩu" aria-label="Đổi mật khẩu"><Icon name="key" /></Link>
          <button type="button" className="icon-btn" onClick={() => void logout()} title="Đăng xuất" aria-label="Đăng xuất"><Icon name="logout" /></button>
        </header>
        <main>
          {notices.map((n) => (
            <div key={n.id} className={`notice ${n.level}`}><Icon name="megaphone" size={16} /><b>{n.title}</b><span>{n.body}</span></div>
          ))}
          <Routes>
            {items.map(([path, , , , page]) => <Route key={path} path={path} element={page} />)}
            {canBudget && <Route path="/plans/:id" element={<PlanDetail />} />}
            <Route path="/password" element={<ChangePassword />} />
            <Route path="*" element={<Navigate to={items[0][0]} replace />} />
          </Routes>
        </main>
      </div>
      {reporting && <ReportBug page={pathname} onClose={closeReport} />}
    </div>
  );
}
