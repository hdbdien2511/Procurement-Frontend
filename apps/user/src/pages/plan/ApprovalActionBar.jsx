import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../icons';
import { ask } from '../../dialog';

const NOBODY = 'Chưa có người đủ điều kiện';

function Owner({ d, route, steps }) {
  const current = steps.find((s) => s.state === 'current');
  if (d.status === 'APPROVED') return <><h4>Đã duyệt, chờ FAD áp dụng chính thức</h4><p>Thực hiện tại trang <Link to="/consolidation">Tổng hợp ngân sách</Link></p></>;
  if (d.status === 'ACTIVE') return <h4>Ngân sách đã có hiệu lực</h4>;
  if (d.status === 'CANCELLED') return <h4>Phiếu đã hủy</h4>;
  if (d.status === 'REJECTED') return <h4>Phiếu đã bị từ chối</h4>;
  const people = d.status === 'CHO_KY' ? route?.signers?.people : current?.people;
  return (
    <>
      <h4>{`Bước hiện tại: ${current?.name || '-'}`}</h4>
      <p>Người phụ trách xử lý: <b>{people?.join(', ') || NOBODY}</b></p>
    </>
  );
}

export default function ApprovalActionBar({ d, route, steps, canReopen, onDecision, onReopen, onDialog }) {
  const [comment, setComment] = useState('');
  const kind = d.flow[d.stepIndex]?.kind;
  return (
    <div className="card pinned action-bar">
      <div className="action-owner">
        <Owner d={d} route={route} steps={steps} />
        {d.blockedMessage && <p className="neg">{d.blockedMessage}</p>}
      </div>
      {d.canDecide && (
        <label className="action-comment">
          Nhận xét (bắt buộc khi trả lại hoặc từ chối)
          <textarea rows={1} value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
      )}
      <div className="action-buttons">
        {d.canDecide && (
          <>
            <button type="button" onClick={() => onDecision('APPROVE', comment || null)}><Icon name="check" size={16} />{kind === 'CONTROL' ? 'Đồng ý' : 'Duyệt'}</button>
            {(d.failActions || ['RETURN']).includes('RETURN') && <button type="button" className="outline" onClick={() => onDecision('RETURN', comment)}><Icon name="undo" size={16} />Trả lại / Yêu cầu làm rõ</button>}
            {d.failActions?.includes('REJECT') && (
              <button type="button" className="danger" onClick={async () => { if (await ask('Từ chối phiếu này? Phiếu kết thúc, không sửa lại được.')) onDecision('REJECT', comment); }}>
                <Icon name="close" size={16} />Từ chối
              </button>
            )}
          </>
        )}
        {d.canUploadSigned && (
          <>
            <button type="button" onClick={() => onDialog('upload')}><Icon name="pencil" size={16} />Ký duyệt bằng bản ký</button>
            <button type="button" className="outline" onClick={() => onDialog('confirm')}><Icon name="undo" size={16} />Trả lại / Yêu cầu làm rõ</button>
          </>
        )}
        {canReopen && <button type="button" className="outline" onClick={onReopen}><Icon name="undo" size={16} />Mở điều chỉnh</button>}
        <button type="button" className="outline" disabled title="Chưa có chức năng thảo luận trên phiếu"><Icon name="message" size={16} />Thảo luận</button>
        {d.canUploadSigned && <button type="button" className="outline" onClick={() => onDialog('upload')}><Icon name="clip" size={16} />Đính kèm bản ký</button>}
        {d.canApproveImported && <button type="button" className="outline" title="Ngân sách đã được duyệt ngoài hệ thống: đính bản duyệt để chuyển thẳng sang Đã duyệt" onClick={() => onDialog('upload')}><Icon name="clip" size={16} />Đính bản đã duyệt</button>}
      </div>
    </div>
  );
}
