import { useEffect, useState } from 'react';
import { api, money } from '../../api';
import { Duty, ROLE_LABEL } from '../../status';
import { Modal } from '../../ui';
import { dayTime } from './flow';

const ACTION = { APPROVE: 'Duyệt', RETURN: 'Trả lại', REJECT: 'Từ chối', CANCEL: 'Hủy', EXTERNAL_RECORD: 'Ghi nhận ký ngoài', EXTERNAL_CONFIRM: 'Xác nhận bằng chứng', EXTERNAL_REJECT: 'Từ chối bằng chứng', ADJUST: 'FAD điều chỉnh số' };

const Row = ({ label, children }) => (children ? <p><span>{label}</span><span>{children}</span></p> : null);

const CHANGE = { PLAN_UPDATE: 'Sửa số liệu', PLAN_DRAFT_UPDATE: 'FAD sửa bản nháp', PLAN_FAD_ADJUST: 'FAD điều chỉnh số', PLAN_IMPORT: 'Nạp từ tệp' };
const amount = (v) => (v === null ? '-' : money(v));

// Giá trị cũ và mới của từng dòng.
function LineHistory({ planId }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/budget-plans/${planId}/line-history`).then(setList).catch((e) => setError(e.message));
  }, [planId]);

  if (error) return <div className="alert error" role="alert">{error}</div>;
  if (!list) return <p className="muted">Đang tải thay đổi số liệu...</p>;
  return (
    <>
      <h3>Thay đổi số liệu</h3>
      {!list.length && <p className="muted">Chưa có.</p>}
      {list.map((e, i) => (
        <details key={i}>
          <summary>{`${dayTime(e.createdAt)} · ${e.actorName || '-'} · `}<span>{CHANGE[e.action] || e.action}</span>{` (${e.changes.length})`}</summary>
          {e.note && <p className="muted">{e.note}</p>}
          <table>
            <thead><tr><th>Mã chi phí</th><th className="num">Số cũ</th><th className="num">Số mới</th><th>Diễn giải cũ</th><th>Diễn giải mới</th></tr></thead>
            <tbody>
              {e.changes.map((c, j) => (
                <tr key={j}>
                  <td>{c.costCode}{c.expenseType && <small className="muted">{` ${c.expenseType}`}</small>}</td>
                  <td className="num">{amount(c.oldAmount)}</td>
                  <td className="num">{amount(c.newAmount)}</td>
                  <td>{c.oldNote || '-'}</td>
                  <td>{c.newNote || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </>
  );
}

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
      <LineHistory planId={d.id} />
    </Modal>
  );
}
