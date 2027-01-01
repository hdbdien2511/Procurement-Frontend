import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import {
  CHANNEL_LABEL, ENDED_STATUSES, FilePicker, PART_LABEL, RESULT_LABEL, checkFiles, dateTime, day, docLabel,
  downloadFile, encodeFiles, fileSize, useMeta, useSubmit,
} from '../review';
import { ConfirmSigningModal, SignedUploadModal } from '../signing';
import ExternalApproval from '../external';
import { Badge, STATUS_LABEL } from '../status';
import { Alerts, Modal, Req, Skeleton } from '../ui';
import { CaseAuditDrawer } from './review/CaseDrawers';
import Discussion from './review/Discussion';
import DocumentBox from './plan/DocumentBox';
import { notify } from '../notify';
import CompareModal from './review/CompareModal';
import FillValueModal from './review/FillValue';
import { baseOf } from './review/docDiff';
import AutoCompare from './review/AutoCompare';
import RuleCheck from './review/RuleCheck';
import Negotiation from './review/Negotiation';
import Closing from './review/Closing';
import { CaseCorrections } from './contracts/corrections';
import { serverFile } from './plan/openFile';
import { Icon } from '../icons';
import { caseSteps } from './review/caseFlow';
import WorkflowProgressPanel from './plan/WorkflowProgressPanel';

const SCAN_LABEL = { CLEAN: ['ACTIVE', 'An toàn'], PENDING: ['PENDING', 'Chờ quét'], INFECTED: ['REJECTED', 'Có mã độc'], NOT_SCANNED: ['PENDING', 'Chưa quét mã độc'] };
const PARTS = ['FINANCE', 'LEGAL'];
const FILE_KINDS = { REQUESTER: 'Hồ sơ đề xuất', REVIEWER: 'Bản góp ý', SIGNED: 'Bản ký' };

const Visibility = ({ value }) => (
  <span className={`badge ${value === 'SHARED' ? 'NEW' : 'PENDING'}`}>{value === 'SHARED' ? 'Đã chia sẻ' : 'Nội bộ'}</span>
);

const Actions = ({ busy, disabled, onClose, label, why }) => (
  <div className="full form-actions">
    <button type="button" className="outline" onClick={onClose}>Hủy</button>
    <button type="submit" disabled={disabled || busy} data-why={why}>{busy ? 'Đang gửi...' : label}</button>
  </div>
);

// Nộp bản mới (người đề xuất) hoặc tải bản góp ý (người rà soát).
function UploadModal({ item, review, limits, initialFiles = [], related: toRelated, onClose, onDone }) {
  const [files, setFiles] = useState(toRelated ? [] : initialFiles);
  const [extra, setExtra] = useState(toRelated ? initialFiles : []);
  const [note, setNote] = useState('');
  const [basedOnRound, setRound] = useState(item.round);
  const [closing, setClosing] = useState([]);
  const { busy, error, submit } = useSubmit();
  // Chuỗi còn mở do mình mở: đóng luôn khi nộp bản đã sửa.
  const mine = item.messages.filter((m) => m.canResolve && m.status === 'OPEN');
  const all = [...files, ...extra];
  const ready = all.length > 0 && !checkFiles(all, limits) && note.trim().length >= 5;
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      const encoded = (await encodeFiles(all)).map((f, i) => (review ? f : { ...f, related: i >= files.length }));
      await api(`/review/cases/${item.id}/${review ? 'review-files' : 'versions'}`, {
        method: 'POST',
        body: { files: encoded, note: note.trim(), resolveIds: closing, ...(review ? { basedOnRound } : {}) },
      });
      onDone(review ? 'Đã tải bản góp ý (nội bộ).' : 'Đã nộp bản mới. Các kết luận của vòng trước hết hiệu lực.');
    });
  };
  return (
    <Modal title={review ? 'Tải bản góp ý' : 'Nộp bản mới'} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        {review ? <FilePicker limits={limits} files={files} onChange={setFiles} /> : (
          <>
            <div className="full"><b>File yêu cầu review</b></div>
            <FilePicker limits={limits} files={files} onChange={setFiles} />
            <div className="full"><b>File liên quan</b></div>
            <FilePicker limits={limits} files={extra} onChange={setExtra} />
          </>
        )}
        {review && (
          <label className="full">Góp ý dựa trên bộ tệp của vòng
            <select value={basedOnRound} onChange={(e) => setRound(Number(e.target.value))}>
              {Array.from({ length: item.round }, (_, i) => item.round - i).map((r) => <option key={r} value={r}>Vòng {r}</option>)}
            </select>
          </label>
        )}
        <label className="full"><span>Đã sửa gì, còn lưu ý gì<Req /></span><textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {mine.length > 0 && (
          <div className="full">
            <h4>Góp ý còn mở đã xử lý xong trong bản này</h4>
            <div className="checks">
              {mine.map((m) => (
                <button type="button" key={m.id} className={`check ${closing.includes(m.id) ? 'on' : ''}`} aria-pressed={closing.includes(m.id)}
                  onClick={() => setClosing(closing.includes(m.id) ? closing.filter((x) => x !== m.id) : [...closing, m.id])}>
                  {m.body.slice(0, 80)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="full"><Alerts error={error} /></div>
        <Actions busy={busy} disabled={!ready} why="Chọn tệp hợp lệ và ghi một dòng đã sửa gì trước khi tải lên." onClose={onClose} label="Tải lên" />
      </form>
    </Modal>
  );
}

function ReasonModal({ title, note, path, ok, onClose, onDone, children, extra, ready = true, needReason = true, okLabel = 'Xác nhận' }) {
  const [reason, setReason] = useState('');
  const { busy, error, submit } = useSubmit();
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      await api(path, { method: 'POST', body: { ...extra, ...(needReason ? { reason: reason.trim() } : {}) } });
      onDone(ok);
    });
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        {note && <p className="full muted">{note}</p>}
        {children}
        {needReason && <label className="full"><span>Lý do<Req /></span><textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
        <div className="full"><Alerts error={error} /></div>
        <Actions busy={busy} disabled={!ready || (needReason && !reason.trim())} why="Chọn đủ thông tin và nhập lý do trước." onClose={onClose} label={okLabel} />
      </form>
    </Modal>
  );
}

function AddPartModal({ item, onClose, onDone }) {
  const free = PARTS.filter((p) => !item.parts.some((x) => x.part === p));
  const [part, setPart] = useState(free[0] || '');
  return (
    <ReasonModal title="Thêm phần rà soát" path={`/review/cases/${item.id}/parts`} extra={{ part }} ready={!!part} ok="Đã thêm phần rà soát." onClose={onClose} onDone={onDone}>
      {free.length ? (
        <label className="full">Phần rà soát
          <select value={part} onChange={(e) => setPart(e.target.value)}>
            {free.map((p) => <option key={p} value={p}>{PART_LABEL[p]}</option>)}
          </select>
        </label>
      ) : <p className="full muted">Hồ sơ đã có đủ các phần rà soát.</p>}
    </ReasonModal>
  );
}

function ClassifyModal({ item, meta, onClose, onDone }) {
  const [docType, setType] = useState('');
  return (
    <ReasonModal title="Phân loại hồ sơ" path={`/review/cases/${item.id}/classify`} extra={{ docType }} needReason={false} ready={!!docType} ok="Đã phân loại hồ sơ." onClose={onClose} onDone={onDone}>
      <label className="full"><span>Loại hồ sơ<Req /></span>
        <select required value={docType} onChange={(e) => setType(e.target.value)}>
          <option value="">-- chọn loại --</option>
          {(meta?.docTypes || []).map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
        </select>
      </label>
    </ReasonModal>
  );
}

function MergeModal({ item, onClose, onDone }) {
  const [targets, setTargets] = useState([]);
  const [intoId, setInto] = useState('');
  const [error, setError] = useState('');
  const { busy, error: saveError, submit } = useSubmit();
  useEffect(() => {
    api('/review/cases?scope=all')
      .then((list) => setTargets(list.filter((c) => c.id !== item.id && !ENDED_STATUSES.includes(c.status))))
      .catch((e) => setError(e.message));
  }, [item.id]);
  const save = (e) => {
    e.preventDefault();
    const target = targets.find((c) => String(c.id) === intoId);
    void submit(async () => {
      await api(`/review/cases/${item.id}/merge`, { method: 'POST', body: { intoId: target.id } });
      onDone(`Đã gộp vào hồ sơ ${target.code}.`);
    });
  };
  return (
    <Modal title={`Gộp hồ sơ ${item.code}`} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <p className="full muted">Tệp của {item.code} chuyển thành phiên bản của hồ sơ gốc. Thao tác không hoàn tác được.</p>
        <label className="full"><span>Gộp vào hồ sơ gốc<Req /></span>
          <select required value={intoId} onChange={(e) => setInto(e.target.value)}>
            <option value="">-- chọn hồ sơ --</option>
            {targets.map((c) => <option key={c.id} value={c.id}>{c.code} - {c.title} ({c.requesterName})</option>)}
          </select>
        </label>
        <div className="full"><Alerts error={saveError || error} /></div>
        <Actions busy={busy} disabled={!intoId} why="Chọn hồ sơ gốc." onClose={onClose} label="Gộp" />
      </form>
    </Modal>
  );
}

function AssignModal({ part, onClose, onDone }) {
  const [users, setUsers] = useState([]);
  const [userId, setUser] = useState('');
  const [error, setError] = useState('');
  const { busy, error: saveError, submit } = useSubmit();
  useEffect(() => {
    api(`/review/parts/${part.id}/assignees`).then(setUsers).catch((e) => setError(e.message));
  }, [part.id]);
  const save = (e) => {
    e.preventDefault();
    const user = users.find((u) => String(u.id) === userId);
    void submit(async () => {
      await api(`/review/parts/${part.id}/assign`, { method: 'POST', body: { userId: user.id } });
      onDone(`Đã phân công ${user.fullName}.`);
    });
  };
  return (
    <Modal title={`Phân công phần ${PART_LABEL[part.part] || part.part}`} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label className="full"><span>Người phụ trách<Req /></span>
          <select required value={userId} onChange={(e) => setUser(e.target.value)}>
            <option value="">-- chọn người --</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
          </select>
        </label>
        <div className="full"><Alerts error={saveError || error} /></div>
        <Actions busy={busy} disabled={!userId} why="Chọn người phụ trách." onClose={onClose} label="Phân công" />
      </form>
    </Modal>
  );
}

// round được chốt lúc mở hộp thoại: máy chủ trả 409 nếu hồ sơ đã sang vòng mới.
function DecisionModal({ item, part, round, onClose, onDone, onStale }) {
  const [form, setForm] = useState({ result: '', templateId: '', reason: '', fileIds: [], summary: '' });
  const [templates, setTemplates] = useState([]);
  const [preview, setPreview] = useState(null);
  const { busy, error, submit } = useSubmit();

  useEffect(() => {
    api('/review/templates').then(setTemplates).catch(() => setTemplates([]));
  }, []);

  const matching = templates.filter((t) => t.active && t.result === form.result && (!t.docType || t.docType === item.docType));
  const returnable = item.files.filter((f) => f.kind === 'REVIEWER');
  const ready = form.result && (form.result === 'DAT' || form.reason.trim().length >= 10) && (!item.needsSummary || form.summary.trim().length >= 5);
  // Đổi nội dung thì phải xem trước lại.
  const change = (patch) => { setForm({ ...form, ...patch }); setPreview(null); };
  const body = () => ({
    result: form.result,
    reason: form.reason.trim(),
    templateId: matching.find((t) => String(t.id) === form.templateId)?.id ?? null,
    fileIds: form.fileIds,
    summary: form.summary.trim() || null,
  });
  const call = (action, payload, then) => submit(async () => {
    try {
      then(await api(`/review/parts/${part.id}/${action}`, { method: 'POST', body: payload }));
    } catch (e) {
      if (e.status === 409 && e.code === 'STALE_ROUND') onStale();
      else throw e;
    }
  });
  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    if (!preview) void call('preview', body(), setPreview);
    else void call('decision', { round, ...body() }, () => onDone('Đã ghi kết luận.'));
  };
  const toggle = (id) => change({ fileIds: form.fileIds.includes(id) ? form.fileIds.filter((x) => x !== id) : [...form.fileIds, id] });

  return (
    <Modal title={`Kết luận phần ${PART_LABEL[part.part] || part.part} - ${item.code}, vòng ${round}`} wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Kết quả<Req /></span>
          <select required value={form.result} onChange={(e) => change({ result: e.target.value, templateId: '' })}>
            <option value="">-- chọn --</option>
            {Object.entries(RESULT_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        <label>Mẫu thư
          <select value={form.templateId} disabled={!form.result} onChange={(e) => change({ templateId: e.target.value })}>
            <option value="">Mẫu mặc định</option>
            {matching.map((t) => <option key={t.id} value={t.id}>{t.subject}</option>)}
          </select>
        </label>
        <label className="full">
          <span>{form.result === 'DAT' ? 'Nhận xét' : <>Lý do / yêu cầu (tối thiểu 10 ký tự)<Req /></>}</span>
          <textarea rows={4} value={form.reason} onChange={(e) => change({ reason: e.target.value })} />
        </label>
        {item.needsSummary && (
          <label className="full"><span>Bạn đã lưu tệp sửa: ghi một dòng đã sửa gì, còn lưu ý gì<Req /></span><input value={form.summary} maxLength={2000} onChange={(e) => change({ summary: e.target.value })} /></label>
        )}
        {returnable.length > 0 && (
          <div className="full">
            <h4>Tệp trả về cho người đề xuất (sẽ được chia sẻ)</h4>
            <div className="checks">
              {returnable.map((f) => (
                <button type="button" key={f.id} className={`check ${form.fileIds.includes(f.id) ? 'on' : ''}`} aria-pressed={form.fileIds.includes(f.id)} onClick={() => toggle(f.id)}>
                  {f.name} ({f.versionLabel}{f.stale ? ', dựa trên bản cũ' : ''})
                </button>
              ))}
            </div>
          </div>
        )}
        {preview && (
          <div className="full">
            <h4>Xem trước thư</h4>
            <div className="code"><b>{preview.subject}</b><p className="pre">{preview.body}</p></div>
          </div>
        )}
        <div className="full"><Alerts error={error} /></div>
        <Actions busy={busy} disabled={!ready} why="Chọn kết quả; nếu không đạt thì ghi lý do tối thiểu 10 ký tự." onClose={onClose} label={preview ? 'Xác nhận kết luận' : 'Xem trước'} />
      </form>
    </Modal>
  );
}

// Hồ sơ bị trả lại hoặc không được duyệt: nói ngay lý do, không bắt người đề xuất đi tìm trong lịch sử.
function Returned({ item }) {
  if (!['CHO_BO_SUNG', 'KHONG_DUYET', 'TU_CHOI'].includes(item.status)) return null;
  const failed = item.decisions.filter((d) => d.result !== 'DAT' && d.reason && d.round >= item.round - 1);
  const lastRound = Math.max(0, ...failed.map((d) => d.round));
  const byReviewer = failed.filter((d) => d.round === lastRound).map((d) => `${PART_LABEL[d.part] || d.part} (${d.byName}): ${d.reason}`);
  const byApprover = [...item.messages].reverse().find((m) => /^(Hồ sơ quay lại vòng rà soát|Hồ sơ không được duyệt)/.test(m.body));
  const lines = byApprover ? [byApprover.body] : byReviewer;
  if (!lines.length) return null;
  return (
    <div className="alert warn">
      <b>Lý do trả lại:</b>
      {lines.map((line) => <div key={line} className="pre">{line}</div>)}
    </div>
  );
}

function CaseView({ id }) {
  const { user, can: hasPermission } = useAuth();
  const [item, setItem] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const meta = useMeta(setError);
  const close = useCallback(() => setDialog(null), []);
  const [drawer, setDrawer] = useState(null);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  const load = useCallback(() => {
    api(`/review/cases/${id}`).then(setItem).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);
  const [comparing, setComparing] = useState(null);
  // Lưu trong Word rồi quay lại trang thì thấy ngay bản mới.
  const [inWord, setInWord] = useState(false);
  useEffect(() => {
    if (!inWord) return undefined;
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [inWord, load]);

  const done = (ok) => {
    setError('');
    setMsg(ok);
    setDialog(null);
    load();
  };
  const stale = () => {
    setMsg('');
    setDialog(null);
    setError('Người đề xuất đã nộp bản mới. Hồ sơ vừa được tải lại, hãy xem bản mới rồi kết luận lại.');
    load();
  };
  const run = async (fn, ok) => {
    setError('');
    setMsg('');
    try {
      await fn();
      if (ok) done(ok);
    } catch (e) {
      setError(e.message);
    }
  };

  if (!item) return error ? <Alerts error={error} /> : <Skeleton />;

  const isRequester = item.requesterId === user.id;
  const can = item.can || {};
  const unclassified = !item.parts.length && item.status === 'MOI_NHAN';
  const merged = item.mergedInto?.id ?? item.mergedInto;
  const info = [
    ['Người đề xuất', `${item.requesterName || '-'}${item.division ? ` (${item.division})` : ''}`],
    ['Loại hồ sơ', docLabel(meta, item.docType)],
    ['Kênh', CHANNEL_LABEL[item.channel] || item.channel],
    ['Vòng hiện tại', item.round],
    ['Hạn rà soát', dateTime(item.dueAt)],
    ['Cần ký trước', day(item.neededBy)],
    ['Mã yêu cầu mua sắm', item.prCode],
    ['Mã ngân sách / chi phí', item.budgetCode],
    ['Giá trị', item.amount === null || item.amount === undefined ? null : `${money(item.amount)} ${item.currency || ''}`],
    ['Nhà cung cấp', item.supplierName],
    ...(item.source ? [['Tờ trình liên quan', item.source.canOpen
      ? <Link to={`/review/cases/${item.source.id}`}>{`${item.source.code} - ${item.source.title} (${STATUS_LABEL[item.source.status]})`}</Link>
      : `${item.source.code} - ${item.source.title} (${STATUS_LABEL[item.source.status]})`]] : []),
    ['Ngày tạo', dateTime(item.createdAt)],
    ...(item.signing ? [
      ['Người ký', item.signing.signer],
      ['Ngày ký', day(item.signing.signedDate)],
      ['Số văn bản', item.signing.documentNo],
      ['Giá trị ký', item.signing.amount === null ? null : money(item.signing.amount)],
      ['FAD xác nhận', `${item.signing.confirmedByName} · ${dateTime(item.signing.confirmedAt)}`],
    ] : []),
  ];
  const open = (type, extra) => () => { setMsg(''); setError(''); setDialog({ type, ...extra }); };
  const common = { item, onClose: close, onDone: done };
  const editInWord = async (f) => {
    const link = await api(`/review/files/${f.id}/word-link`, { method: 'POST', body: {} });
    if (link.lockedBy) notify(`${link.lockedBy} đang sửa tệp này, bạn sẽ mở ở chế độ chỉ đọc.`);
    else notify('Đang mở bằng Office trên máy. Bấm Lưu trong đó, bản góp ý sẽ hiện ở hồ sơ này.', 'ok');
    setInWord(true);
    const app = /\.xlsx$/i.test(f.name) ? 'ms-excel' : 'ms-word';
    window.location.href = `${app}:ofe|u|${window.location.origin}${link.path}`;
  };
  // Nhận việc rồi mở luôn tệp Word cần rà soát; người khác đang giữ tệp thì được báo.
  const claimAndOpen = (p) => run(async () => {
    await api(`/review/parts/${p.id}/claim`, { method: 'POST' });
    const doc = item.files.filter((f) => f.kind === 'REQUESTER' && !f.related && f.canEditWord).sort((a, b) => b.round - a.round || b.id - a.id)[0];
    if (doc) await editInWord(doc);
  }, 'Đã nhận việc.');
  const version = (f) => ({ id: f.id, label: `${f.versionLabel} · ${f.name} (${f.uploadedByName})`, load: serverFile(`/review/files/${f.id}`) });
  const words = item.files.filter((f) => /\.docx$/i.test(f.name));
  const move = (f) => run(() => api(`/review/cases/${item.id}/files/${f.id}/related`, { method: 'POST', body: { related: !f.related } }), 'Đã chuyển tệp.');
  // Lần thứ mấy người rà soát gửi bản góp ý trong vòng đó.
  const turn = (f) => item.files.filter((x) => x.kind === 'REVIEWER' && x.round === f.round && x.seq <= f.seq).length;

  const addType = (can.uploadSigned && 'signedFiles') || (can.supplement && 'version') || (can.uploadReview && 'reviewFiles');
  const documents = [...item.files].sort((a, b) => b.round - a.round || (a.kind === 'REVIEWER' ? b.seq - a.seq : a.name.localeCompare(b.name) || a.seq - b.seq)).map((f) => {
    const scan = SCAN_LABEL[f.scanStatus] || (f.scanStatus && ['PENDING', f.scanStatus]);
    return {
      id: f.id,
      box: f.kind === 'REVIEWER' ? 'review' : (f.related && f.kind === 'REQUESTER' ? 'related' : 'main'),
      group: item.round > 1 || f.kind === 'REVIEWER' ? `Vòng ${f.round}` : undefined,
      move: f.canMove ? { label: f.related ? 'Chuyển sang yêu cầu' : 'Chuyển sang liên quan', run: () => void move(f) } : undefined,
      name: f.name,
      info: `${f.versionLabel} · ${fileSize(f.size)} · ${f.kind === 'REVIEWER' ? `Góp ý lần ${turn(f)}` : FILE_KINDS[f.kind] || f.kind}`,
      by: `${f.uploadedByName} (${dateTime(f.createdAt)}) · ${CHANNEL_LABEL[f.channel] || f.channel}`,
      badges: (
        <>
          {scan && <span className={`badge ${scan[0]}`}>{scan[1]}</span>}
          <Visibility value={f.visibility} />
          {f.stale && <span className="badge BO_SUNG">Dựa trên bản cũ</span>}
        </>
      ),
      load: serverFile(`/review/files/${f.id}`),
      onDownload: () => void run(() => downloadFile(f.id)),
      onRemove: f.canRemove ? open('removeFile', { file: f }) : undefined,
      onEditWord: f.canEditWord ? () => void run(() => editInWord(f)) : undefined,
      onCompare: baseOf(item.files, f) ? () => setComparing({ targetId: f.id, baseId: baseOf(item.files, f).id }) : undefined,
    };
  });

  const steps = caseSteps(item);
  const current = steps.filter((x) => x.state === 'current');
  const list = isRequester ? ['/review', 'Hồ sơ của tôi'] : ['/review/queue', 'Hàng chờ rà soát'];

  return (
    <>
      <nav className="crumbs" aria-label="Đường dẫn">
        <Link to={list[0]}>{list[1]}</Link><span aria-hidden="true">/</span><span>{`Chi tiết hồ sơ ${item.code}`}</span>
      </nav>
      <div className="page-head detail-head">
        <div>
          <h2>{`${item.code} - ${item.title}`} <Badge status={item.status} /></h2>
          <small>
            {`${docLabel(meta, item.docType)} của ${item.requesterName || '-'}`}{item.division ? ` (${item.division})` : ''}{' '}
            {item.overdue && <span className="badge TU_CHOI">Quá hạn</span>}
            {item.urgent && <span className="badge TU_CHOI">Khẩn</span>}
            {item.urgentReason}
          </small>
        </div>
      </div>
      <Alerts error={error} msg={msg} />

      <div className="detail">
        <WorkflowProgressPanel status={item.status} route={{}} steps={steps} onAudit={() => setDrawer('audit')} />
        <div className="detail-main">
          {item.sourceBlocksSigning && !['DA_HUY', 'DA_GOP', 'TU_CHOI', 'KHONG_DUYET'].includes(item.status) && (
            <div className="alert warn">Tờ trình liên quan chưa được ký duyệt. Vẫn rà soát được, nhưng chưa xác nhận ký hồ sơ này được.</div>
          )}
          <Returned item={item} />
          {item.valueGap && (
            <div className="alert warn">
              {item.valueGap.amount && <span>Hồ sơ còn thiếu giá trị. </span>}
              {item.valueGap.budgetCode && <span>Hồ sơ còn thiếu mã ngân sách đang dùng của Phòng ban. </span>}
              <span>Bổ sung thì mới trình duyệt, phê duyệt hay ký được. </span>
              {item.canFillValue && <button type="button" className="outline" onClick={open('fillValue')}>Bổ sung</button>}
            </div>
          )}
          {item.status === 'CHO_DUYET' && (
            <div className="notice"><b>Chờ phê duyệt:</b><span>Hồ sơ đã đạt rà soát, đang phê duyệt trên hệ thống.</span></div>
          )}
          {item.finalCopy && (
            <div className="notice"><b>Chờ bản ký cuối:</b><span>{item.signedFiles ? 'Đã đính bản ký, chờ FAD xác nhận.' : 'Hợp đồng đã được duyệt. Đính bản đã ký với nhà cung cấp để hoàn tất.'}</span></div>
          )}
          {item.status === 'DAT_YEU_CAU' && (
            <div className="notice">
              <b>Chờ ký:</b>
              <span>{item.signedFiles ? 'Đã đính bản ký, chờ FAD xác nhận.' : 'Trình ký theo thẩm quyền, sau đó người đề xuất đính bản đã ký.'}</span>
            </div>
          )}
          <section className="card">
            <h3>Thông tin hồ sơ</h3>
            {merged && <p>Đã gộp vào <Link to={`/review/cases/${merged}`}>hồ sơ gốc</Link>.</p>}
            <dl className="plan-info">
              {info.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '-'}</dd></div>)}
            </dl>
          </section>

          <section className="card">
            <h3>Phiếu rà soát</h3>
            {!item.parts.length && <p className="muted">{unclassified ? 'Hồ sơ chờ phân loại, chưa có phiếu rà soát.' : 'Không có phiếu rà soát.'}</p>}
            {item.parts.map((p) => (
              <div key={p.id} className="file-row">
                <div>
                  <b>{`Phần ${PART_LABEL[p.part] || p.part}`}</b> <Badge status={p.status} />
                  {p.overdue && <span className="badge TU_CHOI">Quá hạn</span>}
                  <small>Người phụ trách: {p.assigneeName || 'chưa phân công'} · Hạn: {dateTime(p.dueAt)}</small>
                </div>
                <span className="row-actions">
                  {p.canClaim && <button className="outline" onClick={() => void claimAndOpen(p)}>Nhận & Mở</button>}
                  {p.canAssign && <button className="outline" onClick={open('assign', { part: p })}>Phân công</button>}
                  {p.canDecide && <button onClick={open('decide', { part: p, round: item.round })}>Kết luận</button>}
                </span>
              </div>
            ))}
          </section>

          {item.closing && <Closing item={item} run={run} open={open} />}

          <CaseCorrections caseId={item.id} />

          {['main', 'related', 'review'].map((box) => {
            const list = documents.filter((f) => f.box === box);
            // Tệp đề xuất và liên quan do người đề xuất thêm; bản góp ý do người rà soát thêm.
            let type = null;
            if (box === 'review') type = addType === 'reviewFiles' ? addType : null;
            else if (box === 'related') type = addType === 'version' ? addType : null;
            else type = addType === 'reviewFiles' ? null : addType;
            if (box === 'review' && !list.length && !type) return null;
            const titles = {
              main: `File yêu cầu review (${list.length} tệp)`,
              related: `File liên quan (${list.length} tệp)`,
              review: `Bản góp ý của người rà soát (${list.length} tệp)`,
            };
            const extra = { related: box === 'related' };
            return (
              <DocumentBox
                key={box}
                title={titles[box]}
                files={list}
                onAdd={meta && type ? open(type, extra) : null}
                onDropFiles={meta && type ? (files) => open(type, { files, ...extra })() : null}
              />
            );
          })}

          {hasPermission('review.finance', 'review.legal', 'review.coordinate', 'review.audit') && <RuleCheck caseId={item.id} files={item.files} />}

          {(item.docType === 'HOP_DONG' || item.docType === 'PHU_LUC') && hasPermission('review.finance', 'review.legal', 'review.coordinate', 'review.audit') && <Negotiation caseId={item.id} />}

          <AutoCompare caseId={item.id} files={item.files} version={version} onFull={setComparing} />

          {comparing && (
            <CompareModal versions={words.map(version)} {...comparing} onClose={() => setComparing(null)} />
          )}

          {item.external && (
            <ExternalApproval version={{ revision: item.revision }} info={item.external} path={`/review/cases/${item.id}`} limits={meta?.limits} review={item} last={item.lastApprovalStep}
              onOpen={(f) => void run(() => downloadFile(f.id))} onDone={done} />
          )}

          <div className="card pinned action-bar">
            <div className="action-owner">
              <h4>{current.length ? `Bước hiện tại: ${current.map((x) => x.name).join(', ')}` : STATUS_LABEL[item.status]}</h4>
              {current.some((x) => x.people.length > 0) && <p>Người phụ trách xử lý: <b>{current.flatMap((x) => x.people).join(', ')}</b></p>}
            </div>
            <div className="action-buttons">
              {item.parts.map((part) => (
                <Fragment key={part.id}>
                  {part.canClaim && <button onClick={() => void claimAndOpen(part)}>{`Nhận & Mở phần ${PART_LABEL[part.part] || part.part}`}</button>}
                  {part.canDecide && <button onClick={open('decide', { part, round: item.round })}>{`Kết luận phần ${PART_LABEL[part.part] || part.part}`}</button>}
                  {part.canAssign && !part.assigneeName && <button className="outline" onClick={open('assign', { part })}>{`Phân công phần ${PART_LABEL[part.part] || part.part}`}</button>}
                </Fragment>
              ))}
              {item.closing?.canSubmit && (() => {
                const hard = item.closing.blockers.filter((b) => !b.overridable);
                const why = (hard.length ? hard : item.closing.canOverride ? [] : item.closing.blockers).map((b) => b.text).join(' ');
                return <button disabled={Boolean(why)} data-why={why} onClick={open('submitApproval', { override: item.closing.blockers.length > 0 })}>Trình duyệt</button>;
              })()}
              {can.supplement && <button disabled={!meta} data-why="Đang tải cấu hình tệp, vui lòng thử lại sau giây lát." onClick={open('version')}><Icon name="upload" size={16} />Nộp bản mới</button>}
              {can.uploadSigned && <button disabled={!meta} data-why="Đang tải cấu hình tệp, vui lòng thử lại sau giây lát." onClick={open('signedFiles')}><Icon name="clip" size={16} />Đính bản đã ký</button>}
              {can.confirmSigning && <button onClick={open('signing')}><Icon name="pencil" size={16} />Xác nhận bản ký</button>}
              {can.approve && <button onClick={open('approve')}><Icon name="check" size={16} />Phê duyệt</button>}
              {can.uploadReview && <button className="outline" disabled={!meta} data-why="Đang tải cấu hình tệp, vui lòng thử lại sau giây lát." onClick={open('reviewFiles')}>Tải bản góp ý</button>}
              {/* Contract không có cờ riêng cho phân loại: theo quyền điều phối, máy chủ vẫn kiểm tra. */}
              {unclassified && hasPermission('review.coordinate') && <button onClick={open('classify')}>Phân loại</button>}
              {!unclassified && can.addPart && <button className="outline" onClick={open('addPart')}>Thêm phần rà soát</button>}
              {can.merge && <button className="outline" onClick={open('merge')}>Gộp hồ sơ</button>}
              {can.reopen && <button className="outline" onClick={open('reopen')}>Mở lại</button>}
              {can.withdraw && <button className="danger" onClick={open('withdraw')}><Icon name="undo" size={16} />Rút hồ sơ</button>}
              {words.length > 1 && hasPermission('review.finance', 'review.legal', 'review.coordinate', 'review.audit') && <Link className="link-btn" to={`/review/cases/${item.id}/compare`}>Đối chiếu ba bản</Link>}
              <button type="button" className="outline" onClick={() => setDrawer('talk')}><Icon name="message" size={16} />{`Trao đổi (${item.messages.length})`}{item.messages.some((m) => m.status === 'OPEN') && <span className="badge PENDING">{`${item.messages.filter((m) => m.status === 'OPEN').length} còn mở`}</span>}</button>
            </div>
          </div>
        </div>
      </div>

      {drawer === 'audit' && <CaseAuditDrawer item={item} steps={steps} onClose={closeDrawer} />}
      {drawer === 'talk' && <Discussion item={item} isRequester={isRequester} onClose={closeDrawer} onChanged={(ok) => { setMsg(ok); load(); }} />}

      {dialog?.type === 'version' && <UploadModal {...common} limits={meta.limits} initialFiles={dialog.files} related={dialog.related} />}
      {dialog?.type === 'reviewFiles' && <UploadModal {...common} limits={meta.limits} initialFiles={dialog.files} review />}
      {dialog?.type === 'signedFiles' && <SignedUploadModal done={item.finalCopy ? 'Đã đính bản ký cuối, chờ FAD xác nhận.' : undefined} path={`/review/cases/${item.id}/signed-files`} limits={meta.limits} initialFiles={dialog.files} onClose={close} onDone={done} />}
      {dialog?.type === 'fillValue' && <FillValueModal {...common} />}
      {dialog?.type === 'signing' && <ConfirmSigningModal version={{ revision: item.revision }} path={`/review/cases/${item.id}/signing`} review={item} finalCopy={item.finalCopy} actions={item.finalCopy ? ['APPROVE'] : undefined} onClose={close} onDone={done} />}
      {dialog?.type === 'approve' && <ConfirmSigningModal version={{ revision: item.revision }} path={`/review/cases/${item.id}/approval`} review={item} system last={item.lastApprovalStep} actions={item.approvalActions} onClose={close} onDone={done} />}
      {dialog?.type === 'removeFile' && (
        <ReasonModal title="Xóa tệp" note={`Tệp "${dialog.file.name}" sẽ không còn trong hồ sơ. Hệ thống vẫn lưu vết người xóa và thời điểm.`} path={`/review/cases/${item.id}/files/${dialog.file.id}/remove`} needReason={false} okLabel="Xóa tệp" ok="Đã xóa tệp." onClose={close} onDone={done} />
      )}
      {dialog?.type === 'classify' && <ClassifyModal {...common} meta={meta} />}
      {dialog?.type === 'addPart' && <AddPartModal {...common} />}
      {dialog?.type === 'merge' && <MergeModal {...common} />}
      {dialog?.type === 'assign' && <AssignModal part={dialog.part} onClose={close} onDone={done} />}
      {dialog?.type === 'decide' && <DecisionModal {...common} part={dialog.part} round={dialog.round} onStale={stale} />}
      {dialog?.type === 'reopen' && (
        <ReasonModal title="Mở lại hồ sơ" note="Kết luận cũ vẫn giữ trong lịch sử; người đề xuất được báo." path={`/review/cases/${item.id}/reopen`} ok="Đã mở lại hồ sơ." onClose={close} onDone={done} />
      )}
      {dialog?.type === 'submitApproval' && (
        <ReasonModal title="Trình duyệt" note={dialog.override ? 'Còn trao đổi "Cần xử lý". Ghi lý do trình khi chưa đóng hết.' : 'Hồ sơ chuyển sang phê duyệt; bản và nội dung tại thời điểm này được tóm tắt cho người duyệt.'} path={`/review/cases/${item.id}/submit`} needReason={dialog.override} okLabel="Trình duyệt" ok="Đã trình duyệt." onClose={close} onDone={done} />
      )}
      {dialog?.type === 'recall' && (
        <ReasonModal title="Rút trình duyệt" note="Các bước đã duyệt hết hiệu lực. Lý do tối thiểu 10 ký tự." path={`/review/cases/${item.id}/recall`} ok="Đã rút trình duyệt." onClose={close} onDone={done} />
      )}
      {dialog?.type === 'reopenPart' && (
        <ReasonModal title="Mở lại phiếu rà soát" note="Bản thống nhất hết hiệu lực. Lý do tối thiểu 10 ký tự." path={`/review/parts/${dialog.partId}/reopen`} ok="Đã mở lại phiếu." onClose={close} onDone={done} />
      )}
      {dialog?.type === 'withdraw' && (
        <ReasonModal title="Rút hồ sơ" note="Hồ sơ chuyển sang Đã hủy và đóng mọi phiếu rà soát." path={`/review/cases/${item.id}/withdraw`} ok="Đã rút hồ sơ." onClose={close} onDone={done} />
      )}
    </>
  );
}

export default function ReviewCase() {
  const { id } = useParams();
  return <CaseView key={id} id={id} />;
}
