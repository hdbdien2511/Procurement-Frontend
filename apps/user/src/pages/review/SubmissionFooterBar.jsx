export default function SubmissionFooterBar({ userName, problems, busy, saved, onCancel, onSaveDraft }) {
  return (
    <div className="card pinned action-bar">
      <div className="action-owner">
        <small>Người lập</small>
        <b>{userName}</b>
        {problems.length > 0 && <small className="neg">{problems[0]}</small>}
        {problems.length === 0 && saved && <small>Đã lưu nháp trên trình duyệt này.</small>}
      </div>
      <div className="action-buttons">
        <button type="button" className="outline" onClick={onCancel}>Hủy</button>
        <button type="button" className="outline" title="Lưu các ô đã nhập trên trình duyệt này, không gồm tệp đính kèm" onClick={onSaveDraft}>Lưu nháp</button>
        <button type="submit" disabled={busy || problems.length > 0} title={problems.join('\n') || undefined}>{busy ? 'Đang gửi...' : 'Gửi hồ sơ rà soát'}</button>
      </div>
    </div>
  );
}
