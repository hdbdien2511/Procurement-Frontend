import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { Icon } from '../../icons';
import People from './People';

// Một vòng ngân sách. actions: [nhãn nút đúng như trên màn hình, việc nút đó làm].
const STAGES = [
  {
    title: 'Chuẩn bị kỳ', icon: 'clock', to: '/budget-cycles', screen: 'Kỳ ngân sách', role: 'FAD tổng hợp', people: 'preparers',
    actions: [['+ Tạo kỳ ngân sách', 'Mở năm ngân sách.'], ['Sửa hạn và ngưỡng', 'Đặt hạn nộp và ngưỡng phải giải trình.'], ['Nạp thực chi', 'Chọn tệp, xem trước theo mã và tháng, rồi xác nhận.']],
    result: 'Có hạn nộp và số thực chi năm trước để so sánh.',
  },
  {
    title: 'FAD chuẩn bị số dự kiến', icon: 'pencil', to: '/budget-cycles', screen: 'Kỳ ngân sách', role: 'FAD tổng hợp', people: 'preparers', optional: true,
    actions: [['Nhập số dự kiến', 'Tạo bản nháp của một Phòng ban và mở phiếu để nhập.'], ['Xem chi tiết', 'So từng mã: thực chi năm trước và số dự kiến.']],
    result: 'Bản nháp chỉ FAD thấy.',
  },
  {
    title: 'Trình và duyệt phát hành', icon: 'megaphone', to: '/budget-cycles', screen: 'Kỳ ngân sách', role: 'Người trình, rồi một người khác duyệt', people: 'both',
    actions: [['Chọn Phòng ban để phát hành', 'Người trình tích Phòng ban rồi bấm Trình phát hành.'], ['Xem số và duyệt', 'Người duyệt xem số từng mã rồi bấm Duyệt phát hành hoặc Trả lại.']],
    result: 'Phòng ban nhận phiếu, thư và thông báo.',
  },
  {
    title: 'Phòng ban lập dự toán', icon: 'file', to: '/plans', screen: 'Phiếu ngân sách', role: 'Lãnh đạo Phòng ban và người được giao',
    actions: [['Giao việc', 'Chia phần nhập cho nhân sự cấp dưới.'], ['Sửa', 'Nhập số, giải trình dòng lệch quá ngưỡng, đính minh chứng.'], ['Gửi duyệt', 'Gửi cả phiếu sang các bước duyệt.']],
    result: 'Phiếu chuyển sang chờ duyệt.',
  },
  {
    title: 'Rà soát và phê duyệt', icon: 'check', to: '/plans', screen: 'Phiếu ngân sách', role: 'Theo luồng đã cấu hình, xem trong từng phiếu',
    actions: [['Xác nhận phê duyệt', 'Đồng ý, phiếu sang bước kế.'], ['Trả lại', 'Ghi lý do, đơn vị sửa rồi gửi lại.']],
    result: 'Phiếu được duyệt hoặc quay lại đơn vị.',
  },
  {
    title: 'Tổng hợp, áp dụng và khóa kỳ', icon: 'lock', to: '/consolidation', screen: 'Tổng hợp', role: 'FAD ngân sách', people: 'preparers',
    actions: [['Xem tổng hợp', 'Gom số toàn công ty, lập gói trình cấp cao.'], ['Khóa kỳ', 'Khi không chờ thêm Phòng ban nào.']],
    result: 'Ngân sách được dùng để kiểm soát chi.',
  },
];

// Bản đồ quy trình trong Hướng dẫn nhanh. Người quản lý kỳ thấy đích danh người của kỳ đang mở.
export default function FlowMap({ allowed }) {
  const { can } = useAuth();
  const manage = can('budget_cycle.manage');
  const [people, setPeople] = useState(null);
  useEffect(() => {
    if (!manage) return;
    api('/budget-cycles')
      .then((list) => {
        const cycle = list.find((c) => c.status !== 'CLOSED') || list[0];
        return cycle ? api(`/budget-cycles/${cycle.id}/people`).then(setPeople) : null;
      })
      .catch(() => setPeople(null));
  }, [manage]);

  const names = (list) => list.map((p) => p.name);
  return (
    <section className="flow-map" aria-label="Quy trình các bước">
      <h3>Quy trình các bước</h3>
      <ol>
        {STAGES.map((stage, i) => (
          <li key={stage.title}>
            <b aria-hidden="true">{i + 1}</b>
            <div className="flow-card">
              <header>
                <Icon name={stage.icon} size={20} />
                <h4>{stage.title}{stage.optional && <span className="badge">Không bắt buộc</span>}</h4>
                {allowed.includes(stage.to) ? <Link to={stage.to}>{stage.screen}</Link> : <span className="muted">{stage.screen}</span>}
              </header>
              <p className="task-who"><span>Ai làm:</span> {stage.role}</p>
              {people && stage.people === 'preparers' && <p className="task-who"><People names={names(people.preparers)} /></p>}
              {people && stage.people === 'both' && (
                <>
                  <p className="task-who"><span>Trình:</span> <People names={names(people.preparers)} /></p>
                  <p className="task-who"><span>Duyệt:</span> <People names={names(people.approvers)} /></p>
                </>
              )}
              <ul>
                {stage.actions.map(([button, what]) => <li key={button}><span className="key">{button}</span><span>{what}</span></li>)}
              </ul>
              <p className="flow-result"><Icon name="check" size={16} /> <span>{stage.result}</span></p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
