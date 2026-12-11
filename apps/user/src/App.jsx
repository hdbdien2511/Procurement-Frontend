import { useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import logo from './assets/hsc-logo.png';
import { useAuth } from './auth';
import { Icon } from './icons';
import { ROLE_LABEL } from './status';
import Adjustments from './pages/Adjustments';
import AdminUsers from './pages/AdminUsers';
import Catalog from './pages/Catalog';
import ChangePassword from './pages/ChangePassword';
import Control from './pages/Control';
import Dashboard from './pages/Dashboard';
import Import from './pages/Import';
import Ledger from './pages/Ledger';
import Login from './pages/Login';
import PlanDetail from './pages/PlanDetail';
import Plans from './pages/Plans';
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
  const { pathname } = useLocation();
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
      ['/import', 'Nạp Excel', 'upload', hasRole('FAD_BUDGET'), <Import />],
      ['/catalog', 'Danh mục', 'tag', hasRole('FAD_BUDGET'), <Catalog />],
    ]],
    ['Nhà cung cấp', [
      ['/suppliers', 'Nhà cung cấp', 'building', hasRole(...SUPPLIER_ROLES), <Suppliers />],
    ]],
    ['Quản trị', [
      ['/quan-tri/users', 'Người dùng', 'users', canAdmin, <AdminUsers />],
      ['/quan-tri/workflows', 'Luồng phê duyệt', 'flow', canAdmin, <Workflows />],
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
      <div className="content">
        <header className="topbar">
          <img src={logo} alt="HSC" />
          <div className="title">
            <small>eProcurement</small>
            <strong>{title}</strong>
          </div>
          <div className="user">
            <span className="avatar">{user.fullName.trim().charAt(0)}</span>
            <span>
              {user.fullName.replace(/\s*\(.*\)$/, '')}
              <small>{user.roles.map((r) => ROLE_LABEL[r] || r).join(', ')}</small>
            </span>
          </div>
        </header>
        <main>
          {!items.length && <p>Tài khoản này không có quyền nghiệp vụ.</p>}
          <Routes>
            {items.map(([path, , , , page]) => <Route key={path} path={path} element={page} />)}
            {canBudget && <Route path="/plans/:id" element={<PlanDetail />} />}
            <Route path="/password" element={<ChangePassword />} />
            <Route path="*" element={<Navigate to={items[0]?.[0] || '/password'} replace />} />
          </Routes>
        </main>
      </div>

      <aside className="sidebar">
        <button className="nav-item toggle" onClick={toggle} aria-expanded={!collapsed} title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}>
          <Icon name="panel" /><span>Thu gọn</span>
        </button>
        <nav>
          {sections.map(([name, list]) => (
            <div key={name}>
              <h4>{name}</h4>
              {list.map(([path, label, icon]) => (
                <NavLink key={path} to={path} className="nav-item" title={label}>
                  <Icon name={icon} /><span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <NavLink to="/password" className="nav-item" title="Đổi mật khẩu"><Icon name="key" /><span>Đổi mật khẩu</span></NavLink>
        <button className="nav-item" onClick={() => void logout()} title="Đăng xuất"><Icon name="logout" /><span>Đăng xuất</span></button>
      </aside>
    </div>
  );
}
