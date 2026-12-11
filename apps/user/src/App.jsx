import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import logo from './assets/hsc-logo.png';
import { useAuth } from './auth';
import Adjustments from './pages/Adjustments';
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

const SUPPLIER_ROLES = [
  'BMS_OFFICER', 'BMS_MANAGER', 'REQUESTER', 'FAD_ACCOUNTANT', 'APPROVER', 'EXECUTIVE', 'INTERNAL_AUDITOR',
];

const PLAN_ROLES = ['REQUESTER', 'BUDGET_OWNER', 'FAD_BUDGET', 'APPROVER', 'EXECUTIVE', 'INTERNAL_AUDITOR'];

export default function App() {
  const { user, loading, logout, hasRole } = useAuth();
  if (loading) return <main>Đang tải...</main>;
  if (!user) return <Login />;

  const canBudget = hasRole(...PLAN_ROLES);
  const canControl = hasRole('BUDGET_OWNER', 'FAD_BUDGET', 'EXECUTIVE', 'APPROVER');
  const canLedger = hasRole('FAD_BUDGET', 'INTERNAL_AUDITOR');
  const canSuppliers = hasRole(...SUPPLIER_ROLES);
  const canAdmin = hasRole('FAD_BUDGET');

  return (
    <>
      <header>
        <img src={logo} alt="HSC" />
        <strong>eProcurement</strong>
        <nav>
          {canControl && <NavLink to="/dashboard">Tổng quan</NavLink>}
          {canBudget && <NavLink to="/plans">Phiếu dự toán</NavLink>}
          {canControl && <NavLink to="/control">Budget Control</NavLink>}
          {canBudget && <NavLink to="/adjustments">Điều chỉnh</NavLink>}
          {canLedger && <NavLink to="/ledger">Sổ biến động</NavLink>}
          {canSuppliers && <NavLink to="/suppliers">Nhà cung cấp</NavLink>}
          {canAdmin && <NavLink to="/import">Nạp Excel</NavLink>}
          {canAdmin && <NavLink to="/catalog">Danh mục</NavLink>}
        </nav>
        <NavLink to="/password">Đổi mật khẩu</NavLink>
        <span>{user.fullName}</span>
        <button className="secondary" onClick={() => void logout()}>Đăng xuất</button>
      </header>
      <main>
        {!canBudget && !canSuppliers && <p>Tài khoản này không có quyền nghiệp vụ.</p>}
        <Routes>
          {canControl && <Route path="/dashboard" element={<Dashboard />} />}
          {canBudget && <Route path="/plans" element={<Plans />} />}
          {canBudget && <Route path="/plans/:id" element={<PlanDetail />} />}
          {canControl && <Route path="/control" element={<Control />} />}
          {canBudget && <Route path="/adjustments" element={<Adjustments />} />}
          {canLedger && <Route path="/ledger" element={<Ledger />} />}
          {canSuppliers && <Route path="/suppliers" element={<Suppliers />} />}
          {canAdmin && <Route path="/import" element={<Import />} />}
          {canAdmin && <Route path="/catalog" element={<Catalog />} />}
          <Route path="/password" element={<ChangePassword />} />
          <Route path="*" element={<Navigate to={canControl ? '/dashboard' : canBudget ? '/plans' : canSuppliers ? '/suppliers' : '/'} replace />} />
        </Routes>
      </main>
    </>
  );
}
