import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { exportPlan, linesForPlan } from '../budgetExport';
import { buildLines, parseText } from '../budgetTemplate';
import { readXlsx } from '../xlsx';
import { cancelRecord } from '../cancel';
import { useCatalog } from '../catalog';
import { saveFile } from '../review';
import { ConfirmSigningModal, SignedUploadModal } from '../signing';
import ExternalApproval from '../external';
import { Badge, ROLE_LABEL } from '../status';
import ApprovalActionBar from './plan/ApprovalActionBar';
import AssignmentPanel from './plan/AssignmentPanel';
import BudgetFiles from './plan/BudgetFiles';
import AttachmentsSection from './plan/AttachmentsSection';
import BudgetReference from './plan/BudgetReference';
import AuditTrailDrawer from './plan/AuditTrailDrawer';
import L8AllocationTable from './plan/L8AllocationTable';
import PlanNext from './plan/PlanNext';
import RecordInfoSection from './plan/RecordInfoSection';
import StageProgress from './plan/StageProgress';
import HistoryDrawer from './plan/HistoryDrawer';
import ReasonModal from './plan/ReasonModal';
import WorkflowProgressPanel from './plan/WorkflowProgressPanel';
import WorkspaceDiffAndGrid from './plan/WorkspaceDiffAndGrid';
import { progress } from './plan/flow';
import FilePreviewModal from './plan/FilePreviewModal';
import { serverFile } from './plan/openFile';
import PlanForm from './PlanForm';
import { GuideButton } from './BudgetGuide';
import { Modal, Skeleton } from '../ui';
import { Icon } from '../icons';
import { notify } from '../notify';
import { ask, askText } from '../dialog';

export default function PlanDetail() {
  const { id } = useParams();
  // Nơi người dùng vừa đi từ đó, để quay lại đúng chỗ.
  const back = useLocation().state?.back;
  const { user, can } = useAuth();
  const catalog = useCatalog();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [route, setRoute] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const closeConfirm = useCallback(() => setConfirming(false), []);
  const [dialog, setDialog] = useState(null);
  const [dropped, setDropped] = useState([]);
  const closeDialog = useCallback(() => { setDialog(null); setDropped([]); }, []);
  const [preview, setPreview] = useState(null);
  const closePreview = useCallback(() => setPreview(null), []);
  const [adjusting, setAdjusting] = useState(false);
  const [audit, setAudit] = useState(false);
  const closeAudit = useCallback(() => setAudit(false), []);
  // Khung lịch sử thay đổi số: null là đóng, {} là cả Phòng ban, có costCode là một dòng.
  const [numbers, setNumbers] = useState(null);
  const closeNumbers = useCallback(() => setNumbers(null), []);
  // Máy chủ đòi lý do sửa số: {details, resolve}.
  const [needReason, setNeedReason] = useState(null);
  // null: tự chọn theo việc đang làm (đang nhập số thì mở bảng chi tiết).
  const [tab, setTab] = useState(null);

  const load = useCallback(() => {
    api(`/budget-plans/${id}`)
      .then(setD)
      .catch((e) => setError(e.message));
    api(`/budget-plans/${id}/route`)
      .then(setRoute)
      .catch((e) => setRoute({ problem: e.message, steps: [] }));
  }, [id]);
  useEffect(load, [load]);

  const act = async (path, body) => {
    setError('');
    setMsg('');
    try {
      await api(`/budget-plans/${id}/${path}`, { method: 'POST', body });
      setMsg('Đã cập nhật.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!d || !user) return <>{error ? <div className="alert error">{error}</div> : <Skeleton />}</>;

  const open = ['DRAFT', 'RETURNED'].includes(d.status);
  // Kỳ đã khóa: chỉ người có quyền sửa sau khóa (Backend trả canEditLocked) mới sửa được, kèm lý do.
  const frozen = d.locked && !d.canEditLocked;
  const editable = open && (d.locked ? d.canEditLocked : can('budget_plan.edit'));
  const lockReason = async () => {
    if (!d.locked) return undefined;
    const reason = (await askText('Kỳ đã khóa. Lý do sửa?'))?.trim();
    if (!reason) notify('Cần nhập lý do sửa.');
    return reason || null;
  };
  // Người được giao việc (myAssignments khác null) chỉ thấy và sửa dòng trong phần chưa nộp của mình.
  const restricted = Boolean(d.myAssignments);
  const myOpen = (d.myAssignments || []).filter((a) => !a.submittedAt);
  const mine = (costCode) => {
    const level = catalog?.costCodes.find((c) => c.code === costCode)?.budgetLevel;
    return myOpen.some((a) => (a.costCode ? a.costCode === costCode : a.budgetLevel === level));
  };
  const formLines = restricted ? d.lines.filter((l) => mine(l.costCode)) : d.lines;
  const total = d.lines.reduce((s, l) => s + l.amount, 0);
  // Chỉnh số khi phiếu đang ở bước cho phép (theo cấu hình luồng), hoặc đã duyệt mà chưa áp dụng.
  const step = d.status === 'PENDING' ? d.flow[d.stepIndex] : null;
  const atStep = Boolean(step) && (step.canAdjust ?? step.role === 'FAD_BUDGET');
  const canAdjust = !frozen && ((can('budget_plan.apply') && (d.status === 'APPROVED' || atStep)) || (atStep && d.canDecide));
  const toForm = (l) => ({
    costCode: l.costCode, costCenter: l.costCenter, projectCode: l.projectCode || '', expenseType: l.expenseType,
    justification: l.justification || '',
    currency: l.currency, amount: l.originalAmount, months: l.months, attributes: l.attributes, costName: l.costName,
  });
  const steps = progress(d, route);
  const divisionName = catalog?.divisions.find((x) => x.code === d.division)?.name || d.division;
  const entering = editable && catalog && (!restricted || myOpen.length > 0);
  const editing = entering || (adjusting && canAdjust && catalog);
  const shownTab = editing ? tab || 'grid' : tab || 'compare';
  const title = `#${d.id} - ${d.year} - ${d.division}`;
  const signedPath = (f) => `/budget-plans/${d.id}/signed-files/${f.id}`;

  // Lưu phiếu; bị đòi lý do thì hỏi rồi gửi lại. Trả về false khi người dùng bỏ.
  const savePlan = async (body) => {
    const path = `/budget-plans/${d.id}`;
    try {
      await api(path, { method: 'PUT', body });
    } catch (e) {
      if (e.code !== 'CHANGE_REASON_REQUIRED') throw e;
      const reasons = await new Promise((resolve) => setNeedReason({ details: e.details || [], resolve }));
      setNeedReason(null);
      if (!reasons) return false;
      await api(path, { method: 'PUT', body: { ...body, reasons } });
    }
    return true;
  };
  const pickLine = (l) => setNumbers({ costCode: l.costCode, expenseType: l.expenseType, item: l.projectCode || '' });

  const importFile = async (file) => {
    if (!file) return;
    setError('');
    setMsg('');
    try {
      const rows = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseText(await file.text());
      const lines = linesForPlan(buildLines(rows), d);
      if (!await ask(`Thay toàn bộ dòng của phiếu bằng ${lines.length} dòng trong tệp?`)) return;
      const reason = await lockReason();
      if (reason === null) return;
      if (!await savePlan({ note: d.note || null, revision: d.revision, lines, reason })) return;
      setMsg('Đã nhập dòng ngân sách từ tệp.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <StageProgress year={d.year} division={d.division} refreshKey={`${d.revision}-${d.status}-${d.stepIndex}-${d.assignments.filter((a) => a.submittedAt).length}-${d.assignments.length}`} />
      <nav className="crumbs" aria-label="Đường dẫn">
        <Link to={back || '/plans'}>{!back ? 'Lập và duyệt phiếu' : back.startsWith('/budget-cycles') ? 'Quay lại Kỳ ngân sách' : back.startsWith('/consolidation') ? 'Quay lại Tổng hợp ngân sách' : 'Quay lại Tổng quan ngân sách'}</Link><span aria-hidden="true">/</span><span>{`Chi tiết phiếu ${title}`}</span>
      </nav>
      <div className="page-head detail-head">
        <div>
          <h2>{`Phiếu dự toán ${title}`} <Badge status={d.status} /></h2>
          <small>{`Hồ sơ dự toán ngân sách năm ${d.year}, đơn vị ${catalog?.divisions.find((x) => x.code === d.division)?.name || d.division}`}</small>
        </div>
        <div className="head-actions">
          <GuideButton route="/plans/:id" />
          {can('record.cancel') && ['DRAFT', 'PENDING', 'RETURNED', 'CHO_KY'].includes(d.status) && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                setError('');
                try {
                  if (await cancelRecord('budget_plan', d.id)) load();
                } catch (e) {
                  setError(e.message);
                }
              }}
            >Hủy hồ sơ lỗi</button>
          )}
          {editable && (
            <label className="btn outline">
              Nhập Excel
              <input type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => { void importFile(e.target.files[0]); e.target.value = ''; }} />
            </label>
          )}
          {canAdjust && <button type="button" className="outline" onClick={() => setAdjusting(!adjusting)}>{adjusting ? 'Đóng điều chỉnh' : 'Điều chỉnh số (FAD)'}</button>}
          <button type="button" className="outline" onClick={() => setNumbers({})}><Icon name="history" size={16} /> <span>Lịch sử thay đổi số</span></button>
          <button type="button" className="outline" onClick={() => exportPlan(d)}>Xuất Excel</button>
        </div>
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      {d.fadDraft && <div className="alert warn">Bản nháp FAD: Phòng ban chưa thấy phiếu này. Số lấy từ forecast, sửa và phát hành ở màn Kỳ ngân sách.</div>}

      {d.locked && open && (
        <div className="alert warn">{d.canEditLocked ? 'Kỳ đã khóa. Bạn vẫn sửa được, mỗi lần lưu phải nhập lý do và số cũ được giữ ở lịch sử phiên bản.' : 'Kỳ ngân sách đã khóa. Chỉ Quản trị mua sắm hoặc FAD sửa được.'}</div>
      )}
      {d.scoped && <div className="alert warn">Bạn đang xem phần được giao. Tổng tiền và các dòng dưới đây chỉ gồm phần đó.</div>}
      {!editable && d.comparison?.rows?.some((r) => r.removed) && (
        <div className="alert warn">
          <b>Mã FAD đã forecast nhưng phiếu không còn:</b>
          {d.comparison.rows.filter((r) => r.removed).map((r) => <div key={r.costCode}>{`${r.costCode}, FAD forecast ${money(r.forecast)} VND. Lý do: ${r.note || 'chưa ghi'}`}</div>)}
        </div>
      )}
      <PlanNext d={d} can={can} editable={editable} restricted={restricted} myOpen={myOpen} canAdjust={canAdjust} frozen={frozen} />

      {catalog && <AssignmentPanel d={d} catalog={catalog} editable={open && !frozen} onError={setError} onDone={(ok) => { setMsg(ok); load(); }} />}

      <div className={`detail workspace ${editing ? 'editing' : ''}`}>
        <div className="ws-col ws-left">
          <h3 className="ws-title">Hồ sơ đính kèm</h3>
          <AttachmentsSection planId={d.id} files={d.signedFiles}
            onError={setError}
            onDropFiles={d.canUploadSigned || d.canApproveImported ? (files) => { setDropped(files); setDialog('upload'); } : null}
          />
          {catalog && <BudgetFiles d={d} editable={open && !frozen} codes={[...new Set(formLines.map((l) => l.costCode))]} onError={setError} />}
        </div>

        <WorkspaceDiffAndGrid d={d} division={divisionName} shown={shownTab} onTab={setTab}>
          {restricted && editable && myOpen.length > 0 && <L8AllocationTable status={d.status} lines={d.lines} total={total} onPick={pickLine} />}
          {editable && catalog && (!restricted || myOpen.length > 0) ? (
            <div className="card">
              {restricted && <div className="alert warn">Bạn chỉ sửa được phần được giao. Lưu xong, bấm Nộp phần của tôi ở bảng phân công.</div>}
              <PlanForm
                key={d.revision}
                comparison={d.comparison}
                askRemoved
                allowed={restricted ? (c) => mine(c.code) : null}
                extra={d.reference ? (lines, addLine) => (
                  <BudgetReference planId={d.id} reference={d.reference} year={d.year} division={d.division}
                    lines={restricted ? [...d.lines.filter((l) => !mine(l.costCode)), ...lines] : lines}
                    onAdd={addLine} canAdd={restricted ? mine : null} />
                ) : null}
                catalog={catalog}
                divisions={[]}
                lockHeader
                submitLabel="Lưu thay đổi"
                initial={{
                  year: d.year,
                  division: d.division,
                  note: d.note || '',
                  removedNotes: d.comparison?.removedNotes || {},
                  lines: formLines.map(toForm),
                }}
                onSubmit={async (v) => {
                  const reason = await lockReason();
                  if (reason === null) return;
                  const saved = await savePlan({ reason, note: v.note || null, removedNotes: v.removedNotes, revision: d.revision, lines: v.lines.map((l) => ({ ...l, projectCode: l.projectCode || null })) });
                  if (!saved) return;
                  setMsg('Đã lưu.');
                  load();
                }}
                actions={restricted || !can('budget_plan.edit') ? null : (
                  <>
                    {!d.fadDraft && <button onClick={() => { load(); setConfirming(true); }}>Gửi duyệt</button>}
                    {!d.fromCycle && <button
                      className="danger"
                      onClick={async () => {
                        if (!await ask(`Xóa phiếu #${d.id}?`)) return;
                        try {
                          await api(`/budget-plans/${id}`, { method: 'DELETE' });
                          nav('/plans');
                        } catch (e) {
                          setError(e.message);
                        }
                      }}
                    >Xóa phiếu</button>}
                  </>
                )}
              />
            </div>
          ) : adjusting && canAdjust && catalog ? (
            <div className="card">
              <div className="alert warn">Số trước khi điều chỉnh được giữ ở lịch sử phiên bản. Khi lưu cần nhập lý do.</div>
              <PlanForm
                key={d.revision}
                comparison={d.comparison}
                catalog={catalog}
                divisions={[]}
                lockHeader
                submitLabel="Lưu điều chỉnh"
                initial={{ year: d.year, division: d.division, note: d.note || '', lines: d.lines.map(toForm) }}
                onSubmit={async (v) => {
                  const note = (await askText('Lý do FAD điều chỉnh số?'))?.trim();
                  if (!note) {
                    notify('Cần nhập lý do điều chỉnh.');
                    return;
                  }
                  await api(`/budget-plans/${id}/fad-adjust`, {
                    method: 'POST',
                    body: { note, revision: d.revision, lines: v.lines.map((l) => ({ ...l, projectCode: l.projectCode || null })) },
                  });
                  setAdjusting(false);
                  setMsg('Đã lưu điều chỉnh.');
                  load();
                }}
              />
            </div>
          ) : (
            <L8AllocationTable status={d.status} lines={d.lines} total={total} onPick={pickLine} />
          )}

          {d.reference && !(editable && catalog && (!restricted || myOpen.length > 0)) && (
            <BudgetReference planId={d.id} reference={d.reference} year={d.year} division={d.division} lines={d.lines} />
          )}

        </WorkspaceDiffAndGrid>

        <div className="ws-col ws-right">
          <h3 className="ws-title">Phê duyệt và tương tác nhanh</h3>
          <RecordInfoSection d={d} total={total} route={route} division={catalog?.divisions.find((x) => x.code === d.division)} />
          <WorkflowProgressPanel status={d.status} route={route} steps={steps} />
          {d.external && (
            <ExternalApproval info={d.external} path={`/budget-plans/${d.id}`}
              onOpen={(f) => void saveFile(`/budget-plans/${d.id}/signed-files/${f.id}`).catch((e) => setError(e.message))}
              onDone={(ok) => { setMsg(ok); load(); }} />
          )}
          {!editable && (
            <ApprovalActionBar
              key={`${d.status}-${d.stepIndex}`}
              d={d}
              route={route}
              steps={steps}
              canReopen={!frozen && d.status === 'APPROVED' && can('budget_plan.apply')}
              onDecision={(decision, comment, returnTo) => void act('decision', { decision, comment, returnTo })}
              onReopen={async () => {
                const reason = await askText('Lý do yêu cầu điều chỉnh?');
                if (reason !== null && !reason.trim()) notify('Cần nhập lý do yêu cầu điều chỉnh.');
                if (reason?.trim()) void act('reopen', { reason: reason.trim() });
              }}
              onDialog={setDialog}
            />
          )}
          <button type="button" className="link-btn audit-link" onClick={() => setAudit(true)}>Xem lịch sử chi tiết (Audit Trail) →</button>
        </div>
      </div>

      {numbers && (
        <HistoryDrawer year={d.year} division={d.division} {...numbers} onClose={closeNumbers}
          refreshKey={`${d.revision}-${d.status}-${d.stepIndex}`} />
      )}
      {needReason && <ReasonModal details={needReason.details} onDone={needReason.resolve} />}
      {audit && <AuditTrailDrawer d={d} steps={steps} onClose={closeAudit} onDownload={setPreview} />}
      {preview && (
        <FilePreviewModal name={preview.name} load={serverFile(signedPath(preview))} onDownload={() => saveFile(signedPath(preview)).catch((e) => setError(e.message))} onClose={closePreview} />
      )}
      {dialog === 'upload' && (
        <SignedUploadModal initialFiles={dropped} path={`/budget-plans/${d.id}/signed-files`} done="Đã đính bản ký, phiếu được duyệt." hint="Đính bản đã ký đủ chữ ký theo thẩm quyền. Đính xong phiếu chuyển sang Đã duyệt." onClose={closeDialog} onDone={(ok) => { closeDialog(); setMsg(ok); load(); }} />
      )}
      {dialog === 'confirm' && (
        <ConfirmSigningModal returnOnly path={`/budget-plans/${d.id}/signing`} onClose={closeDialog} onDone={(ok) => { setDialog(null); setMsg(ok); load(); }} />
      )}
      {confirming && route && (
        <Modal title="Gửi duyệt phiếu" onClose={closeConfirm}>
          {route.problem && <div className="alert warn">{route.problem}</div>}
          {route.submitBlocked && <div className="alert warn">{route.submitBlocked}</div>}
          {d.assignments.some((a) => !a.submittedAt) && (
            <div className="alert warn">
              <b>Còn phần được giao chưa nộp: </b>
              <span>{d.assignments.filter((a) => !a.submittedAt).map((a) => `${a.costCode || a.budgetLevel} (${a.userName})`).join(', ')}</span>
              <div>Vẫn gửi duyệt được, số đang có trong phiếu sẽ được trình.</div>
            </div>
          )}
          {!route.problem && <p>Phiếu sẽ đi lần lượt qua những người sau (theo nội dung đã lưu):</p>}
          <ol className="approvers">
            {route.steps.map((s) => (
              <li key={s.id}>
                <b>{s.people.join(', ') || 'Chưa có người đủ điều kiện'}</b>
                <small>{s.name} · {ROLE_LABEL[s.role] || s.roleName || s.role}</small>
              </li>
            ))}
          </ol>
          <div className="form-actions">
            <button type="button" className="outline" onClick={closeConfirm}>Hủy</button>
            <button type="button" disabled={Boolean(route.problem || route.submitBlocked)} data-why={route.problem || route.submitBlocked} onClick={() => { closeConfirm(); void act('submit'); }}>Gửi duyệt</button>
          </div>
        </Modal>
      )}
    </>
  );
}
