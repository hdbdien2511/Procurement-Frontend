import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { useCatalog } from '../catalog';
import PlanForm from './PlanForm';

export default function PlanDetail() {
  const { id } = useParams();
  const { user, hasRole } = useAuth();
  const catalog = useCatalog();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [comment, setComment] = useState('');

  const load = useCallback(() => {
    api(`/budget-plans/${id}`)
      .then(setD)
      .catch((e) => setError(e.message));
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

  if (!d || !user) return <>{error ? <div className="error">{error}</div> : 'Đang tải...'}</>;

  const editable = ['DRAFT', 'RETURNED'].includes(d.status) && hasRole('REQUESTER', 'FAD_BUDGET');
  const ownerStep = d.status === 'PENDING_OWNER' && hasRole('BUDGET_OWNER');
  const fadStep = d.status === 'PENDING_FAD' && hasRole('FAD_BUDGET');
  const isEditor = d.createdBy === user.id || d.editorIds.includes(user.id);
  const canDecide = (ownerStep || fadStep) && !isEditor;
  const total = d.lines.reduce((s, l) => s + l.amount, 0);

  return (
    <>
      <p><Link to="/plans">&larr; Danh sách</Link></p>
      <h2>Phiếu dự toán #{d.id} - {d.year} - {d.division} <span className={`badge ${d.status}`}>{d.status}</span></h2>
      {d.note && <p className="muted">{d.note}</p>}
      {error && <div className="error">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      {editable && catalog ? (
        <>
          <PlanForm
            catalog={catalog}
            divisions={[]}
            lockHeader
            submitLabel="Lưu thay đổi"
            initial={{
              year: d.year,
              division: d.division,
              note: d.note || '',
              lines: d.lines.map((l) => ({ ...l, projectCode: l.projectCode || '' })),
            }}
            onSubmit={async (v) => {
              await api(`/budget-plans/${id}`, {
                method: 'PUT',
                body: { note: v.note || null, lines: v.lines.map((l) => ({ ...l, projectCode: l.projectCode || null })) },
              });
              setMsg('Đã lưu.');
              load();
            }}
          />
          <button onClick={() => void act('submit')}>Gửi duyệt</button>{' '}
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
      ) : (
        <table>
          <thead><tr><th>Code chi phí</th><th>Cost Center</th><th>Dự án</th><th className="num">Số tiền (VND)</th></tr></thead>
          <tbody>
            {d.lines.map((l) => (
              <tr key={l.id}><td>{l.costCode}</td><td>{l.costCenter}</td><td>{l.projectCode || 'BAU'}</td><td className="num">{money(l.amount)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={3}><strong>Tổng</strong></td><td className="num"><strong>{money(total)}</strong></td></tr></tfoot>
        </table>
      )}

      {canDecide && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Xử lý duyệt ({ownerStep ? 'BUDGET_OWNER' : 'FAD_BUDGET'})</h3>
          <label>
            Nhận xét (bắt buộc khi trả lại)
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} />
          </label>
          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={() => void act('decision', { decision: 'APPROVE', comment: comment || null })}>Duyệt</button>
            <button className="danger" onClick={() => void act('decision', { decision: 'RETURN', comment })}>Trả lại</button>
          </div>
        </div>
      )}
      {(ownerStep || fadStep) && isEditor && (
        <p className="muted">Bạn là người lập hoặc sửa phiếu nên không được tự duyệt.</p>
      )}

      <h3>Lịch sử duyệt</h3>
      <table>
        <thead><tr><th>Thời điểm</th><th>Bước</th><th>Người xử lý</th><th>Quyết định</th><th>Nhận xét</th></tr></thead>
        <tbody>
          {d.approvals.map((a) => (
            <tr key={a.id}>
              <td>{new Date(a.createdAt).toLocaleString('vi-VN')}</td><td>{a.step}</td><td>{a.actorName}</td>
              <td>{a.decision}</td><td>{a.comment}</td>
            </tr>
          ))}
          {d.approvals.length === 0 && <tr><td colSpan={5} className="muted">Chưa có.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
