import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import HELP from '../budgetHelp';
import { Badge } from '../status';

const HIDE_KEY = 'budgetGuideHidden';

// Năm chặng của một vòng ngân sách. Các bước duyệt cụ thể theo luồng cấu hình, xem trong từng phiếu.
const STEPS = [
  ['/plans', 'Lập phiếu', 'Đơn vị đề xuất'],
  ['/plans', 'Rà soát và duyệt', 'Theo luồng đã cấu hình'],
  ['/consolidation', 'Tổng hợp và áp dụng', 'FAD ngân sách'],
  ['/control', 'Số dư ngân sách', 'Mọi người được xem'],
  ['/adjustments', 'Điều chỉnh khi cần', 'Đơn vị lập, cấp trên duyệt'],
];

const CURRENT = {
  '/dashboard': [3], '/budget-cycles': [0], '/import': [0], '/plans': [0, 1], '/plans/:id': [0, 1],
  '/consolidation': [2], '/control': [3], '/adjustments': [4], '/ledger': [3],
};

const STATUSES = [
  ['DRAFT', 'Phiếu đang soạn, chưa gửi ai.'],
  ['PENDING', 'Đã gửi, đang chờ người duyệt ở bước hiện tại.'],
  ['RETURNED', 'Người duyệt gửi về để sửa rồi gửi lại.'],
  ['APPROVED', 'Đã duyệt xong, chờ áp dụng chính thức.'],
  ['ACTIVE', 'Ngân sách đang được dùng để kiểm soát chi.'],
  ['REJECTED', 'Kết thúc, không sửa lại được.'],
  ['CANCELLED', 'Hồ sơ lỗi đã bị hủy.'],
];

const routeOf = (path) => path.replace(/^\/plans\/\d+$/, '/plans/:id');

export const canBudgetGuide = (path) => Boolean(CURRENT[routeOf(path)]);

// Chọn sẵn vai trò theo quyền. Người có nhiều quyền vẫn bấm xem được vai khác.
function Roles({ roles }) {
  const { can } = useAuth();
  const mine = (r) => !r.perms.length || can(...r.perms);
  const [picked, setPicked] = useState(null);
  const current = roles.find((r) => r.key === picked) || roles.find(mine) || roles[0];
  return (
    <>
      {roles.length > 1 && (
        <div className="tabs" role="group" aria-label="Chọn vai trò của bạn">
          {roles.map((r) => (
            <button key={r.key} type="button" className={r.key === current.key ? 'on' : ''} aria-pressed={r.key === current.key} onClick={() => setPicked(r.key)}>{r.label}</button>
          ))}
        </div>
      )}
      <ol className="help-steps">
        {current.steps.map(([title, detail]) => <li key={title}><b>{title}</b><p>{detail}</p></li>)}
      </ol>
    </>
  );
}

export default function BudgetGuide({ path, allowed }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === '1');
  const route = routeOf(path);
  const current = CURRENT[route];
  if (!current) return null;
  const toggle = () => {
    localStorage.setItem(HIDE_KEY, hidden ? '0' : '1');
    setHidden(!hidden);
  };
  if (hidden) return <button type="button" className="outline guide-show" onClick={toggle}>Hiện hướng dẫn thao tác</button>;

  const help = HELP[route];
  return (
    <section className="card guide" aria-label="Hướng dẫn thao tác">
      <div className="guide-head">
        <div>
          <b>{help ? help.title : 'Xem nhanh cả công ty đã dùng bao nhiêu ngân sách.'}</b>
          <small>{help ? help.purpose : 'Mở tab "Chi tiêu" để xem từng dòng.'}</small>
        </div>
        <button type="button" className="outline" onClick={toggle}>Ẩn hướng dẫn</button>
      </div>
      <ol className="guide-steps">
        {STEPS.map(([to, label, who], i) => {
          const body = <><b>{i + 1}</b><span><span>{label}</span><small>{who}</small></span></>;
          return (
            <li key={label} className={current.includes(i) ? 'current' : ''} aria-current={current.includes(i) ? 'step' : undefined}>
              {allowed.includes(to) ? <Link to={to}>{body}</Link> : <div>{body}</div>}
            </li>
          );
        })}
      </ol>
      {help && <Roles key={route} roles={help.roles} />}
      {help?.faq.length > 0 && (
        <details>
          <summary>Lỗi thường gặp và cách xử lý</summary>
          <dl className="role-guide">
            {help.faq.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
          </dl>
        </details>
      )}
      {(route === '/plans' || route === '/plans/:id') && (
        <details>
          <summary>Ý nghĩa các trạng thái</summary>
          <dl className="role-guide">
            {STATUSES.map(([code, text]) => <div key={code}><dt><Badge status={code} /></dt><dd>{text}</dd></div>)}
          </dl>
        </details>
      )}
    </section>
  );
}
