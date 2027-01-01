import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../icons';
import { ask } from '../../dialog';
import { ROLE_LABEL } from '../../status';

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

export default function ApprovalActionBar({ d, route, steps, canReopen, unsaved, onDecision, onReopen, onDialog }) {
  const [comment, setComment] = useState('');
  // '' là trả về người lập; số là vị trí bước trước.
  const [returnTo, setReturnTo] = useState('');
  const canReturn = (d.failActions || ['RETURN']).includes('RETURN');
  // Luồng đặt sẵn nơi trả về thì không cho chọn.
  const fixed = d.flow[d.stepIndex]?.returnTo;
  const fixedAt = d.flow.findIndex((s) => s.id === fixed);
  const stepText = (s, i) => `${i + 1}. ${ROLE_LABEL[s.role] || s.name}`;
  const fixedText = fixedAt >= 0 && fixedAt < d.stepIndex ? stepText(d.flow[fixedAt], fixedAt) : 'Người lập (sửa lại phiếu)';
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
      {d.canDecide && canReturn && fixed && <p className="action-return">{`Khi trả lại, chuyển về: ${fixedText}`}</p>}
      {d.canDecide && canReturn && !fixed && d.stepIndex > 0 && (
        <label className="action-return">
          Khi trả lại, chuyển về
          <select value={returnTo} onChange={(e) => setReturnTo(e.target.value)}>
            <option value="">Người lập (sửa lại phiếu)</option>
            {d.flow.slice(0, d.stepIndex).map((s, i) => <option key={s.id} value={i}>{stepText(s, i)}</option>)}
          </select>
        </label>
      )}
      {unsaved && <p className="neg action-owner">Có số điều chỉnh chưa lưu. Bấm Lưu điều chỉnh hoặc Đóng điều chỉnh trước khi quyết định.</p>}
      <fieldset className="plain action-buttons" disabled={unsaved}>
        {d.canDecide && (
          <>
            <button type="button" onClick={async () => { if (await ask(`Duyệt phiếu ${d.division} năm ${d.year}?`)) onDecision('APPROVE', comment || null); }}><Icon name="check" size={16} />{kind === 'CONTROL' ? 'Đồng ý' : 'Duyệt'}</button>
            {canReturn && <button type="button" className="outline" onClick={() => onDecision('RETURN', comment, fixed || returnTo === '' ? null : Number(returnTo))}><Icon name="undo" size={16} />Trả lại / Yêu cầu làm rõ</button>}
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
      </fieldset>
    </div>
  );
}
