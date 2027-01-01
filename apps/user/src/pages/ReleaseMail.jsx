import { useState } from 'react';
import { Icon } from '../icons';

// Đúng cách Backend điền mẫu, để xem trước khớp thư thật.
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

// Bước thư phát hành: ai nhận, thư và thông báo gửi ra, sửa mẫu tại chỗ.
export default function ReleaseMail({ info, divisions, options, companyScope, onChange, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [all, setAll] = useState(false);
  const rows = (info?.recipients || []).filter((r) => !divisions || divisions.includes(r.division));
  const shown = all ? rows : rows.slice(0, 3);
  const year = info?.cycle?.year || new Date().getFullYear() + 1;
  const due = info?.cycle?.due;
  const values = {
    nam: String(year), nam_truoc: String(year - 1), phong_ban: rows[0]?.division || 'ITD',
    han_nop: due ? due.split('-').reverse().join('/') : 'chưa đặt',
  };
  const textOf = (key) => fill(options[key] || info?.template[key] || '', values);

  const field = (key, label, rowsCount) => (
    <label className="full">{label}
      <textarea rows={rowsCount} value={options[key] || info?.template[key] || ''} onChange={(e) => onChange({ [key]: e.target.value === info?.template[key] ? '' : e.target.value })} />
    </label>
  );

  return (
    <div className="card step">
      <div className="step-head">
        <div className="step-title"><b>GĐĐH, GĐNV/TPNV nhận thư phát hành</b><span className="tl-role">Hệ thống tự gửi, kèm tệp tổng hợp của Phòng ban.</span></div>
        <span className="actions">
          <button type="button" className="outline" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? 'Thu gọn' : 'Sửa mẫu'}</button>
          <button type="button" className="outline icon" onClick={onRemove} aria-label="Xóa bước" title="Xóa bước"><Icon name="close" size={16} /></button>
        </span>
      </div>
      <div className="step-body">
        <h4>Người nhận</h4>
        <p className="muted">GĐNV/TPNV và GĐĐH Khối của từng Phòng ban. Đổi người ở màn Người dùng và phân quyền.</p>
        <table>
          <thead><tr><th>Phòng ban</th><th>Người nhận</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.division}>
                <td>{r.division}</td>
                <td>
                  {r.people.length ? r.people.map((p, i) => (
                    <span key={`${p.name}|${i}`} className={p.hasEmail ? '' : 'neg'}>{i ? ', ' : ''}{p.name}{p.hasEmail ? '' : <span> (chưa có email)</span>}</span>
                  )) : <span className="neg">Chưa có người nhận</span>}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="2" className="empty">Chưa có Phòng ban lập ngân sách.</td></tr>}
          </tbody>
        </table>
        {rows.length > 3 && <button type="button" className="outline" onClick={() => setAll(!all)}>{all ? 'Thu gọn danh sách' : 'Xem tất cả Phòng ban'}</button>}

        {editing && (
          <div className="form-grid">
            <p className="full muted">Chỗ chèn tự điền khi gửi: {'{nam}'} năm ngân sách, {'{phong_ban}'} mã Phòng ban, {'{han_nop}'} hạn nộp, {'{nam_truoc}'} năm trước. Xóa trống ô để về mẫu hệ thống. Sửa xong bấm Lưu luồng.</p>
            {field('mailSubject', 'Tiêu đề thư', 1)}
            {field('mailBody', 'Nội dung thư', 5)}
            {companyScope && field('noticeTitle', 'Tiêu đề thông báo trên hệ thống', 1)}
            {companyScope && field('noticeBody', 'Nội dung thông báo trên hệ thống', 2)}
          </div>
        )}

        <h4>{`Thư gửi ra (ví dụ Phòng ban ${values.phong_ban}, năm ${values.nam})`}</h4>
        <div className="mail-preview">
          <b>{textOf('mailSubject')}</b>
          <textarea readOnly rows={5} aria-label="Nội dung thư xem trước" value={`${textOf('mailBody')}\n\nMở hồ sơ: (liên kết đến phiếu của Phòng ban)\n\nTệp đính kèm: bảng tổng hợp Excel của Phòng ban`} />
        </div>
        <h4>Thông báo trên hệ thống (mọi người dùng thấy)</h4>
        {companyScope ? (
          <div className="mail-preview">
            <b>{textOf('noticeTitle')}</b>
            <textarea readOnly rows={2} aria-label="Nội dung thông báo xem trước" value={textOf('noticeBody')} />
          </div>
        ) : <p className="muted">Thông báo chung cho cả công ty, xem và sửa ở mẫu mặc định.</p>}
      </div>
    </div>
  );
}
