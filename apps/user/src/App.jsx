import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SCREEN_ABOUT } from './about';
import { api } from './api';
import logo from './assets/hsc-logo.png';
import { useAuth } from './auth';
import LangSwitch from './LangSwitch';
import { Icon } from './icons';
import { ROLE_LABEL } from './status';
import { useTheme, Skeleton } from './ui';
import Bell from './Bell';
import BudgetGuide, { canBudgetGuide } from './pages/BudgetGuide';
import MyAccess from './pages/MyAccess';
import { COMMIT } from './version';
import Adjustments from './pages/Adjustments';
import AdminUsers from './pages/AdminUsers';
import Announcements from './pages/Announcements';
import AuditLog from './pages/AuditLog';
import Catalog from './pages/Catalog';
import Delegations from './pages/Delegations';
import Deploy from './pages/Deploy';
import Consolidation from './pages/Consolidation';
import Control from './pages/Control';
import Criteria from './pages/Criteria';
import Dashboard from './pages/Dashboard';
import Evaluations from './pages/Evaluations';
import Feedback from './pages/Feedback';
import Import from './pages/Import';
import Ledger from './pages/Ledger';
import Monitoring from './pages/Monitoring';
import Org from './pages/Org';
import Login from './pages/LoginStatic';
import MailSettings from './pages/MailSettings';
import PlanDetail from './pages/PlanDetail';
import Plans from './pages/Plans';
import ReportBug from './pages/ReportBug';
import ReviewCase from './pages/ReviewCase';
import ReviewMail from './pages/ReviewMail';
import ReviewMine from './pages/ReviewMine';
import ReviewNew from './pages/ReviewNew';
import ReviewQueue from './pages/ReviewQueue';
import ReviewTemplates from './pages/ReviewTemplates';
import Roles from './pages/Roles';
import SupplierLists from './pages/SupplierLists';
import Suppliers from './pages/Suppliers';
import Workflows from './pages/Workflows';
import WorkflowOverview from './pages/WorkflowOverview';

const COLLAPSE_KEY = 'navCollapsed';

export default function App() {
  const { user, loading, logout, can } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [theme, toggleTheme] = useTheme();
  const [notices, setNotices] = useState([]);
  const [tasks, setTasks] = useState({ plans: 0, adjustments: 0, suppliers: 0, evaluations: 0 });
  const [reviewPending, setReviewPending] = useState(0);
  const [feedbackPending, setFeedbackPending] = useState(0);
  const [reporting, setReporting] = useState(false);
  const { pathname } = useLocation();
  const closeReport = useCallback(() => setReporting(false), []);

  // Tài khoản quản trị không chấm điểm NCC.
  const isBusiness = !!user && !user.roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN');

  useEffect(() => {
    if (!user) return;
    api('/announcements').then((list) => setNotices(list.filter((a) => a.active))).catch(() => setNotices([]));
  }, [user, pathname]);

  useEffect(() => {
    if (!user) return;
    const count = (on, path) => (on ? api(path).then((list) => list.filter((x) => x.canDecide || x.canScore).length).catch(() => 0) : 0);
    Promise.all([
      count(can('budget_plan.view'), '/budget-plans?status=PENDING'),
      count(can('budget_adjustment.view'), '/budget-adjustments'),
      count(can('supplier.view'), '/suppliers'),
      count(isBusiness, '/supplier-evaluations'),
    ]).then(([plans, adjustments, suppliers, evaluations]) => setTasks({ plans, adjustments, suppliers, evaluations }));
  }, [user, pathname]);

  useEffect(() => {
    if (!user) {
      setReviewPending(0);
      return;
    }
    // Một hồ sơ có thể nằm ở cả hai danh sách: đếm theo id.
    Promise.all([
      can('review.submit', 'review.submit_contract') ? api('/review/cases?scope=mine') : [],
      can('review.finance', 'review.legal', 'review.coordinate', 'review.confirm', 'review.confirm_contract') ? api('/review/cases?scope=queue') : [],
    ])
      .then((lists) => setReviewPending(new Set(lists.flat().filter((c) => c.needsMyAction).map((c) => c.id)).size))
      .catch(() => setReviewPending(0));
  }, [user, pathname]);

  useEffect(() => {
    if (!user) {
      setFeedbackPending(0);
      return;
    }
    api('/feedback')
      .then((list) => setFeedbackPending(list.filter((f) => f.needsMyAction).length))
      .catch(() => setFeedbackPending(0));
  }, [user, pathname, reporting]);

  if (loading) return <main><Skeleton /></main>;
  if (!user) return <Login />;

  const canBudget = can('budget_plan.view');
  const canControl = can('budget_control.view');
  const canQueue = can('review.finance', 'review.legal', 'review.coordinate', 'review.audit', 'review.confirm', 'review.confirm_contract', 'review_case.approve');
  const canReview = canQueue || can('review.submit', 'review.submit_contract');
  const todo = [
    ['/plans', 'Phiếu dự toán chờ bạn duyệt', tasks.plans],
    ['/adjustments', 'Đề nghị điều chỉnh chờ bạn duyệt', tasks.adjustments],
    ['/suppliers', 'Nhà cung cấp chờ bạn duyệt', tasks.suppliers],
    ['/evaluations', 'Đánh giá NCC chờ bạn chấm hoặc duyệt', tasks.evaluations],
    [canQueue ? '/review/queue' : '/review', 'Hồ sơ rà soát cần bạn xử lý', reviewPending],
    ['/feedback', 'Báo lỗi cần bạn xử lý', feedbackPending],
  ].filter(([, , n]) => n > 0);

  // Nhóm theo luồng nghiệp vụ, trong nhóm xếp theo trình tự thao tác.
  const sections = [
    ['Ngân sách', [
      ['/dashboard', 'Tổng quan ngân sách', 'grid', canControl, <Dashboard />],
      ['/import', 'Nạp từ Excel', 'upload', can('budget_plan.import'), <Import />],
      ['/plans', 'Lập và duyệt phiếu', 'file', canBudget, <Plans />],
      ['/consolidation', 'Tổng hợp và áp dụng', 'list', canBudget, <Consolidation />],
      ['/adjustments', 'Điều chỉnh ngân sách', 'swap', can('budget_adjustment.view'), <Adjustments />],
    ]],
    ['Theo dõi chi tiêu', [
      ['/control', 'Số dư ngân sách', 'gauge', canControl, <Control />],
      ['/ledger', 'Lịch sử biến động', 'list', can('budget_ledger.view'), <Ledger />],
    ]],
    ['Nhà cung cấp', [
      ['/suppliers', 'Nhà cung cấp', 'building', can('supplier.view'), <Suppliers />],
      ['/supplier-lists', 'NCC theo Phòng ban', 'list', can('supplier_list.view'), <SupplierLists />],
      ['/criteria', 'Tiêu chí đánh giá', 'list', can('supplier.view', 'supplier_eval.manage'), <Criteria />],
      ['/evaluations', 'Đánh giá NCC', 'check', isBusiness || can('supplier_evaluation.view'), <Evaluations />],
    ]],
    ['Rà soát hồ sơ', [
      ['/review', 'Hồ sơ của tôi', 'file', can('review.submit', 'review.submit_contract'), <ReviewMine />],
      ['/review/queue', 'Hàng chờ rà soát', 'check', canQueue, <ReviewQueue />],
      ['/review/templates', 'Cấu hình mẫu thư', 'list', can('review.coordinate'), <ReviewTemplates />],
      ['/review/mail', 'Thư (giả lập)', 'mail', can('review.coordinate'), <ReviewMail />],
    ]],
    ['Cấu hình nghiệp vụ', [
      ['/quan-tri/org', 'Khối, Phòng ban', 'building', can('org.manage'), <Org />],
      ['/catalog', 'Danh mục', 'tag', can('catalog.manage', 'currency.manage'), <Catalog />],
      ['/quan-tri/users', 'Người dùng', 'users', can('user.manage', 'access.assign'), <AdminUsers />],
      ['/quan-tri/roles', 'Vai trò và quyền', 'lock', can('role.manage'), <Roles />],
      ['/quan-tri/workflows', 'Luồng phê duyệt', 'flow', can('workflow.configure'), <Workflows />],
      ['/quan-tri/workflow-overview', 'Tổng quan quy trình', 'gauge', can('workflow.configure'), <WorkflowOverview />],
      ['/quan-tri/delegations', 'Ủy quyền', 'key', can('budget_plan.approve', 'budget_adjustment.approve', 'supplier.approve', 'supplier_evaluation.approve', 'review_case.approve', 'delegation.revoke'), <Delegations />],
    ]],
    ['Hệ thống', [
      ['/quan-tri/announcements', 'Thông báo', 'megaphone', can('announcement.manage'), <Announcements />],
      ['/quan-tri/mail', 'Kết nối email', 'mail', can('mail.configure'), <MailSettings />],
      ['/quan-tri/deploy', 'Phiên bản và triển khai', 'upload', can('system.deploy'), <Deploy />],
      ['/quan-tri/monitoring', 'Giám sát hệ thống', 'gauge', can('system.monitor'), <Monitoring />],
      ['/quan-tri/audit', 'Nhật ký truy vết', 'history', can('audit.view'), <AuditLog />],
    ]],
    ['Hỗ trợ', [
      ['/feedback', can('feedback.manage') ? 'Xử lý báo lỗi' : 'Báo lỗi của tôi', 'bug', true, <Feedback />],
    ]],
  ]
    .map(([title, list]) => [title, list.filter((i) => i[3])])
    .filter(([, list]) => list.length);

  // Trang quyền liệt kê các chức năng ở trên nên được thêm sau.
  const myAccess = ['/my-access', 'Tài khoản của tôi', 'lock', true, <MyAccess sections={sections} />];
  const items = [...sections.flatMap(([, list]) => list), myAccess];
  // Lấy đường dẫn khớp dài nhất vì '/review' là tiền tố của '/review/queue'.
  const title = pathname.startsWith('/review/cases/')
    ? 'Chi tiết hồ sơ rà soát'
    : pathname === '/review/new' ? 'Gửi hồ sơ rà soát' : items.filter(([path]) => pathname.startsWith(path)).sort((a, b) => b[0].length - a[0].length)[0]?.[1] || 'eProcurement';

  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  };

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <img src={logo} alt="HSC" />
          <span>eProcurement<small>Mua sắm HSC</small></span>
        </div>
        <nav>
          {sections.map(([name, all]) => [name, name === 'Hỗ trợ' ? [...all, myAccess] : all]).map(([name, list]) => (
            <div key={name} className="nav-group">
              <h4>{name}</h4>
              {list.map(([path, label, icon]) => (
                <NavLink key={path} to={path} end={path === '/review'} className="nav-item" title={label}>
                  <Icon name={icon} size={18} /><span>{label}</span>
                  {path === '/feedback' && feedbackPending > 0 && <span className="count">{feedbackPending}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        {!isBusiness && <small className="version">Bản {COMMIT}<br />Build {__BUILD_DATE__}</small>}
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
          <LangSwitch />
          <Bell items={todo} />
          <Link className="user" to="/my-access" title="Tài khoản của tôi">
            <span className="avatar">{user.fullName.trim().charAt(0)}</span>
            <span>
              {user.fullName.replace(/\s*\(.*\)$/, '')}
              <small>{user.roles.map((r) => ROLE_LABEL[r] || r).join(', ')}</small>
            </span>
          </Link>
          <button type="button" className="icon-btn" onClick={() => void logout()} title="Đăng xuất" aria-label="Đăng xuất"><Icon name="logout" /></button>
        </header>
        <main>
          {notices.map((n) => (
            <div key={n.id} className={`notice ${n.level}`}><Icon name="megaphone" size={16} /><b>{n.title}</b><span>{n.body}</span></div>
          ))}
          <BudgetGuide path={pathname} allowed={items.map(([path]) => path)} />
          {/* Trang ngân sách đã có thanh hướng dẫn riêng ở trên. */}
          {!canBudgetGuide(pathname) && SCREEN_ABOUT[pathname] && <p className="screen-about">{SCREEN_ABOUT[pathname]}</p>}
          <div className="page" key={pathname}>
            <Routes>
              {items.map(([path, , , , page]) => <Route key={path} path={path} element={page} />)}
              {canBudget && <Route path="/plans/:id" element={<PlanDetail />} />}
              {can('review.submit', 'review.submit_contract') && <Route path="/review/new" element={<ReviewNew />} />}
              {canReview && <Route path="/review/cases/:id" element={<ReviewCase />} />}
              <Route path="/password" element={<Navigate to="/my-access" replace />} />
              <Route path="*" element={<Navigate to={items[0][0]} replace />} />
            </Routes>
          </div>
        </main>
      </div>
      {reporting && <ReportBug page={pathname} onClose={closeReport} />}
    </div>
  );
}
