import { Duty, ROLE_LABEL } from '../../status';
import { Modal } from '../../ui';
import { dayTime } from './flow';

const ACTION = { APPROVE: 'Duyệt', RETURN: 'Trả lại', REJECT: 'Từ chối', CANCEL: 'Hủy', EXTERNAL_RECORD: 'Ghi nhận ký ngoài', EXTERNAL_CONFIRM: 'Xác nhận bằng chứng', EXTERNAL_REJECT: 'Từ chối bằng chứng', ADJUST: 'FAD điều chỉnh số' };

const Row = ({ label, children }) => (children ? <p><span>{label}</span><span>{children}</span></p> : null);

// Mới nhất ở trên: bước chưa đến, bước đang chờ, rồi các việc đã làm.
export default function AuditTrailDrawer({ d, steps, onClose, onDownload }) {
  const open = steps.filter((s) => s.state === 'current' || s.state === 'todo').reverse();
  const slaOf = (a) => steps.find((s) => s.at && Math.abs(new Date(s.at) - new Date(a.createdAt)) < 5000);
  const events = d.approvals.map((a) => ({
    key: a.id, at: a.createdAt, title: ROLE_LABEL[a.step] || a.step, kind: a.kind, who: a.actorName,
    action: ACTION[a.decision] || a.decision, comment: a.comment, sla: slaOf(a),
    files: d.signedFiles.filter((f) => a.comment?.includes(f.name)),
  }));
  if (d.submittedAt) {
    events.push({ key: 'submit', at: d.submittedAt, title: steps[0]?.name || 'Lập và gửi hồ sơ', kind: 'L', who: d.createdByName, action: 'Gửi duyệt', files: [] });
  }
  events.sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <Modal title="Lịch sử xử lý" drawer onClose={onClose}>
      <ol className="audit-trail">
        {open.map((s) => (
          <li key={s.key} className={`is-${s.state}`}>
            <h4>{s.name}{s.mine && <span className="flow-mine">{s.state === 'current' ? 'Đến lượt bạn' : 'Bạn xử lý bước này'}</span>}</h4>
            <Row label="Trạng thái">{s.state === 'current' ? 'Đang chờ xử lý' : 'Chưa đến'}</Row>
            <Row label="Người xử lý">{s.people.join(', ') || 'Chưa có người đủ điều kiện'}</Row>
            <Row label="Vai trò">{s.role && (ROLE_LABEL[s.role] || s.roleName || s.role)}</Row>
            <Row label="Hạn SLA">{s.dueAt ? dayTime(s.dueAt) : s.slaDays ? `${s.slaDays} ngày làm việc` : null}</Row>
          </li>
        ))}
        {events.map((e) => (
          <li key={e.key} className={e.action === 'Trả lại' || e.action === 'Từ chối' ? 'is-returned' : 'is-done'}>
            <h4><Duty kind={e.kind} /> {e.title}</h4>
            <Row label="Người xử lý">{e.who}</Row>
            <Row label="Hành động">{e.action}</Row>
            <Row label="Hoàn thành">{dayTime(e.at)}</Row>
            <Row label="Hạn SLA">{e.sla?.dueAt ? dayTime(e.sla.dueAt) : null}</Row>
            <Row label="Nhận xét">{e.comment}</Row>
            <Row label="Tệp đính kèm">{e.files.length ? e.files.map((f) => <button type="button" key={f.id} className="outline" onClick={() => onDownload(f)}>{f.name}</button>) : null}</Row>
          </li>
        ))}
        {!open.length && !events.length && <li className="muted">Chưa có.</li>}
      </ol>
    </Modal>
  );
}
