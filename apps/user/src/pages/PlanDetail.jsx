import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { exportPlan, linesForPlan } from '../budgetExport';
import { MONTHS, buildLines, parseText } from '../budgetTemplate';
import { readXlsx } from '../xlsx';
import { cancelRecord } from '../cancel';
import { useCatalog } from '../catalog';
import FlowMap from '../FlowMap';
import { saveFile } from '../review';
import { ConfirmSigningModal, SignedUploadModal } from '../signing';
import { Badge, Duty, ROLE_LABEL } from '../status';
import PlanForm from './PlanForm';
import Versions from './Versions';
import { Modal, Skeleton } from '../ui';

const TABS = [['info', 'Thông tin phiếu'], ['process', 'Quá trình xử lý']];

export default function PlanDetail() {
  const { id } = useParams();
  const { user, can } = useAuth();
  const catalog = useCatalog();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [comment, setComment] = useState('');
  const [route, setRoute] = useState(null);
  const [tab, setTab] = useState('info');
  const [confirming, setConfirming] = useState(false);
  const closeConfirm = useCallback(() => setConfirming(false), []);
  const [dialog, setDialog] = useState(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  const load = useCallback(() => {
    api(`/budget-plans/${id}`)
      .then(setD)
      .catch((e) => setError(e.message));
    api(`/budget-plans/${id}/route`)
      .then(setRoute)
      .catch(() => setRoute(null));
  }, [id]);
  useEffect(load, [load]);

  const act = async (path, body) => {
    setError('');
    setMsg('');
    try {
      await api(`/budget-plans/${id}/${path}`, { method: 'POST', body });
      setComment('');
      setMsg('Đã cập nhật.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!d || !user) return <>{error ? <div className="alert error">{error}</div> : <Skeleton />}</>;

  const editable = ['DRAFT', 'RETURNED'].includes(d.status) && can('budget_plan.edit');

  const importFile = async (file) => {
    if (!file) return;
    setError('');
    setMsg('');
    try {
      const rows = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseText(await file.text());
      const lines = linesForPlan(buildLines(rows), d);
      if (!window.confirm(`Thay toàn bộ dòng của phiếu bằng ${lines.length} dòng trong tệp?`)) return;
      await api(`/budget-plans/${d.id}`, { method: 'PUT', body: { note: d.note || null, lines } });
      setMsg('Đã nhập dòng ngân sách từ tệp.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };
  const total = d.lines.reduce((s, l) => s + l.amount, 0);
  const monthly = d.lines.some((l) => l.months);
  const extra = [...new Set(d.lines.flatMap((l) => Object.keys(l.attributes || {})))];

  return (
    <>
      <p><Link to="/plans">&larr; Danh sách</Link></p>
      <h2>Phiếu dự toán #{d.id} - {d.year} - {d.division} <Badge status={d.status} /></h2>
      <div className="tabs" role="tablist">
        {TABS.map(([key, name]) => (
          <button type="button" role="tab" key={key} aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{name}</button>
        ))}
      </div>
      {error && <div className="alert error">{error}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      {/* Chỉ ẩn, không gỡ: phiếu đang sửa dở giữ nguyên khi đổi tab. */}
      <div role="tabpanel" hidden={tab !== 'info'}>
      {can('record.cancel') && ['DRAFT', 'PENDING', 'RETURNED', 'CHO_KY'].includes(d.status) && (
        <p>
          <button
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
        </p>
      )}
      {d.status === 'CHO_KY' && (
        <div className="notice">
          <b>Chờ ký:</b>
          <span>Đã rà soát xong. Trình ký theo thẩm quyền, FAD đính bản đã ký là phiếu được duyệt.</span>
        </div>
      )}
      {(d.canUploadSigned || d.signedFiles.length > 0) && (
        <div className="card">
          <h3>Bản đã ký</h3>
          {d.signing && <p>{`${d.signing.documentNo} · ${d.signing.signer}`}</p>}
          {d.signedFiles.map((f) => (
            <div key={f.id} className="file-row">
              <div><b>{f.name}</b><small>{`${f.uploadedByName} · ${new Date(f.createdAt).toLocaleString('vi-VN')}`}</small></div>
              <button type="button" className="outline" onClick={() => saveFile(`/budget-plans/${d.id}/signed-files/${f.id}`).catch((e) => setError(e.message))}>Tải về</button>
            </div>
          ))}
          <div className="form-actions">
            {d.canUploadSigned && <button type="button" onClick={() => setDialog('upload')}>Đính bản đã ký</button>}
            {d.canUploadSigned && <button type="button" className="outline" onClick={() => setDialog('confirm')}>Trả lại để sửa</button>}
          </div>
        </div>
      )}
      {dialog === 'upload' && (
        <SignedUploadModal path={`/budget-plans/${d.id}/signed-files`} done="Đã đính bản ký, phiếu được duyệt." hint="Đính bản đã ký đủ chữ ký theo thẩm quyền. Đính xong phiếu chuyển sang Đã duyệt." onClose={closeDialog} onDone={(ok) => { setDialog(null); setMsg(ok); load(); }} />
      )}
      {dialog === 'confirm' && (
        <ConfirmSigningModal returnOnly path={`/budget-plans/${d.id}/signing`} onClose={closeDialog} onDone={(ok) => { setDialog(null); setMsg(ok); load(); }} />
      )}
      {d.status === 'APPROVED' && (
        <p className="muted">
          Đã duyệt, chờ FAD áp dụng chính thức tại trang <Link to="/consolidation">Tổng hợp ngân sách</Link>.{' '}
          {can('budget_plan.apply') && (
            <button
              className="outline"
              onClick={() => {
                const reason = window.prompt('Lý do yêu cầu điều chỉnh?');
                if (reason?.trim()) void act('reopen', { reason: reason.trim() });
              }}
            >Mở điều chỉnh</button>
          )}
        </p>
      )}
      {d.note && <p className="muted">{d.note}</p>}
      <p className="plan-tools">
        <button type="button" className="outline" onClick={() => exportPlan(d)}>Xuất Excel</button>
        {editable && (
          <label className="btn outline">
            Nhập Excel
            <input type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => { void importFile(e.target.files[0]); e.target.value = ''; }} />
          </label>
        )}
      </p>
      {d.canApproveImported && (
        <div className="notice">
          <span>Ngân sách này đã được duyệt ngoài hệ thống? Đính bản duyệt để chuyển thẳng sang Đã duyệt.</span>
          <button type="button" className="outline" onClick={() => setDialog('upload')}>Đính bản đã duyệt</button>
        </div>
      )}
      {d.status === 'CHO_KY' && route?.signers && (
        <div className="notice"><b>Chờ đính bản ký:</b><b>{route.signers.people.join(', ') || 'Chưa có người đủ điều kiện'}</b></div>
      )}
      {d.status === 'PENDING' && route?.steps.filter((s) => s.state === 'current').map((s) => (
        <div className="notice" key={s.id}><b>Đang chờ:</b><span>{s.name}</span><span>—</span><b>{s.people.join(', ') || 'Chưa có người đủ điều kiện'}</b></div>
      ))}
      {confirming && route && (
        <Modal title="Gửi duyệt phiếu" onClose={closeConfirm}>
          {route.problem && <div className="alert warn">{route.problem}</div>}
          {route.submitBlocked && <div className="alert warn">{route.submitBlocked}</div>}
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
            <button type="button" disabled={Boolean(route.problem || route.submitBlocked)} onClick={() => { closeConfirm(); void act('submit'); }}>Gửi duyệt</button>
          </div>
        </Modal>
      )}

      {editable && catalog ? (
        <div className="card">
          <PlanForm
            catalog={catalog}
            divisions={[]}
            lockHeader
            submitLabel="Lưu thay đổi"
            initial={{
              year: d.year,
              division: d.division,
              note: d.note || '',
              lines: d.lines.map((l) => ({
                costCode: l.costCode, costCenter: l.costCenter, projectCode: l.projectCode || '', expenseType: l.expenseType,
                currency: l.currency, amount: l.originalAmount, months: l.months, attributes: l.attributes, costName: l.costName,
              })),
            }}
            onSubmit={async (v) => {
              await api(`/budget-plans/${id}`, {
                method: 'PUT',
                body: { note: v.note || null, lines: v.lines.map((l) => ({ ...l, projectCode: l.projectCode || null })) },
              });
              setMsg('Đã lưu.');
              load();
            }}
            actions={(
              <>
                <button onClick={() => { load(); setConfirming(true); }}>Gửi duyệt</button>
                <button
                  className="danger"
                  onClick={async () => {
                    if (!window.confirm(`Xóa phiếu #${d.id}?`)) return;
                    try {
                      await api(`/budget-plans/${id}`, { method: 'DELETE' });
                      nav('/plans');
                    } catch (e) {
                      setError(e.message);
                    }
                  }}
                >Xóa phiếu</button>
              </>
            )}
          />
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Nhóm ngân sách</th><th>Mã chi phí (L8)</th><th>Tên mã</th><th>Cost Center</th><th>Dự án (L10)</th><th>Loại</th>
                {extra.map((k) => <th key={k}>{k}</th>)}
                {monthly && MONTHS.map((m) => <th key={m} className="num">{m}</th>)}
                <th className="num">Nguyên tệ</th><th className="num">Quy đổi VND</th>
              </tr>
            </thead>
            <tbody>
              {d.lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.budgetLevel || '-'}</td><td>{l.costCode}</td><td>{l.costName}</td><td>{l.costCenter}</td><td>{l.projectCode || '-'}</td><td>{l.expenseType}</td>
                  {extra.map((k) => <td key={k}>{l.attributes[k]}</td>)}
                  {monthly && MONTHS.map((m, n) => <td key={m} className="num">{l.months ? money(l.months[n]) : '-'}</td>)}
                  <td className="num">{money(l.originalAmount)} {l.currency}</td><td className="num">{money(l.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={7 + extra.length + (monthly ? 12 : 0)}><strong>Tổng</strong></td><td className="num"><strong>{money(total)}</strong></td></tr></tfoot>
          </table>
        </div>
      )}

      {d.canDecide && (
        <div className="card pinned" style={{ marginTop: 16 }}>
          <h3>Xử lý duyệt: {d.flow[d.stepIndex]?.name}</h3>
          <label>
            Nhận xét (bắt buộc khi trả lại)
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} />
          </label>
          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={() => void act('decision', { decision: 'APPROVE', comment: comment || null })}>{d.flow[d.stepIndex]?.kind === 'CONTROL' ? 'Đồng ý' : 'Duyệt'}</button>
            <button className="danger" onClick={() => void act('decision', { decision: 'RETURN', comment })}>Trả lại</button>
          </div>
        </div>
      )}
      {d.blockedMessage && <p className="muted">{d.blockedMessage}</p>}

      {d.versions.length > 0 && <Versions versions={d.versions} lines={d.lines} />}
      </div>

      <div role="tabpanel" hidden={tab !== 'process'}>
      <FlowMap type="budget_plan" url={`/budget-plans/${d.id}/route`} reloadKey={`${d.status}-${d.stepIndex}-${total}-${d.lines.length}`} />
      <h3>Lịch sử xử lý</h3>
      <table>
        <thead><tr><th>Thời điểm</th><th>Bước</th><th>Người xử lý</th><th>Quyết định</th><th>Nhận xét</th></tr></thead>
        <tbody>
          {d.approvals.map((a) => (
            <tr key={a.id}>
              <td>{new Date(a.createdAt).toLocaleString('vi-VN')}</td><td><Duty kind={a.kind} /> {ROLE_LABEL[a.step] || a.step}</td><td>{a.actorName}</td>
              <td>{{ APPROVE: 'Duyệt', RETURN: 'Trả lại', REJECT: 'Từ chối', CANCEL: 'Hủy' }[a.decision]}</td><td>{a.comment}</td>
            </tr>
          ))}
          {d.approvals.length === 0 && <tr><td colSpan={5} className="muted">Chưa có.</td></tr>}
        </tbody>
      </table>
      </div>

    </>
  );
}
