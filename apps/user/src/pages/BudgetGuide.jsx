import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import HELP from '../budgetHelp';
import VISUAL from '../budgetVisual';
import { Icon } from '../icons';
import { Badge } from '../status';
import { Modal } from '../ui';
import GuideShot from './GuideShot';

// Các chặng của một vòng ngân sách, hiện ở trang Tổng quan kỳ. Bước duyệt cụ thể theo luồng cấu hình, xem trong từng phiếu.
const STEPS = [
  ['/budget-cycles', 'Mở kỳ và phát hành', 'FAD ngân sách', 'Đặt hạn, nạp số so sánh, giao phiếu cho Phòng ban.'],
  ['/plans', 'Lập phiếu', 'Đơn vị đề xuất', 'Nhập số, giải trình dòng lệch, đính minh chứng.'],
  ['/plans', 'Rà soát và duyệt', 'Theo luồng đã cấu hình', 'Từng cấp duyệt. Bị trả lại thì sửa và gửi lại.'],
  ['/consolidation', 'Tổng hợp và áp dụng', 'FAD ngân sách', 'Gom số toàn công ty, trình cấp cao rồi áp dụng.'],
  ['/control', 'Số dư ngân sách', 'Mọi người được xem', 'Theo dõi đã dùng, tạm giữ và còn lại.'],
  ['/adjustments', 'Điều chỉnh khi cần', 'Đơn vị lập, cấp trên duyệt', 'Bổ sung hoặc chuyển ngân sách giữa năm.'],
];

// Màn có hướng dẫn thao tác. Trang Tổng quan kỳ gộp hướng dẫn của tất cả.
const GUIDED = ['/budget-cycles', '/plans', '/plans/:id', '/consolidation', '/control', '/adjustments', '/import', '/ledger'];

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

export const canBudgetGuide = (path) => GUIDED.includes(routeOf(path));

// Chọn sẵn vai trò theo quyền. Người có nhiều quyền vẫn bấm xem được vai khác.
function Roles({ route, roles }) {
  const { can } = useAuth();
  const mine = (r) => !r.perms.length || can(...r.perms);
  const [picked, setPicked] = useState(null);
  const current = roles.find((r) => r.key === picked) || roles.find(mine) || roles[0];
  const shots = VISUAL[route]?.[current.key] || [];
  return (
    <>
      {roles.length > 1 && (
        <div className="tabs" role="group" aria-label="Chọn vai trò của bạn">
          {roles.map((r) => (
            <button key={r.key} type="button" className={r.key === current.key ? 'on' : ''} aria-pressed={r.key === current.key} onClick={() => setPicked(r.key)}>{r.label}</button>
          ))}
        </div>
      )}
      <ol className="shot-steps">
        {current.steps.map(([title, detail], i) => (
          <li key={title}>
            <div className="shot-title"><b>{i + 1}</b><span>{title}</span></div>
            {shots[i] && <GuideShot at={shots[i][0]} icon={shots[i][1]} label={shots[i][2]} />}
            <details>
              <summary>Chi tiết</summary>
              <p>{detail}</p>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
}

function Faq({ help }) {
  if (!help.faq.length) return null;
  return (
    <details>
      <summary>Lỗi thường gặp và cách xử lý</summary>
      <dl className="role-guide">
        {help.faq.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
      </dl>
    </details>
  );
}

function Statuses() {
  return (
    <details>
      <summary>Ý nghĩa các trạng thái</summary>
      <dl className="role-guide">
        {STATUSES.map(([code, text]) => <div key={code}><dt><Badge status={code} /></dt><dd>{text}</dd></div>)}
      </dl>
    </details>
  );
}

export function ProcessSteps({ allowed }) {
  return (
    <section className="card guide">
      <h3>Quy trình các bước</h3>
      <ol className="guide-steps">
        {STEPS.map(([to, label, who, what], i) => {
          const body = <><b>{i + 1}</b><span><span>{label}</span><small>{who}</small><small>{what}</small></span></>;
          return <li key={label}>{allowed.includes(to) ? <Link to={to}>{body}</Link> : <div>{body}</div>}</li>;
        })}
      </ol>
    </section>
  );
}

// Nút mở cửa sổ hướng dẫn. Không truyền route thì chọn màn muốn xem trong các màn người dùng mở được.
export function GuideButton({ route, allowed = [] }) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState(null);
  const topics = route ? [] : Object.keys(HELP).filter((path) => allowed.includes(path));
  const shown = route || (topics.includes(topic) ? topic : topics[0]);
  const help = HELP[shown];
  return (
    <>
      <button type="button" className="outline" onClick={() => setOpen(true)}><Icon name="help" size={16} /> Hướng dẫn nhanh</button>
      {open && help && (
        <Modal drawer title={route ? help.title : 'Hướng dẫn quy trình ngân sách'} onClose={() => setOpen(false)}>
          <div className="guide">
            {!route && <ProcessSteps allowed={allowed} />}
            {!route && (
              <div className="shot-topics" role="group" aria-label="Chọn màn cần hướng dẫn">
                {topics.map((path) => (
                  <button key={path} type="button" className={path === shown ? 'on' : ''} aria-pressed={path === shown} onClick={() => setTopic(path)}>
                    <Icon name={VISUAL[path]?.icon || 'file'} size={20} /><span>{HELP[path].title}</span>
                  </button>
                ))}
              </div>
            )}
            <Roles key={shown} route={shown} roles={help.roles} />
            <Faq help={help} />
            {shown.startsWith('/plans') && <Statuses />}
          </div>
        </Modal>
      )}
    </>
  );
}

export default function BudgetGuide({ path }) {
  const route = routeOf(path);
  // Màn chi tiết phiếu đặt nút cạnh tiêu đề, để Flowbar nằm sát thanh trên.
  if (route === '/plans/:id' || !GUIDED.includes(route) || !HELP[route]) return null;
  return <div className="guide-show"><GuideButton key={route} route={route} /></div>;
}
