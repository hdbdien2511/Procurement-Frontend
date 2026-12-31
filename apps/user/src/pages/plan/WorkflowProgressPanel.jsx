import { Icon } from '../../icons';
import { Skeleton } from '../../ui';
import { day } from './flow';

const STATE = { done: 'Đã xong', current: 'Đang chờ xử lý', todo: 'Chưa đến', returned: 'Đã trả lại', rejected: 'Đã từ chối', cancelled: 'Đã hủy' };

// Process Flowbar (design-system 4.2): bước chạy ngang theo luồng đã cấu hình của hồ sơ.
export default function WorkflowProgressPanel({ status, route, steps, onAudit }) {
  const done = steps.filter((s) => s.state === 'done').length;
  return (
    <section className="card flowbar" aria-label="Tiến trình xử lý">
      {!route && <Skeleton />}
      {route?.problem && <div className="alert warn">{route.problem}</div>}
      <ol className="wf-steps">
        {steps.map((s, i) => (
          <li key={s.key} className={`is-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
            <b aria-hidden="true">{s.state === 'done' ? <Icon name="check" size={14} /> : i + 1}</b>
            <div>
              <span>{s.name}</span>
              <small className="wf-state">
                {s.state === 'done' && s.at ? day(s.at) : s.state === 'current' && status === 'CHO_KY' ? 'Chờ ký duyệt' : STATE[s.state]}
              </small>
              {s.state === 'current' && s.dueAt && <small className={new Date(s.dueAt) < new Date() ? 'late' : ''}>{`Hạn xử lý ${day(s.dueAt)}`}</small>}
            </div>
          </li>
        ))}
      </ol>
      <div className="flow-end">
        {steps.length > 0 && <small>{`Hồ sơ đã qua ${done}/${steps.length} bước`}</small>}
        <button type="button" className="link-btn" onClick={onAudit}>Xem lịch sử chi tiết (Audit Trail) →</button>
      </div>
    </section>
  );
}
