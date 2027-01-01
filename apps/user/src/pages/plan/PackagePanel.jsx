import { useEffect, useRef, useState } from 'react';
import { api, money } from '../../api';
import { useAuth } from '../../auth';
import { Icon } from '../../icons';
import { notify } from '../../notify';
import { encodeFiles, saveFile } from '../../review';
import { Badge } from '../../status';
import { Modal } from '../../ui';
import { ask, askText } from '../../dialog';

export const LEVEL_LABEL = { CEO: 'CEO', BOARD: 'HĐQT', AGM: 'ĐHĐCĐ' };
const day = (s) => s.split('-').reverse().join('/');

// Ghi nhận quyết định của cấp đang chờ, bắt buộc có văn bản và tệp bằng chứng.
function DecisionModal({ pack, onClose, onDone }) {
  const [v, setV] = useState({ decision: 'APPROVE', documentNo: '', documentDate: '', reason: '', returnTo: 'FAD', divisions: [] });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch) => setV((x) => ({ ...x, ...patch }));
  const reject = v.decision === 'REJECT';
  const level = LEVEL_LABEL[pack.level];

  const why = (!v.documentNo.trim() && 'Cần nhập số văn bản.')
    || (!v.documentDate && 'Cần chọn ngày văn bản.')
    || (!files.length && 'Cần đính tệp bằng chứng.')
    || (reject && !v.reason.trim() && 'Cần nhập lý do từ chối.')
    || (reject && v.returnTo === 'DIVISION' && !v.divisions.length && 'Chọn Phòng ban phải làm lại.');

  const submit = async () => {
    if (!await ask(`Ghi nhận ${level} ${reject ? 'từ chối' : 'đã duyệt'} gói trình v${pack.version}? Không sửa lại được.`)) return;
    setBusy(true);
    setError('');
    try {
      await api(`/budget-packages/${pack.id}/decisions`, {
        method: 'POST',
        body: {
          level: pack.level, decision: v.decision, documentNo: v.documentNo, documentDate: v.documentDate,
          reason: v.reason || null, returnTo: reject ? v.returnTo : null, divisions: reject && v.returnTo === 'DIVISION' ? v.divisions : null,
          files: await encodeFiles(files),
        },
      });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={`Ghi nhận quyết định của ${level}`} onClose={onClose}>
      {error && <div className="alert error" role="alert">{error}</div>}
      <div className="form-grid">
        <label>Kết quả
          <select value={v.decision} onChange={(e) => set({ decision: e.target.value })}>
            <option value="APPROVE">Phê duyệt</option>
            <option value="REJECT">Từ chối</option>
          </select>
        </label>
        <label>Số văn bản *<input value={v.documentNo} maxLength={100} onChange={(e) => set({ documentNo: e.target.value })} /></label>
        <label>Ngày văn bản *<input type="date" value={v.documentDate} onChange={(e) => set({ documentDate: e.target.value })} /></label>
        <label className="full">Tệp bằng chứng *<input type="file" multiple accept=".docx,.xlsx,.pdf,.msg" onChange={(e) => setFiles([...e.target.files])} /></label>
        {reject && (
          <>
            <label className="full">Lý do từ chối *<input value={v.reason} maxLength={1000} onChange={(e) => set({ reason: e.target.value })} /></label>
            <label>Trả về
              <select value={v.returnTo} onChange={(e) => set({ returnTo: e.target.value })}>
                <option value="FAD">FAD chỉnh lại</option>
                <option value="DIVISION">Phòng ban làm lại</option>
              </select>
            </label>
            {v.returnTo === 'DIVISION' && (
              <label className="full">Phòng ban phải làm lại *
                <select multiple value={v.divisions} onChange={(e) => set({ divisions: [...e.target.selectedOptions].map((o) => o.value) })}>
                  {pack.plans.map((p) => <option key={p.division} value={p.division}>{p.division}</option>)}
                </select>
              </label>
            )}
          </>
        )}
      </div>
      <div className="form-actions">
        <button type="button" className="outline" onClick={onClose}>Hủy</button>
        <button type="button" className={reject ? 'danger' : ''} disabled={busy || Boolean(why)} data-why={why || 'Đang gửi.'} onClick={() => void submit()}>Ghi nhận</button>
      </div>
    </Modal>
  );
}

// Đối chiếu hai phiên bản gói trình: chỉ hiện dòng có số thay đổi.
function CompareVersions({ packages, onError }) {
  const [from, setFrom] = useState(packages[1].id);
  const [to, setTo] = useState(packages[0].id);
  const [result, setResult] = useState(null);

  useEffect(() => {
    setResult(null);
    api(`/budget-packages/compare?from=${from}&to=${to}`).then(setResult).catch((e) => onError(e.message));
  }, [from, to, onError]);

  const pick = (label, value, set) => (
    <label>{label}
      <select value={value} onChange={(e) => set(Number(e.target.value))}>
        {packages.map((p) => <option key={p.id} value={p.id}>{`v${p.version}`}</option>)}
      </select>
    </label>
  );

  return (
    <section>
      <h4>So sánh phiên bản</h4>
      <div className="head-actions">{pick('Bản cũ', from, setFrom)}{pick('Bản mới', to, setTo)}</div>
      {result && (
        <>
          <p className="muted">{`Tổng v${result.fromVersion}: ${money(result.from)} · v${result.toVersion}: ${money(result.to)} · Chênh lệch: ${money(result.diff)} VND`}</p>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Phòng ban</th><th>Mã chi phí</th><th>BAU/NEW</th><th className="num">{`v${result.fromVersion}`}</th><th className="num">{`v${result.toVersion}`}</th><th className="num">Chênh lệch</th></tr></thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr key={`${r.division}|${r.costCode}|${r.expenseType}`}>
                    <td>{r.division}</td>
                    <td>{r.costCode}{r.costName && <><br /><small className="muted">{r.costName}</small></>}</td>
                    <td>{r.expenseType}</td>
                    <td className="num">{r.from === null ? '-' : money(r.from)}</td>
                    <td className="num">{r.to === null ? '-' : money(r.to)}</td>
                    <td className={`num ${r.diff < 0 ? 'neg' : ''}`}>{money(r.diff)}</td>
                  </tr>
                ))}
                {!result.rows.length && <tr><td colSpan="6" className="empty">Hai bản giống nhau về số.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

// Gói trình CEO, HĐQT, ĐHĐCĐ của một năm.
export default function PackagePanel({ year, info, onChange, onError }) {
  const { can, user } = useAuth();
  // Vai trò cấp cao chỉ ghi cấp mình; máy chủ kiểm lại.
  const levelRoles = (user?.roles || []).filter((r) => LEVEL_LABEL[r]);
  const mayDecide = (level) => !levelRoles.length || levelRoles.includes(level) || user.roles.includes('FAD_BUDGET');
  const [deciding, setDeciding] = useState(null);
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);
  const target = useRef(null);
  const pending = info.packages.find((p) => p.status === 'PENDING');

  const run = async (work) => {
    setBusy(true);
    onError('');
    try {
      await work();
      onChange();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    let missingReason = null;
    if (info.missing.length) {
      missingReason = await askText(`Còn Phòng ban chưa sẵn sàng: ${info.missing.join(', ')}.\nNhập lý do trình khi chưa đủ:`);
      if (missingReason === null) return;
      if (!missingReason.trim()) {
        notify('Cần nhập lý do trình khi chưa đủ Phòng ban.');
        return;
      }
    } else if (!await ask(`Lập gói trình ${info.ready} phiếu năm ${year}?`)) return;
    void run(() => api('/budget-packages', { method: 'POST', body: { year, missingReason } }));
  };

  const upload = (list) => {
    if (!list.length) return;
    void run(async () => api(`/budget-packages/${target.current}/files`, { method: 'POST', body: { files: await encodeFiles(list) } }));
  };

  return (
    <div className="card">
      <h3>Gói trình CEO, HĐQT, ĐHĐCĐ</h3>
      {can('budget_package.manage') && (
        <div className="head-actions">
          <button
            type="button"
            disabled={busy || Boolean(pending) || !info.ready}
            data-why={pending ? 'Đang có gói trình chờ quyết định.' : 'Chưa có phiếu nào đã duyệt cấp Khối.'}
            onClick={create}
          >Lập gói trình ({info.ready})</button>
        </div>
      )}
      <input ref={picker} type="file" multiple accept=".docx,.xlsx,.pdf,.msg" hidden onChange={(e) => { upload([...e.target.files]); e.target.value = ''; }} />
      {!info.packages.length && <p className="muted">Chưa lập gói trình cho năm này.</p>}
      {info.packages.length > 1 && <CompareVersions key={info.packages[0].id} packages={info.packages} onError={onError} />}
      {info.packages.map((p) => (
        <section key={p.id}>
          <h4>{`Gói v${p.version} · ${money(p.total)} VND`} <Badge status={p.status} /></h4>
          <p className="muted">
            {`${p.createdBy} lập ${new Date(p.createdAt).toLocaleString('vi-VN')} · ${p.plans.map((x) => x.division).join(', ')}`}
            {p.status === 'PENDING' && ` · Đang chờ ${LEVEL_LABEL[p.level]}`}
          </p>
          {p.missingReason && <div className="alert warn">{`Trình khi chưa đủ Phòng ban: ${p.missingReason}`}</div>}
          {p.decisions.length > 0 && (
            <table>
              <thead><tr><th>Cấp</th><th>Kết quả</th><th>Văn bản</th><th>Ngày</th><th>Người ghi nhận</th></tr></thead>
              <tbody>
                {p.decisions.map((d) => (
                  <tr key={d.level}>
                    <td>{LEVEL_LABEL[d.level]}</td>
                    <td>
                      <Badge status={d.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'} />
                      {d.reason && <><br /><small className="muted">{d.reason}</small></>}
                      {d.returnTo === 'DIVISION' && <><br /><small className="muted">{`Trả về: ${d.divisions.join(', ')}`}</small></>}
                    </td>
                    <td>{d.documentNo}</td>
                    <td>{day(d.documentDate)}</td>
                    <td>{d.recordedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="head-actions">
            {p.files.map((f) => (
              <button key={f.id} type="button" className="outline" onClick={() => saveFile(`/budget-attachments/${f.id}/download`).catch((e) => onError(e.message))}>
                {f.version > 1 ? `${f.name} (v${f.version})` : f.name}
              </button>
            ))}
            {p.status === 'PENDING' && can('budget_package.manage') && (
              <button type="button" className="outline" disabled={busy} data-why="Đang tải tệp lên." onClick={() => { target.current = p.id; picker.current.click(); }}>
                <Icon name="upload" size={16} /> Đính tài liệu trình
              </button>
            )}
            {p.status === 'PENDING' && can('budget_package.decide') && mayDecide(p.level) && (
              <button type="button" onClick={() => setDeciding(p)}>{`Ghi nhận quyết định ${LEVEL_LABEL[p.level]}`}</button>
            )}
          </div>
        </section>
      ))}
      {deciding && <DecisionModal pack={deciding} onClose={() => setDeciding(null)} onDone={() => { setDeciding(null); onChange(); }} />}
    </div>
  );
}
