import { Icon } from '../../icons';
import { Skeleton } from '../../ui';
import { day } from './flow';

const STATE = { done: 'Đã xong', current: 'Đang chờ xử lý', todo: 'Chưa đến', returned: 'Đã trả lại', rejected: 'Đã từ chối', cancelled: 'Đã hủy' };

export default function WorkflowProgressPanel({ status, route, steps, onAudit }) {
  const done = steps.filter((s) => s.state === 'done').length;
  return (
    <aside className="card wf-panel">
      <h3>Tiến trình xử lý{steps.length > 0 && <small>{`${done}/${steps.length} bước`}</small>}</h3>
      {!route && <Skeleton />}
      {route?.problem && <div className="alert warn">{route.problem}</div>}
      <ol className="wf-steps">
        {steps.map((s, i) => (
          <li key={s.key} className={`is-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
            <b aria-hidden="true">{s.state === 'done' ? <Icon name="check" size={14} /> : i + 1}</b>
            <div>
              <span>{s.name}</span>
              <small>{s.state === 'done' && s.at ? day(s.at) : s.state === 'current' && status === 'CHO_KY' ? 'Chờ ký duyệt' : STATE[s.state]}</small>
              {s.state === 'current' && s.dueAt && <small className={new Date(s.dueAt) < new Date() ? 'neg' : ''}>{`Hạn xử lý ${day(s.dueAt)}`}</small>}
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="outline wf-audit" onClick={onAudit}>
        <Icon name="history" size={16} /> Xem lịch sử chi tiết (Audit Trail) →
      </button>
      <small>Mở khi cần</small>
    </aside>
  );
}
