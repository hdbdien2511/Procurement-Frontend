import { useState } from 'react';
import { Link } from 'react-router-dom';

const HIDE_KEY = 'budgetGuideHidden';

// Năm bước của một vòng ngân sách. Bước rà soát và ký làm ngay trên danh sách phiếu.
const STEPS = [
  ['/plans', 'Lập phiếu', 'Đơn vị đề xuất'],
  ['/plans', 'Rà soát và ký', 'Người rà soát, FAD xác nhận bản ký'],
  ['/consolidation', 'Tổng hợp và áp dụng', 'FAD ngân sách'],
  ['/control', 'Theo dõi chi tiêu', 'Mọi người được xem'],
  ['/adjustments', 'Điều chỉnh khi cần', 'Đơn vị lập, cấp trên duyệt'],
];

// Mỗi trang: các bước đang đứng, trang để làm gì, nên làm gì tiếp.
const PAGES = {
  '/dashboard': [[3], 'Xem nhanh cả công ty đã dùng bao nhiêu ngân sách.', 'Bấm vào "Theo dõi chi tiêu" để xem từng dòng.'],
  '/import': [[0], 'Đưa ngân sách từ file Excel theo mẫu vào hệ thống.', 'Tải file mẫu, điền, nạp lên, kiểm tra lỗi rồi mở phiếu nháp để gửi duyệt.'],
  '/plans': [[0, 1], 'Danh sách phiếu dự toán của từng Phòng ban theo năm.', 'Phiếu Nháp hoặc Trả lại thì sửa rồi gửi duyệt. Phiếu Chờ duyệt thì người đến lượt mở ra để rà soát; Chờ ký thì đính bản đã ký.'],
  '/consolidation': [[2], 'Cộng dự toán mọi Phòng ban, biết đơn vị nào chưa nộp.', 'Khi cấp trên đã phê duyệt, bấm áp dụng để số liệu bắt đầu có hiệu lực.'],
  '/control': [[3], 'Mỗi dòng ngân sách còn lại bao nhiêu.', 'Còn lại = Dự toán trừ Tạm giữ (đang chờ mua) trừ Thực chi (đã thanh toán).'],
  '/adjustments': [[4], 'Xin bổ sung, chuyển tiền giữa hai dòng, hoặc giảm ngân sách.', 'Lập đề nghị, nêu lý do, chờ duyệt. Số liệu chỉ đổi khi được duyệt.'],
  '/ledger': [[3], 'Lịch sử từng lần tăng, giảm, tạm giữ, thực chi.', 'Dùng khi cần giải thích vì sao số còn lại thay đổi.'],
};

export const canBudgetGuide = (path) => Boolean(PAGES[path]);

export default function BudgetGuide({ path, allowed }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === '1');
  const page = PAGES[path];
  if (!page) return null;
  const toggle = () => {
    localStorage.setItem(HIDE_KEY, hidden ? '0' : '1');
    setHidden(!hidden);
  };
  if (hidden) return <button type="button" className="outline guide-show" onClick={toggle}>Hiện hướng dẫn ngân sách</button>;

  const [current, purpose, action] = page;
  return (
    <section className="card guide" aria-label="Hướng dẫn ngân sách">
      <div className="guide-head">
        <div>
          <b>{purpose}</b>
          <small>{action}</small>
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
    </section>
  );
}
