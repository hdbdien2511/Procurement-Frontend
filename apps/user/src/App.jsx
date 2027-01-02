import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SCREEN_ABOUT } from './about';
import { api } from './api';
import { useAuth } from './auth';
import { Icon } from './icons';
import { ROLE_LABEL, STATUS_LABEL } from './status';
import { useTheme, Skeleton } from './ui';
import { KpiCards, KpiSlot, MyWork, RailSlot, taskKpis } from './workspace';
import TopNav from './TopNav';
import BudgetGuide, { canBudgetGuide } from './pages/BudgetGuide';
import BudgetHome from './pages/BudgetHome';
import MyAccess from './pages/MyAccess';
import { COMMIT } from './version';
import Adjustments from './pages/Adjustments';
import AdminUsers from './pages/AdminUsers';
import Announcements from './pages/Announcements';
import AuditLog from './pages/AuditLog';
import BudgetCycles from './pages/BudgetCycles';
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
import Purchasing from './pages/Purchasing';
import Roadmap from './pages/Roadmap';
import { isStuck } from './pages/roadmapModel';
import ReportBug from './pages/ReportBug';
import ReviewCase from './pages/ReviewCase';
import ReviewCompare from './pages/ReviewCompare';
import ContractReport from './pages/ContractReport';
import ReviewMail from './pages/ReviewMail';
import ReviewMine from './pages/ReviewMine';
import ReviewNew from './pages/ReviewNew';
import ReviewQueue from './pages/ReviewQueue';
import ReviewTemplates from './pages/ReviewTemplates';
import ReviewRules from './pages/ReviewRules';
import ReviewSettings from './pages/ReviewSettings';
import ReviewValue from './pages/ReviewValue';
import Roles from './pages/Roles';
import SupplierAnnualList from './pages/SupplierAnnualList';
import SupplierLists from './pages/SupplierLists';
import Suppliers from './pages/Suppliers';
import Workflows from './pages/Workflows';
import WorkflowOverview from './pages/WorkflowOverview';

export default function App() {
  const { user, loading, logout, can } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const [notices, setNotices] = useState([]);
  const [work, setWork] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [reports, setReports] = useState(null);
  const [kpiSlot, setKpiSlot] = useState(null);
  const [railSlot, setRailSlot] = useState(null);
  const [news, setNews] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [stuck, setStuck] = useState(0);
  const { pathname } = useLocation();
  const closeReport = useCallback(() => setReporting(false), []);

  // Tài khoản quản trị không chấm điểm NCC.
  const isBusiness = !!user && !user.roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN');

  useEffect(() => {
    if (!user) return;
    api('/announcements').then((list) => setNotices(list.filter((a) => a.active))).catch(() => setNotices([]));
  }, [user, pathname]);

  // Việc được giao: lấy đúng các bản ghi đang chờ người dùng, kèm bước đang đứng trong luồng.
  useEffect(() => {
    if (!user) return;
    const pick = (on, path, make) => (on ? api(path).then(make).catch(() => []) : []);
    const steps = (x) => (x.flow || []).map((s, i) => ({ name: s.name, state: i < x.stepIndex ? 'done' : i === x.stepIndex ? 'current' : 'todo' }));
    Promise.all([
      pick(can('budget_plan.view'), '/budget-plans?status=PENDING', (l) => l.filter((p) => p.canDecide).map((p) => (
        { key: `p${p.id}`, group: 'plans', type: 'Phiếu dự toán', title: `#${p.id} ${p.division} ${p.year}`, to: `/plans/${p.id}`, steps: steps(p) }))),
      pick(can('budget_adjustment.view'), '/budget-adjustments', (l) => l.filter((a) => a.canDecide).map((a) => (
        { key: `a${a.id}`, group: 'adjustments', type: 'Điều chỉnh ngân sách', title: `#${a.id}`, to: '/adjustments', steps: steps(a) }))),
      pick(can('supplier.view'), '/suppliers', (l) => l.filter((x) => x.canDecide).map((x) => (
        { key: `s${x.id}`, group: 'suppliers', type: 'Nhà cung cấp', title: x.legalName, to: '/suppliers', steps: steps(x) }))),
      pick(isBusiness, '/supplier-evaluations', (l) => l.filter((e) => e.canDecide || e.canScore).map((e) => (
        { key: `e${e.id}`, group: 'evaluations', type: 'Đánh giá NCC', title: `#${e.id} ${e.supplierName || ''}`, to: '/evaluations', steps: steps(e) }))),
      pick(can('supplier_list.approve', 'supplier_list.decide'), '/supplier-list', (d) => [
        ...d.submissions.filter((x) => x.canDecide).map((x) => (
          { key: `l${x.id}`, group: 'lists', type: 'Danh sách NCC năm', title: `#${x.id} ${x.division || ''}`, to: '/supplier-annual', steps: steps(x) })),
        ...d.packages.filter((x) => x.canVote).map((x) => (
          { key: `v${x.id}`, group: 'lists', type: 'Danh sách NCC năm', title: `Gói #${x.id}`, to: '/supplier-annual' })),
      ]),
    ]).then((lists) => setWork(lists.flat()));
  }, [user, pathname]);

  useEffect(() => {
    if (!user) {
      setReviews(null);
      return;
    }
    // Một hồ sơ có thể nằm ở cả hai danh sách: gộp theo id.
    Promise.all([
      can('review.submit', 'review.submit_contract') ? api('/review/cases?scope=mine') : [],
      can('review.finance', 'review.legal', 'review.coordinate', 'review.confirm', 'review.confirm_contract', 'review_case.approve') ? api('/review/cases?scope=queue') : [],
    ])
      .then((lists) => setReviews([...new Map(lists.flat().filter((c) => c.needsMyAction).map((c) => [c.id, c])).values()].map((c) => (
        { key: `r${c.id}`, group: 'reviews', type: 'Hồ sơ rà soát', title: `${c.code} ${c.title}`, to: `/review/cases/${c.id}`, steps: [{ name: STATUS_LABEL[c.status] || c.status, state: 'current' }] }))))
      .catch(() => setReviews([]));
  }, [user, pathname]);

  const loadNews = useCallback(() => {
    const reviews = user && can('review.submit', 'review.submit_contract', 'review.finance', 'review.legal', 'review.coordinate', 'review.audit', 'review.confirm', 'review.confirm_contract', 'review_case.approve');
    if (!reviews) return setNews(null);
    return api('/review/notifications').then(setNews).catch(() => setNews(null));
  }, [user]);
  useEffect(() => { loadNews(); }, [loadNews, pathname]);
  const readNews = (id) => api('/review/notifications/read', { method: 'POST', body: { id } }).then(loadNews).catch(() => {});

  useEffect(() => {
    if (!user) {
      setReports(null);
      return;
    }
    api('/feedback')
      .then((list) => setReports(list.filter((f) => f.needsMyAction).map((f) => (
        { key: `f${f.id}`, group: 'feedback', type: 'Báo lỗi', title: `#${f.id} ${f.title}`, to: '/feedback', steps: [{ name: STATUS_LABEL[f.status] || f.status, state: 'current' }] }))))
      .catch(() => setReports([]));
  }, [user, pathname, reporting]);

  // Chuông trên thanh ngang báo cả việc agent đang kẹt cho quản trị hệ thống.
  useEffect(() => {
    if (!user || !can('system.monitor')) {
      setStuck(0);
      return;
    }
    api('/roadmap').then((d) => setStuck(d.tasks.filter(isStuck).length)).catch(() => setStuck(0));
  }, [user, pathname]);

  if (loading) return <main><Skeleton /></main>;
  if (!user) return <Login />;

  const myTasks = work && reviews && reports ? [...work, ...reviews, ...reports] : null;
  const pendingOf = (group) => (myTasks || []).filter((t) => t.group === group).length;
  const feedbackPending = pendingOf('feedback');
  const canBudget = can('budget_plan.view');
  const canControl = can('budget_control.view');
  const canQueue = can('review.finance', 'review.legal', 'review.coordinate', 'review.audit', 'review.confirm', 'review.confirm_contract', 'review_case.approve');
  const canReview = canQueue || can('review.submit', 'review.submit_contract');
  const todo = [
    ['/plans', 'Phiếu dự toán chờ bạn duyệt', pendingOf('plans')],
    ['/adjustments', 'Đề nghị điều chỉnh chờ bạn duyệt', pendingOf('adjustments')],
    ['/suppliers', 'Nhà cung cấp chờ bạn duyệt', pendingOf('suppliers')],
    ['/evaluations', 'Đánh giá NCC chờ bạn chấm hoặc duyệt', pendingOf('evaluations')],
    ['/supplier-annual', 'Danh sách NCC năm chờ bạn duyệt', pendingOf('lists')],
    [canQueue ? '/review/queue' : '/review', 'Hồ sơ rà soát cần bạn xử lý', pendingOf('reviews')],
    ['/feedback', 'Báo lỗi cần bạn xử lý', feedbackPending],
    ['/quan-tri/roadmap', 'Việc roadmap đang kẹt', stuck],
  ].filter(([, , n]) => n > 0);

  // Nhóm theo luồng nghiệp vụ, trong nhóm xếp theo trình tự thao tác.
  const sections = [
    ['Ngân sách', [
      ['/dashboard', 'Tổng quan ngân sách', 'grid', canControl, <Dashboard tasks={myTasks} />],
      ['/budget-overview', 'Tổng quan kỳ ngân sách', 'flow', canBudget, null],
      ['/budget-cycles', 'Kỳ ngân sách', 'history', can('budget_cycle.manage'), <BudgetCycles />],
      ['/import', 'Nạp từ Excel', 'upload', can('budget_plan.import'), <Import />],
      ['/plans', 'Lập và duyệt phiếu', 'file', canBudget, <Plans />],
      ['/consolidation', 'Tổng hợp và áp dụng', 'list', canBudget, <Consolidation />],
      ['/adjustments', 'Điều chỉnh ngân sách', 'swap', can('budget_adjustment.view'), <Adjustments />],
    ]],
    ['Theo dõi chi tiêu', [
      ['/purchasing', 'Đề nghị chi', 'file', user.divisions.length > 0 || can('catalog.manage'), <Purchasing />],
      ['/control', 'Số dư ngân sách', 'gauge', canControl, <Control />],
      ['/ledger', 'Lịch sử biến động', 'list', can('budget_ledger.view'), <Ledger />],
    ]],
    ['Nhà cung cấp', [
      ['/suppliers', 'Nhà cung cấp', 'building', can('supplier.view'), <Suppliers />],
      ['/supplier-lists', 'NCC theo Phòng ban', 'list', can('supplier_list.view'), <SupplierLists />],
      ['/supplier-annual', 'Duyệt danh sách NCC năm', 'check', can('supplier_list.view'), <SupplierAnnualList />],
      ['/criteria', 'Tiêu chí đánh giá', 'list', can('supplier.view', 'supplier_eval.manage'), <Criteria />],
      ['/evaluations', 'Đánh giá NCC', 'check', isBusiness || can('supplier_evaluation.view'), <Evaluations />],
    ]],
    ['Rà soát hồ sơ', [
      ['/review', 'Hồ sơ của tôi', 'file', can('review.submit', 'review.submit_contract'), <ReviewMine />],
      ['/review/queue', 'Hàng chờ rà soát', 'check', canQueue, <ReviewQueue />],
      ['/contracts', 'Theo dõi hợp đồng', 'gauge', can('review.finance', 'review.legal', 'review.coordinate', 'review.audit', 'review.confirm_contract'), <ContractReport />],
      ['/review/value', 'Giá trị rà soát', 'list', can('review.coordinate', 'review.audit'), <ReviewValue />],
      ['/review/rules', 'Quy tắc rà soát', 'list', can('review.coordinate'), <ReviewRules />],
      ['/review/templates', 'Cấu hình mẫu thư', 'list', can('review.coordinate'), <ReviewTemplates />],
      ['/review/settings', 'Hạn xử lý và ngày nghỉ', 'history', can('review.coordinate'), <ReviewSettings />],
      ['/review/mail', 'Thư (giả lập)', 'mail', can('review.coordinate'), <ReviewMail />],
    ]],
    ['Cấu hình nghiệp vụ', [
      ['/quan-tri/org', 'Khối, Phòng ban', 'building', can('org.manage'), <Org />],
      ['/catalog', 'Danh mục', 'tag', can('catalog.manage', 'currency.manage'), <Catalog />],
      ['/quan-tri/users', 'Người dùng', 'users', can('user.manage', 'access.assign'), <AdminUsers />],
      ['/quan-tri/roles', 'Vai trò và quyền', 'lock', can('role.manage'), <Roles />],
      ['/quan-tri/workflows', 'Luồng phê duyệt', 'flow', can('workflow.configure'), <Workflows />],
      ['/quan-tri/workflow-overview', 'Tổng quan quy trình', 'gauge', can('workflow.configure'), <WorkflowOverview />],
      ['/quan-tri/delegations', 'Ủy quyền', 'key', can('budget_plan.approve', 'budget_adjustment.approve', 'supplier.approve', 'supplier_evaluation.approve', 'supplier_list.approve', 'review_case.approve', 'delegation.revoke'), <Delegations />],
    ]],
    ['Hệ thống', [
      ['/quan-tri/announcements', 'Thông báo', 'megaphone', can('announcement.manage'), <Announcements />],
      ['/quan-tri/mail', 'Kết nối email', 'mail', can('mail.configure'), <MailSettings />],
      ['/quan-tri/deploy', 'Phiên bản và triển khai', 'upload', can('system.deploy'), <Deploy />],
      ['/quan-tri/monitoring', 'Giám sát hệ thống', 'gauge', can('system.monitor'), <Monitoring />],
      ['/quan-tri/audit', 'Nhật ký truy vết', 'history', can('audit.view'), <AuditLog />],
      ['/quan-tri/roadmap', 'Roadmap', 'flow', can('system.monitor'), <Roadmap />],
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
  // Trang tổng quan cần biết người dùng mở được màn nào nên gắn sau.
  const overview = items.find(([path]) => path === '/budget-overview');
  if (overview) overview[4] = <BudgetHome allowed={items.map(([path]) => path)} />;
  // Lấy đường dẫn khớp dài nhất vì '/review' là tiền tố của '/review/queue'.
  const match = items.filter(([path]) => pathname.startsWith(path)).sort((a, b) => b[0].length - a[0].length)[0];
  const isDetail = pathname.startsWith('/review/cases/') || /^\/plans\/./.test(pathname);
  const title = pathname.startsWith('/review/cases/')
    ? 'Chi tiết hồ sơ rà soát'
    : pathname === '/review/new' ? 'Gửi hồ sơ rà soát' : match?.[1] || 'eProcurement';

  // Các màn tự chia cột: không dựng cột KPI và việc được giao chung.
  const ownLayout = isDetail || ['/budget-cycles', '/dashboard', '/quan-tri/workflows'].includes(pathname);

  // Tab trên cùng gom các nhóm ở trên; "Tổng quan" đứng riêng, "Hỗ trợ" nằm trong menu tài khoản.
  const all = Object.fromEntries(sections);
  const dashboard = all['Ngân sách']?.filter(([path]) => path === '/dashboard') || [];
  const tabs = [
    ['Tổng quan', [['Tổng quan', dashboard]]],
    ['Ngân sách (QT-02)', [['Ngân sách', all['Ngân sách']?.filter(([path]) => path !== '/dashboard')]], overview?.[0]],
    ['Chi tiêu', [['Theo dõi chi tiêu', all['Theo dõi chi tiêu']]]],
    ['Nhà cung cấp', [['Nhà cung cấp', all['Nhà cung cấp']]]],
    ['Rà soát hồ sơ', [['Rà soát hồ sơ', all['Rà soát hồ sơ']]]],
    ['Cấu hình', [['Cấu hình nghiệp vụ', all['Cấu hình nghiệp vụ']], ['Hệ thống', all['Hệ thống']]]],
  ]
    .map(([name, groups, home]) => ({ name, home, groups: groups.filter(([, list]) => list?.length) }))
    .filter((t) => t.groups.length)
    // Số việc đang chờ của tab: cộng các mục trên chuông thuộc đường dẫn trong tab.
    .map((t) => {
      const paths = new Set(t.groups.flatMap(([, list]) => list.map(([path]) => path)));
      return { ...t, badge: todo.reduce((sum, [path, , n]) => sum + (paths.has(path) ? n : 0), 0) };
    });

  const tab = tabs.find((t) => t.groups.some(([, list]) => list.some(([path]) => path === match?.[0])));
  const crumb = !isDetail && (
    <>
      {tab && tab.name !== title && <><span>{tab.name}</span><span aria-hidden="true">/</span></>}
      <b>{title}</b>
    </>
  );

  return (
    <div className="shell">
      <TopNav
        screens={items}
        tabs={tabs}
        active={match?.[0]}
        crumb={crumb}
        todo={todo} news={news} onRead={readNews}
        theme={theme}
        onTheme={toggleTheme}
        onReport={() => setReporting(true)}
        user={user}
        roles={user.roles.map((r) => ROLE_LABEL[r] || r).join(', ')}
        account={[myAccess, ...(all['Hỗ trợ'] || [])]}
        pending={feedbackPending}
        version={!isBusiness && <small className="version">Bản {COMMIT}<br />Build {__BUILD_DATE__}</small>}
        onLogout={() => void logout()}
      />
      <main>
        {crumb && <div className="crumbs page-crumbs">{crumb}</div>}
        {notices.map((n) => (
          <div key={n.id} className={`notice ${n.level}`}><Icon name="megaphone" size={16} /><b>{n.title}</b><span>{n.body}</span></div>
        ))}
        <BudgetGuide path={pathname} />
        {/* Trang ngân sách đã có nút xem hướng dẫn riêng ở trên. */}
        {!canBudgetGuide(pathname) && SCREEN_ABOUT[pathname] && <p className="screen-about">{SCREEN_ABOUT[pathname]}</p>}
        {/* Hai cột: khu làm việc bên trái; thẻ KPI và việc được giao bên phải.
            Màn chi tiết và màn Kỳ ngân sách tự chia cột nên chỉ có hàng thẻ phía trên. */}
        <div className={`frame ${ownLayout ? 'solo' : ''}`}>
        <div className="page" key={pathname}>
          <KpiSlot.Provider value={kpiSlot}>
          <RailSlot.Provider value={railSlot}>
          <Routes>
            {items.map(([path, , , , page]) => <Route key={path} path={path} element={page} />)}
            {canBudget && <Route path="/plans/:id" element={<PlanDetail />} />}
            {can('review.submit', 'review.submit_contract') && <Route path="/review/new" element={<ReviewNew />} />}
            {canReview && <Route path="/review/cases/:id" element={<ReviewCase />} />}
            {canReview && <Route path="/review/cases/:id/compare" element={<ReviewCompare />} />}
            <Route path="/password" element={<Navigate to="/my-access" replace />} />
            <Route path="*" element={<Navigate to={items[0][0]} replace />} />
          </Routes>
          </RailSlot.Provider>
          </KpiSlot.Provider>
        </div>
        <aside className="frame-rail">
          <div className="kpi-slot" ref={setKpiSlot} />
          {!ownLayout && myTasks && <div className="kpi-default"><KpiCards items={taskKpis(myTasks)} /></div>}
          {!ownLayout && <MyWork tasks={myTasks} />}
          <div ref={setRailSlot} />
        </aside>
        </div>
      </main>
      {reporting && <ReportBug page={pathname} onClose={closeReport} />}
    </div>
  );
}
