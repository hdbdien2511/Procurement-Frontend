import { CHANNEL_LABEL, PART_LABEL, dateTime } from '../../review';
import { Badge } from '../../status';
import { Modal } from '../../ui';

const RESULT = { APPROVE: 'Phê duyệt', RETURN: 'Trả lại để sửa', REJECT: 'Không được duyệt', EXTERNAL_RECORD: 'Ghi nhận ký ngoài', EXTERNAL_CONFIRM: 'Xác nhận bằng chứng', EXTERNAL_REJECT: 'Từ chối bằng chứng' };
const Row = ({ label, children }) => (children ? <p><span>{label}</span><span>{children}</span></p> : null);

// Mới nhất ở trên: bước chưa xong, các kết luận, rồi lần gửi đầu.
export function CaseAuditDrawer({ item, steps, onClose }) {
  const open = steps.filter((s) => s.state === 'current' || s.state === 'todo').reverse();
  const decisions = [...item.decisions].reverse();
  return (
    <Modal title="Lịch sử xử lý" drawer onClose={onClose}>
      <ol className="audit-trail">
        {open.map((s) => (
          <li key={s.key} className={`is-${s.state}`}>
            <h4>{s.name}</h4>
            <Row label="Trạng thái">{s.state === 'current' ? 'Đang chờ xử lý' : 'Chưa đến'}</Row>
            <Row label="Người xử lý">{s.people.join(', ') || null}</Row>
            <Row label="Hạn SLA">{s.dueAt ? dateTime(s.dueAt) : null}</Row>
          </li>
        ))}
        {[...(item.approvalHistory || [])].reverse().map((a) => (
          <li key={`approval-${a.id}`} className={['APPROVE', 'EXTERNAL_RECORD', 'EXTERNAL_CONFIRM'].includes(a.decision) ? 'is-done' : 'is-returned'}>
            <h4>Phê duyệt</h4>
            <Row label="Kết quả">{RESULT[a.decision]}</Row>
            <Row label="Người xử lý">{a.actorName}</Row>
            <Row label="Hoàn thành">{dateTime(a.createdAt)}</Row>
            <Row label="Nhận xét">{a.comment}</Row>
          </li>
        ))}
        {decisions.map((d, i) => (
          <li key={i} className={d.result === 'DAT' ? 'is-done' : 'is-returned'}>
            <h4>{`Rà soát ${PART_LABEL[d.part] || d.part}`}</h4>
            <p><span>Kết quả</span><span><Badge status={d.result} />{!d.valid && <span className="badge CANCELLED">Hết hiệu lực</span>}</span></p>
            <Row label="Người xử lý">{d.byName}</Row>
            <Row label="Hoàn thành">{dateTime(d.at)}</Row>
            <Row label="Vòng">{d.round}</Row>
            <Row label="Nhận xét">{d.reason}</Row>
          </li>
        ))}
        <li className="is-done">
          <h4>Lập và gửi hồ sơ</h4>
          <Row label="Người xử lý">{item.requesterName}</Row>
          <Row label="Kênh">{CHANNEL_LABEL[item.channel] || item.channel}</Row>
          <Row label="Hoàn thành">{dateTime(item.createdAt)}</Row>
        </li>
      </ol>
    </Modal>
  );
}

export function DiscussionDrawer({ item, onClose, children }) {
  return (
    <Modal title="Trao đổi" drawer onClose={onClose}>
      <div className="talk">
        {!item.messages.length && <p className="muted">Chưa có trao đổi.</p>}
        <ol className="timeline">
          {item.messages.map((m) => (
            <li key={m.id} className={m.visibility === 'SHARED' ? 'shared' : 'internal'}>
              <b>{m.authorName}</b> <span className={`badge ${m.visibility === 'SHARED' ? 'NEW' : 'PENDING'}`}>{m.visibility === 'SHARED' ? 'Đã chia sẻ' : 'Nội bộ'}</span>
              <small>{CHANNEL_LABEL[m.channel] || m.channel} · {dateTime(m.createdAt)}</small>
              <div className="pre">{m.body}</div>
            </li>
          ))}
        </ol>
        {children}
      </div>
    </Modal>
  );
}
