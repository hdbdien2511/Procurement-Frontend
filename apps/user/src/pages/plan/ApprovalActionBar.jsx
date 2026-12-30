import { useState } from 'react';
import { Link } from 'react-router-dom';

const NOBODY = 'Chưa có người đủ điều kiện';

function Owner({ d, route, steps }) {
  const current = steps.find((s) => s.state === 'current');
  if (d.status === 'APPROVED') return <><b>Đã duyệt, chờ FAD áp dụng chính thức</b><small>Thực hiện tại trang <Link to="/consolidation">Tổng hợp ngân sách</Link></small></>;
  if (d.status === 'ACTIVE') return <b>Ngân sách đã có hiệu lực</b>;
  if (d.status === 'CANCELLED') return <b>Phiếu đã hủy</b>;
  const people = d.status === 'CHO_KY' ? route?.signers?.people : current?.people;
  return <><b>{current?.name || '-'}</b><small>{`Người phụ trách: ${people?.join(', ') || NOBODY}`}</small></>;
}

export default function ApprovalActionBar({ d, route, steps, canReopen, onDecision, onReopen, onDialog }) {
  const [comment, setComment] = useState('');
  const kind = d.flow[d.stepIndex]?.kind;
  return (
    <div className="card pinned action-bar">
      <div className="action-owner">
        <small>Bước hiện tại</small>
        <Owner d={d} route={route} steps={steps} />
        {d.blockedMessage && <small className="neg">{d.blockedMessage}</small>}
      </div>
      {d.canDecide && (
        <label className="action-comment">
          Nhận xét (bắt buộc khi trả lại)
          <textarea rows={1} value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
      )}
      <div className="action-buttons">
        {d.canDecide && (
          <>
            <button type="button" onClick={() => onDecision('APPROVE', comment || null)}>{kind === 'CONTROL' ? 'Đồng ý' : 'Duyệt'}</button>
            <button type="button" className="danger" onClick={() => onDecision('RETURN', comment)}>Trả lại / Yêu cầu làm rõ</button>
          </>
        )}
        {d.canUploadSigned && (
          <>
            <button type="button" onClick={() => onDialog('upload')}>Ký duyệt bằng bản ký</button>
            <button type="button" className="danger" onClick={() => onDialog('confirm')}>Trả lại / Yêu cầu làm rõ</button>
          </>
        )}
        {canReopen && <button type="button" className="outline" onClick={onReopen}>Mở điều chỉnh</button>}
        <button type="button" className="outline" disabled title="Chưa có chức năng thảo luận trên phiếu">Thảo luận</button>
        {d.canUploadSigned && <button type="button" className="outline" onClick={() => onDialog('upload')}>Đính kèm bản ký</button>}
        {d.canApproveImported && <button type="button" className="outline" title="Ngân sách đã được duyệt ngoài hệ thống: đính bản duyệt để chuyển thẳng sang Đã duyệt" onClick={() => onDialog('upload')}>Đính bản đã duyệt</button>}
      </div>
    </div>
  );
}
