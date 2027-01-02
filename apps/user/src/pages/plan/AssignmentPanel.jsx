import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { notify } from '../../notify';
import { dayTime } from './flow';
import { ask, askText } from '../../dialog';

const vnDate = (s) => (s ? s.split('-').reverse().join('/') : '-');

// Giao Main Item / mã chi phí cho chuyên viên, theo dõi ai đã nộp phần mình.
export default function AssignmentPanel({ d, catalog, editable, onDone, onError }) {
  const { user, can } = useAuth();
  const manage = editable && can('budget_plan.assign');
  const [people, setPeople] = useState([]);
  const [form, setForm] = useState({ userId: '', kind: 'budgetLevel', value: '', dueAt: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (manage) api(`/budget-plans/${d.id}/assignees`).then(setPeople).catch((e) => onError(e.message));
  }, [d.id, manage]);

  const own = catalog.divisions.find((x) => x.code === d.division)?.costCodes;
  const codes = catalog.costCodes.filter((c) => c.active && (!own || own.includes(c.code)));
  // Theo thứ tự đã sắp ở Danh mục.
  const used = new Set(codes.map((c) => c.budgetLevel).filter(Boolean));
  const levels = (catalog?.mainItems || []).map((x) => x.name).filter((name) => used.has(name));

  const run = async (path, options, ok) => {
    setBusy(true);
    onError('');
    try {
      await api(`/budget-plans/${d.id}/assignments${path}`, options);
      onDone(ok);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Phần của người khác có dòng trùng, tính giống máy chủ.
  const levelOf = (x) => (x.costCode ? catalog.costCodes.find((c) => c.code === x.costCode)?.budgetLevel : x.budgetLevel);
  const clashesWith = (next) => d.assignments.filter((a) => a.userId !== next.userId && (a.costCode || a.budgetLevel) && (
    (a.costCode && next.costCode) ? a.costCode === next.costCode : levelOf(a) && levelOf(a) === levelOf(next)
  ));
  const overlapped = d.assignments.filter((a) => clashesWith(a).length);

  const assign = async (e) => {
    e.preventDefault();
    if (!form.userId || !form.value) {
      notify('Chọn người nhận và phần được giao.');
      return;
    }
    const body = { userId: Number(form.userId), [form.kind]: form.value, dueAt: form.dueAt || null };
    const taken = clashesWith(body);
    if (taken.length) {
      const list = taken.map((a) => `${a.costCode || a.budgetLevel} (${a.userName})`).join(', ');
      if (!await ask(`Thu hồi phần đang trùng: ${list}, rồi giao phần mới?`)) return;
      body.replace = true;
    }
    await run('', { method: 'POST', body }, 'Đã giao việc.');
    setForm({ ...form, value: '' });
  };

  const giveBack = async (a) => {
    const reason = await askText('Lý do trả lại phần này?');
    if (reason === null) return;
    if (!reason.trim()) notify('Cần nhập lý do trả lại.');
    else void run(`/${a.id}/return`, { method: 'POST', body: { reason: reason.trim() } }, 'Đã trả lại phần này.');
  };

  if (!manage && !d.assignments.length) return null;

  return (
    <div className="card">
      <h3>Phân công lập ngân sách</h3>
      {manage && overlapped.length > 0 && (
        <div className="alert warn">Có phần giao chồng nhau cho nhiều người, người lưu sau sẽ ghi đè số của người trước. Thu hồi bớt một phần ở bảng dưới.</div>
      )}
      {d.assignments.length > 0 ? (
        <table>
          <thead><tr><th>Người lập</th><th>Phần được giao</th><th>Hạn</th><th>Tiến độ</th><th /></tr></thead>
          <tbody>
            {d.assignments.map((a) => (
              <tr key={a.id}>
                <td>{a.userName}</td>
                <td>{a.costCode || a.budgetLevel}{' '}{overlapped.includes(a) && <span className="badge PENDING">Giao chồng</span>}</td>
                <td>{vnDate(a.dueAt)}</td>
                <td>{a.submittedAt ? <span className="badge APPROVED">{`Đã nộp ${dayTime(a.submittedAt)}`}</span> : <span className="badge DRAFT">Đang lập</span>}</td>
                <td>
                  {editable && a.userId === user.id && !a.submittedAt && (
                    <button type="button" disabled={busy} data-why="Đang xử lý." onClick={() => void run(`/${a.id}/submit`, { method: 'POST', body: {} }, 'Đã nộp phần của bạn.')}>Nộp phần của tôi</button>
                  )}
                  {manage && a.submittedAt && <button type="button" className="outline" onClick={() => giveBack(a)}>Trả lại</button>}
                  {manage && (
                    <button type="button" className="danger" onClick={async () => { if (await ask('Thu hồi phần đã giao?')) void run(`/${a.id}`, { method: 'DELETE' }, 'Đã thu hồi.'); }}>Thu hồi</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">Chưa giao cho ai. Khi đã giao, chuyên viên chỉ sửa được phần của mình.</p>}
      {manage && (
        <form className="form-grid" onSubmit={assign}>
          <label>Người lập
            <select value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })}>
              <option value="">Chọn người</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
            </select>
          </label>
          <label>Giao theo
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value, value: '' })}>
              <option value="budgetLevel">Main Item</option>
              <option value="costCode">Mã chi phí</option>
            </select>
          </label>
          <label>Phần được giao
            <select value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })}>
              <option value="">Chọn phần</option>
              {form.kind === 'costCode'
                ? codes.map((c) => <option key={c.code} value={c.code}>{`${c.code} - ${c.name}`}</option>)
                : levels.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
          <label>Hạn<input type="date" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} /></label>
          <div className="full form-actions"><button type="submit" disabled={busy} data-why="Đang xử lý.">Giao việc</button></div>
        </form>
      )}
    </div>
  );
}
