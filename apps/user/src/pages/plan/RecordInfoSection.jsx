import { money } from '../../api';
import { Badge } from '../../status';
import { day } from './flow';

const Item = ({ label, wide, children }) => (
  <div className={wide ? 'span-2' : undefined}><dt>{label}</dt><dd>{children}</dd></div>
);

export default function RecordInfoSection({ d, total, division, route }) {
  const levels = [...new Set(d.lines.map((l) => l.budgetLevel).filter(Boolean))];
  const sla = (route?.steps || []).reduce((sum, s) => sum + (s.slaDays || 0), 0);
  const due = d.status === 'PENDING' ? route?.steps.find((s) => s.state === 'current')?.dueAt : null;
  return (
    <section className="card">
      <h3>Thông tin hồ sơ</h3>
      <dl className="plan-info">
        <Item label="Mã phiếu">{`#${d.id}`}</Item>
        <Item label="Khối đề xuất">{division?.name || d.division}{division?.groupName && <small>{division.groupName}</small>}</Item>
        <Item label="Ngày tạo">{day(d.createdAt)}</Item>
        <Item label="Trạng thái"><Badge status={d.status} /></Item>
        <Item label="Tổng giá trị"><strong className="plan-total">{`${money(total)} VND`}</strong></Item>
        {levels.length > 0 && <Item label="Mục chi phí">{levels.slice(0, 3).join(', ')}{levels.length > 3 && <small>{`và ${levels.length - 3} mục khác`}</small>}</Item>}
        {d.createdByName && <Item label="Người lập">{d.createdByName}</Item>}
        {(sla > 0 || due) && (
          <Item label="SLA tổng">
            {sla ? `${sla} ngày làm việc` : '-'}
            {due && <small className={new Date(due) < new Date() ? 'neg' : ''}>{`Bước hiện tại hạn ${day(due)}`}</small>}
          </Item>
        )}
        {d.note && <Item label="Ghi chú" wide>{d.note}</Item>}
      </dl>
    </section>
  );
}
