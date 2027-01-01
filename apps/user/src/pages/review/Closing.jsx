import { useState } from 'react';
import { api, money } from '../../api';
import { PART_LABEL, dateTime, saveData, saveFile } from '../../review';

const WHY_SELECT = 'Chọn tệp làm bản thống nhất trước.';

// Một trang tóm tắt cho người duyệt, do máy chủ lập lúc trình duyệt.
function Summary({ summary }) {
  const { changes } = summary;
  return (
    <section className="card">
      <h3>Tóm tắt hồ sơ trình duyệt</h3>
      <p className="muted">{`Lập lúc ${dateTime(summary.at)}, vòng ${summary.round}`}</p>
      <dl className="plan-info">
        <div><dt>Người đề xuất</dt><dd>{summary.requesterName || '-'}</dd></div>
        <div><dt>Nhà cung cấp</dt><dd>{summary.supplierName || '-'}</dd></div>
        <div><dt>Giá trị</dt><dd>{summary.amount === null || summary.amount === undefined ? '-' : `${money(summary.amount)} ${summary.currency || ''}`}</dd></div>
      </dl>
      {summary.override && <div className="alert warn">{`Trình khi còn trao đổi mở: ${summary.override}`}</div>}
      <h4>Kết luận rà soát</h4>
      {summary.decisions.length ? summary.decisions.map((d, i) => (
        <p key={i} className="pre"><b>{`${PART_LABEL[d.part] || d.part} - ${d.byName}`}</b>{d.reason ? `: ${d.reason}` : ''}</p>
      )) : <p className="muted">Không có kết luận rà soát.</p>}
      {summary.notes.length > 0 && (
        <>
          <h4>Lưu ý đã trao đổi</h4>
          {summary.notes.map((n, i) => <p key={i} className="pre">{n}</p>)}
        </>
      )}
      {changes && (
        <>
          <h4>{`Thay đổi so với bản gốc (${changes.total} đoạn)`}</h4>
          {changes.flags.length > 0 && <p><b>Cần chú ý:</b> {changes.flags.join('; ')}</p>}
          <div className="diff-grid">
            <b>{changes.before}</b><b>{changes.after}</b>
            {changes.rows.flatMap((r, i) => [
              <div key={`a${i}`} className={`diff-cell ${r.before ? 'changed' : 'empty'}`}>{r.before}</div>,
              <div key={`b${i}`} className={`diff-cell ${r.after ? 'changed' : 'empty'}`}>{r.after}</div>,
            ])}
          </div>
        </>
      )}
    </section>
  );
}

// Chốt bản thống nhất, gửi nhà cung cấp, trình duyệt và rút trình.
export default function Closing({ item, run, open }) {
  const c = item.closing;
  const [fileId, setFileId] = useState('');
  const post = (path, body, ok) => run(() => api(path, { method: 'POST', body }), ok);
  const hard = c.blockers.filter((b) => !b.overridable);
  const why = (hard.length ? hard : c.canOverride ? [] : c.blockers).map((b) => b.text).join(' ');
  const showCard = c.baseline || c.candidates.length > 0 || c.blockers.length > 0 || c.exports.length > 0
    || c.canSubmit || c.canVendorAgree || c.canRecall;

  return (
    <>
      {showCard && (
        <section className="card">
          <h3>Chốt bản và trình duyệt</h3>
          {c.baseline ? (
            <>
              <div className="file-row">
                <div>
                  <b>{`Bản thống nhất: ${c.baseline.name}`}</b>
                  <small>{c.baseline.versionLabel}</small>
                </div>
              </div>
              {c.baseline.parts.map((p) => (
                <div key={p.id} className="file-row">
                  <div>
                    <b>{`Phần ${PART_LABEL[p.part] || p.part}`}</b>{' '}
                    <span className={`badge ${p.confirmed ? 'APPROVED' : 'PENDING'}`}>{p.confirmed ? 'Đã xác nhận' : 'Chờ xác nhận'}</span>
                  </div>
                  <span className="row-actions">
                    {p.canConfirm && <button onClick={() => void post(`/review/parts/${p.id}/baseline-confirm`, { revision: item.revision }, 'Đã xác nhận bản thống nhất.')}>Xác nhận bản này</button>}
                    {p.canReopen && <button className="outline" onClick={open('reopenPart', { partId: p.id })}>Mở lại phiếu</button>}
                  </span>
                </div>
              ))}
            </>
          ) : c.needsBaseline && <p className="muted">Chưa chốt bản thống nhất.</p>}

          {c.candidates.length > 0 && (
            <div className="row-actions">
              <label>Chọn bản thống nhất
                <select value={fileId} onChange={(e) => setFileId(e.target.value)}>
                  <option value="">-- chọn tệp --</option>
                  {c.candidates.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </label>
              <button className="outline" disabled={!fileId} data-why={WHY_SELECT}
                onClick={() => void post(`/review/cases/${item.id}/baseline`, { fileId: Number(fileId) }, 'Đã chốt bản thống nhất.')}>Chốt bản này</button>
            </div>
          )}

          {c.blockers.length > 0 && (
            <div className="alert warn">
              {c.blockers.map((b) => <div key={b.code}>{b.text}</div>)}
            </div>
          )}

          <div className="row-actions">
            {c.canSubmit && (
              <button disabled={Boolean(why)} data-why={why} onClick={open('submitApproval', { override: c.blockers.length > 0 })}>Trình duyệt</button>
            )}
            {c.canExport && (
              <button className="outline" onClick={() => void run(async () => saveData(await api(`/review/cases/${item.id}/vendor-export`, { method: 'POST', body: {} })), 'Đã xuất bản gửi nhà cung cấp. Hãy gửi tệp vừa tải cho họ.')}>Xuất bản gửi NCC</button>
            )}
            {c.canVendorAgree && <button onClick={() => void post(`/review/cases/${item.id}/vendor-agreed`, {}, 'Đã ghi nhận nhà cung cấp đồng ý.')}>NCC đồng ý bản đã gửi</button>}
            {c.canRecall && <button className="outline" onClick={open('recall')}>Rút trình duyệt</button>}
          </div>
          {item.status === 'CHO_VENDOR' && <p className="muted">Nhà cung cấp gửi bản sửa lại thì bấm Nộp bản mới để mở vòng tiếp theo.</p>}

          {c.exports.length > 0 && (
            <>
              <h4>Bản đã gửi nhà cung cấp</h4>
              {c.exports.map((e) => (
                <div key={e.id} className="file-row">
                  <div><b>{e.name}</b><small>{`Vòng ${e.round} · ${e.byName} · ${dateTime(e.createdAt)}`}</small></div>
                  <span className="row-actions"><button className="outline" onClick={() => void run(() => saveFile(`/review/exports/${e.id}`))}>Tải về</button></span>
                </div>
              ))}
            </>
          )}
        </section>
      )}
      {c.summary && <Summary summary={c.summary} />}
    </>
  );
}
