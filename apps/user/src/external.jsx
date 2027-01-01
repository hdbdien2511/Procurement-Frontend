// Cấp phê duyệt ký ngoài hệ thống: một người ghi nhận kèm bằng chứng, người thứ hai xác nhận.
import { useState } from 'react';
import { api } from './api';
import { FilePicker, checkFiles, encodeFiles, useSubmit } from './review';
import { ReserveFields } from './signing';
import { Alerts, Modal, Req } from './ui';

const long = (text) => text.trim().length >= 10;
const day = (iso) => iso.split('-').reverse().join('/');

function RecordModal({ path, info, limits, version, onClose, onDone }) {
  const [seen] = useState(version);
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({ signer: '', signedDate: '', documentNo: '', reason: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { busy, error, submit } = useSubmit();
  const ready = files.length && !checkFiles(files, limits) && form.signer.trim() && form.signedDate && long(form.reason);
  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    void submit(async () => {
      await api(`${path}/external`, { method: 'POST', body: {
        files: await encodeFiles(files), signer: form.signer.trim(), signedDate: form.signedDate,
        documentNo: form.documentNo.trim() || null, reason: form.reason.trim(), ...seen,
      } });
      onDone('Đã ghi nhận, chờ người thứ hai xác nhận.');
    });
  };
  return (
    <Modal title="Ghi nhận đã duyệt bên ngoài" onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <p className="full muted">{info.stepName}</p>
        <FilePicker limits={limits} files={files} onChange={setFiles} label="Tệp bằng chứng" />
        <label><span>Người đã ký<Req /></span><input value={form.signer} maxLength={200} onChange={(e) => set({ signer: e.target.value })} /></label>
        <label><span>Ngày ký<Req /></span><input type="date" value={form.signedDate} onChange={(e) => set({ signedDate: e.target.value })} /></label>
        <label>Số văn bản<input value={form.documentNo} maxLength={100} onChange={(e) => set({ documentNo: e.target.value })} /></label>
        <label className="full"><span>Lý do không duyệt trên hệ thống (tối thiểu 10 ký tự)<Req /></span><textarea rows={2} value={form.reason} onChange={(e) => set({ reason: e.target.value })} /></label>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !ready} data-why="Nhập đủ các mục bắt buộc.">{busy ? 'Đang gửi...' : 'Ghi nhận'}</button>
        </div>
      </form>
    </Modal>
  );
}

// review và last: tờ trình, hợp đồng ở bước cuối phải giữ chỗ ngân sách hoặc ghi lý do.
function DecideModal({ path, decision, review, last, version, onClose, onDone }) {
  const [seen] = useState(version);
  const amount = review?.currency === 'VND' && review.amount !== null ? String(review.amount) : '';
  const [form, setForm] = useState({ reason: '', lineId: '', reserveAmount: amount, noReserveReason: '', reserveDiffReason: '', noSourceReason: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { busy, error, submit } = useSubmit();
  const confirming = decision === 'CONFIRM';
  const needsReserve = confirming && last && review?.docType === 'TO_TRINH';
  const needsSourceReason = confirming && last && review && review.docType !== 'TO_TRINH' && !review.source;
  const ready = (confirming || long(form.reason))
    && (!needsReserve || (form.lineId ? Number(form.reserveAmount) > 0 : long(form.noReserveReason)))
    && (!needsSourceReason || long(form.noSourceReason));
  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    void submit(async () => {
      await api(`${path}/external/decision`, { method: 'POST', body: {
        decision, reason: form.reason.trim() || null, ...seen,
        ...(needsReserve ? (form.lineId
          ? { lineId: Number(form.lineId), reserveAmount: Number(form.reserveAmount), reserveDiffReason: form.reserveDiffReason.trim() || null }
          : { noReserveReason: form.noReserveReason.trim() }) : {}),
        ...(needsSourceReason ? { noSourceReason: form.noSourceReason.trim() } : {}),
      } });
      onDone(confirming ? 'Đã xác nhận bằng chứng.' : 'Đã bỏ bằng chứng.');
    });
  };
  return (
    <Modal title={confirming ? 'Xác nhận bằng chứng' : 'Từ chối bằng chứng'} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        {confirming && <p className="full muted">Mở tệp, đối chiếu người ký, ngày ký và nội dung trước khi xác nhận.</p>}
        {needsReserve && <ReserveFields review={review} form={form} set={set} />}
        {needsSourceReason && (
          <label className="full"><span>Lý do không gắn tờ trình đã duyệt (tối thiểu 10 ký tự)<Req /></span><input value={form.noSourceReason} onChange={(e) => set({ noSourceReason: e.target.value })} /></label>
        )}
        <label className="full">
          <span>{confirming ? 'Ghi chú' : <>Lý do (tối thiểu 10 ký tự)<Req /></>}</span>
          <textarea rows={2} value={form.reason} onChange={(e) => set({ reason: e.target.value })} />
        </label>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !ready} data-why="Nhập đủ các mục bắt buộc.">{busy ? 'Đang gửi...' : confirming ? 'Xác nhận' : 'Từ chối bằng chứng'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ExternalApproval({ info, path, limits, review, last, version, onOpen, onDone }) {
  const [dialog, setDialog] = useState(null);
  const { pending, canRecord, canConfirm } = info;
  if (!pending && !canRecord) return null;
  const done = (text) => { setDialog(null); onDone(text); };
  const close = () => setDialog(null);
  return (
    <div className="card">
      {pending ? (
        <>
          <h4><span className="badge PENDING">Chờ xác nhận bằng chứng</span> {info.stepName}</h4>
          <p>{`Người ký: ${pending.signer} · ngày ${day(pending.signedDate)}${pending.documentNo ? ` · số ${pending.documentNo}` : ''}`}</p>
          <p className="muted">{`${pending.recordedByName || '-'} ghi nhận. Lý do: ${pending.reason}`}</p>
          <div className="row">
            {pending.files.map((f) => <button type="button" className="outline" key={f.id} onClick={() => onOpen(f)}>{f.name}</button>)}
          </div>
          {canConfirm
            ? (
              <div className="row">
                <button type="button" onClick={() => setDialog('CONFIRM')}>Xác nhận bằng chứng</button>
                <button type="button" className="danger" onClick={() => setDialog('REJECT')}>Từ chối bằng chứng</button>
              </div>
            )
            : <p className="muted">Cần một người khác cùng vai trò xác nhận.</p>}
        </>
      ) : (
        <div className="row">
          <button type="button" className="outline" onClick={() => setDialog('record')}>Ghi nhận đã duyệt bên ngoài</button>
          <span className="muted">Dùng khi cấp duyệt đã ký ngoài hệ thống.</span>
        </div>
      )}
      {dialog === 'record' && <RecordModal version={version} path={path} info={info} limits={limits} onClose={close} onDone={done} />}
      {(dialog === 'CONFIRM' || dialog === 'REJECT') && <DecideModal version={version} path={path} decision={dialog} review={review} last={last} onClose={close} onDone={done} />}
    </div>
  );
}
