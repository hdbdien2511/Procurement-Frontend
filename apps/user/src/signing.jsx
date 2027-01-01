// Bước ký: đính bản đã ký và xác nhận. Dùng cho hồ sơ rà soát và phiếu ngân sách.
import { useEffect, useState } from 'react';
import MoneyInput from './MoneyInput';
import { CURRENCY_DECIMALS } from './amount';
import { api, money } from './api';
import { FilePicker, checkFiles, encodeFiles, useSubmit } from './review';
import { Alerts, Modal, Req } from './ui';

export function SignedUploadModal({ path, limits, initialFiles = [], onClose, onDone, version, done = 'Đã đính bản ký, chờ FAD xác nhận.', hint = 'Đính bản đã ký đủ chữ ký theo thẩm quyền. Đính nhầm thì đính lại bản đúng.' }) {
  const [files, setFiles] = useState(initialFiles);
  const [seen] = useState(version);
  const { busy, error, submit } = useSubmit();
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      await api(path, { method: 'POST', body: { files: await encodeFiles(files), ...seen } });
      onDone(done);
    });
  };
  return (
    <Modal title="Đính bản đã ký" onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <p className="full muted">{hint}</p>
        <FilePicker limits={limits} files={files} onChange={setFiles} label="Bản đã ký" />
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !files.length || Boolean(checkFiles(files, limits))} data-why="Chọn tệp hợp lệ trước khi tải lên.">{busy ? 'Đang gửi...' : 'Tải lên'}</button>
        </div>
      </form>
    </Modal>
  );
}

// Chọn dòng ngân sách để giữ chỗ; dòng cùng Phòng ban xếp trước.
export function ReserveFields({ review, form, set }) {
  const { division } = review;
  const [lines, setLines] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/budget-control')
      .then((r) => {
        const own = r.rows.filter((l) => !division || l.division === division);
        setLines(own);
        const thisYear = new Date().getFullYear();
        const match = own.filter((l) => l.year >= thisYear && review.budgetCode && l.costCode.toUpperCase() === review.budgetCode.trim().toUpperCase());
        const current = match.filter((l) => l.year === thisYear);
        const pick = current.length === 1 ? current : match;
        if (pick.length === 1) set({ lineId: String(pick[0].lineId) });
      })
      .catch((e) => setError(e.message));
  }, [division]);
  return (
    <>
      <label className="full">Dòng ngân sách giữ chỗ
        <select value={form.lineId} onChange={(e) => set({ lineId: e.target.value })}>
          <option value="">-- không giữ chỗ --</option>
          {lines.map((l) => (
            <option key={l.lineId} value={l.lineId}>{`${l.division} ${l.year} - ${l.costCode} ${l.costName || ''} (${l.costCenter}) - còn ${money(l.remaining)}`}</option>
          ))}
        </select>
      </label>
      {form.lineId
        ? <label className="full"><span>Số tiền giữ chỗ (VND)<Req /></span><MoneyInput value={form.reserveAmount} onChange={(reserveAmount) => set({ reserveAmount })} /></label>
        : <label className="full"><span>Lý do không giữ chỗ<Req /></span><input value={form.noReserveReason} onChange={(e) => set({ noReserveReason: e.target.value })} /></label>}
      {form.lineId && holdDiffers(review, form, lines) && (
        <label className="full"><span>Lý do giữ chỗ khác giá trị hoặc mã chi phí của tờ trình (tối thiểu 10 ký tự)</span><input value={form.reserveDiffReason} maxLength={500} onChange={(e) => set({ reserveDiffReason: e.target.value })} /></label>
      )}
      {error && <div className="full"><Alerts error={error} /></div>}
    </>
  );
}

// Chỉ để hiện ô lý do; máy chủ mới là nơi quyết định có bắt buộc hay không.
function holdDiffers(review, form, lines) {
  const line = lines.find((l) => String(l.lineId) === String(form.lineId));
  const amountDiffers = review.amount !== null && (review.currency && review.currency !== 'VND' || Number(form.reserveAmount) !== Number(review.amount));
  const codeDiffers = Boolean(review.budgetCode && line && review.budgetCode.trim().toUpperCase() !== line.costCode.toUpperCase());
  return amountDiffers || codeDiffers;
}

// review: hồ sơ rà soát (có giá trị ký, giữ chỗ, "Không được duyệt"); không truyền thì là phiếu ngân sách.
// system: phê duyệt trên hệ thống, không nhập thông tin bản ký; last: bước duyệt cuối, mới giữ chỗ ngân sách.
export function ConfirmSigningModal({ path, review, returnOnly, system, last, actions, finalCopy, version, onClose, onDone }) {
  // Giữ phiên bản lúc mở hộp: trang có tải lại ngầm thì vẫn phải xem lại.
  const [seen] = useState(version);
  const [form, setForm] = useState({
    decision: returnOnly ? 'RETURN' : 'APPROVE', signer: '', signedDate: '', documentNo: '', reason: '',
    amount: review?.currency === 'VND' && review.amount !== null ? String(review.amount) : '',
    lineId: '', reserveAmount: review?.currency === 'VND' && review.amount !== null ? String(review.amount) : '',
    noReserveReason: '', reserveDiffReason: '', noSourceReason: '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { busy, error, submit } = useSubmit();
  const approving = form.decision === 'APPROVE';
  // Bản ký cuối sau khi đã duyệt: không xét lại ngân sách và tờ trình nguồn.
  const final = approving && !finalCopy && (!system || last);
  const needsReserve = final && review?.docType === 'TO_TRINH';
  const needsSourceReason = final && review && review.docType !== 'TO_TRINH' && !review.source;
  const long = (text) => text.trim().length >= 10;
  const ready = approving
    ? (system || (form.signer.trim() && form.signedDate && form.documentNo.trim()))
      && (!needsReserve || (form.lineId ? Number(form.reserveAmount) > 0 : long(form.noReserveReason)))
      && (!needsSourceReason || long(form.noSourceReason))
      && (system || !review || review.amount === null || form.amount !== '')
    : long(form.reason);
  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    const body = approving ? {
      decision: form.decision, reason: form.reason.trim() || null,
      ...(system ? {} : {
        signer: form.signer.trim(), signedDate: form.signedDate, documentNo: form.documentNo.trim(),
        ...(review ? { amount: form.amount === '' ? null : Number(form.amount) } : {}),
      }),
      ...(needsReserve ? (form.lineId
        ? { lineId: Number(form.lineId), reserveAmount: Number(form.reserveAmount), reserveDiffReason: form.reserveDiffReason.trim() || null }
        : { noReserveReason: form.noReserveReason.trim() }) : {}),
      ...(needsSourceReason ? { noSourceReason: form.noSourceReason.trim() } : {}),
    } : { decision: form.decision, reason: form.reason.trim() };
    void submit(async () => {
      await api(path, { method: 'POST', body: { ...body, ...seen } });
      onDone(returnOnly ? 'Đã trả lại phiếu.' : 'Đã xác nhận.');
    });
  };
  return (
    <Modal title={returnOnly ? 'Trả lại để sửa' : system ? 'Phê duyệt hồ sơ' : 'Xác nhận bản ký'} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        {!returnOnly && (
          <label className="full">Kết quả
            <select value={form.decision} onChange={(e) => set({ decision: e.target.value })}>
              <option value="APPROVE">{system ? 'Phê duyệt' : 'Đã ký duyệt'}</option>
              {(!actions || actions.includes('RETURN')) && <option value="RETURN">Trả lại để sửa</option>}
              {review && (!actions || actions.includes('REJECT')) && <option value="REJECT">Không được duyệt</option>}
            </select>
          </label>
        )}
        {approving && !system && (
          <>
            <label><span>Người ký<Req /></span><input value={form.signer} maxLength={200} onChange={(e) => set({ signer: e.target.value })} /></label>
            <label><span>Ngày ký<Req /></span><input type="date" value={form.signedDate} onChange={(e) => set({ signedDate: e.target.value })} /></label>
            <label><span>Số văn bản<Req /></span><input value={form.documentNo} maxLength={100} onChange={(e) => set({ documentNo: e.target.value })} /></label>
            {review && <label><span>Giá trị ký ({review.currency || 'VND'}){review.amount !== null && <Req />}</span><MoneyInput value={form.amount} decimals={CURRENCY_DECIMALS[review.currency || 'VND'] ?? 2} onChange={(amount) => set({ amount })} /></label>}
          </>
        )}
        {needsReserve && <ReserveFields review={review} form={form} set={set} />}
        {needsSourceReason && (
          <label className="full"><span>Lý do không gắn tờ trình đã duyệt (tối thiểu 10 ký tự)<Req /></span><input value={form.noSourceReason} onChange={(e) => set({ noSourceReason: e.target.value })} /></label>
        )}
        <label className="full">
          <span>{approving ? 'Ghi chú' : <>Lý do (tối thiểu 10 ký tự)<Req /></>}</span>
          <textarea rows={3} value={form.reason} onChange={(e) => set({ reason: e.target.value })} />
        </label>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !ready} data-why="Nhập đủ các mục bắt buộc.">{busy ? 'Đang gửi...' : 'Xác nhận'}</button>
        </div>
      </form>
    </Modal>
  );
}
