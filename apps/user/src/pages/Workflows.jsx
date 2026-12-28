import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api';
import { DUTY, Duty, ROLE_LABEL } from '../status';
import { Req } from '../ui';

const TYPES = {
  budget_plan: 'Phiếu dự toán ngân sách',
  budget_adjustment: 'Điều chỉnh ngân sách',
  supplier: 'Hồ sơ nhà cung cấp',
  supplier_evaluation: 'Đánh giá nhà cung cấp',
};

let seq = 0;
const newStep = (role, label) => ({ id: `n${Date.now()}-${(seq += 1)}`, name: `${label} kiểm soát`, role, kind: 'CONTROL', minAmount: null });

// Các khoảng số tiền có đường đi khác nhau, tính từ những ngưỡng đang đặt.
function ranges(steps) {
  const marks = [...new Set(steps.map((s) => s.minAmount).filter((v) => v !== null))].sort((a, b) => a - b);
  return [null, ...marks].map((from, i) => ({
    from,
    to: marks[i] ?? null,
    path: steps.filter((s) => s.minAmount === null || (from !== null && s.minAmount <= from)),
  }));
}

const rangeLabel = ({ from, to }) => {
  if (from === null) return to === null ? 'Mọi giá trị' : `Đến ${money(to)}`;
  return to === null ? `Trên ${money(from)}` : `Trên ${money(from)} đến ${money(to)}`;
};

export default function Workflows() {
  const [items, setItems] = useState([]);
  const [type, setType] = useState('budget_plan');
  const [steps, setSteps] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    api('/admin/workflows').then(setItems).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const current = items.find((i) => i.type === type);
  const hasAmount = type !== 'supplier_evaluation';
  const label = (role) => ROLE_LABEL[role] || current?.roleNames?.[role] || role;
  useEffect(() => {
    setSteps(current?.steps || []);
    setDirty(false);
  }, [current]);

  const change = (next) => {
    setSteps(next);
    setDirty(true);
    setMsg('');
    setError('');
  };

  // Thả vai trò mới hoặc chuyển bước đang kéo vào vị trí index.
  const place = (source, index) => {
    if (!source) return;
    const next = [...steps];
    if (source.role) {
      next.splice(index, 0, newStep(source.role, label(source.role)));
    } else {
      const [moved] = next.splice(source.from, 1);
      next.splice(source.from < index ? index - 1 : index, 0, moved);
    }
    change(next);
  };

  const end = () => { setDrag(null); setOver(null); };

  const dropZone = (index) => (
    <div
      className={`drop ${drag ? 'ready' : ''} ${over === index ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(index); }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => { e.preventDefault(); place(drag, index); end(); }}
    >
      {drag ? 'Thả vào đây' : '↓'}
    </div>
  );

  const start = (source) => (e) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '');
    setDrag(source);
  };
  const update = (i, patch) => change(steps.map((s, n) => (n === i ? { ...s, ...patch } : s)));

  const save = async () => {
    setError('');
    setMsg('');
    try {
      await api(`/admin/workflows/${type}`, { method: 'PUT', body: { steps } });
      setMsg('Đã lưu. Áp dụng cho hồ sơ gửi duyệt từ bây giờ.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const simulated = amount === '' ? null : Number(amount);
  const skipped = (s) => simulated !== null && s.minAmount !== null && !(simulated > s.minAmount);

  return (
    <>
      <div className="page-head">
        <h2>Cấu hình luồng phê duyệt</h2>
        <div className="row">
          <button className="secondary" disabled={!dirty} onClick={() => { setSteps(current.steps); setDirty(false); setError(''); }}>Hoàn tác</button>
          <button disabled={!dirty} onClick={() => void save()}>Lưu luồng</button>
        </div>
      </div>
      <div className="tabs">
        {Object.entries(TYPES).map(([k, v]) => (
          <button key={k} className={k === type ? 'on' : ''} onClick={() => { setType(k); setMsg(''); setError(''); }}>{v}</button>
        ))}
      </div>
      {error && <div className="error">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      <div className="builder">
        <div className="card palette">
          <h3>Vai trò kiểm soát, phê duyệt</h3>
          <p className="muted">Kéo vào luồng, hoặc bấm để thêm vào cuối.</p>
          {current?.roles.map((role) => (
            <button key={role} draggable onDragStart={start({ role })} onDragEnd={end} onClick={() => change([...steps, newStep(role, label(role))])}>
              ⠿ {label(role)}
            </button>
          ))}
          {hasAmount && (
            <>
              <h3>Chạy thử</h3>
              <label>Giá trị hồ sơ (VND)<input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="để trống = xem tất cả" /></label>
              {simulated !== null && <p className="muted">{money(simulated)} VND đi qua {steps.filter((s) => !skipped(s)).length}/{steps.length} bước.</p>}
            </>
          )}
        </div>

        <div className="canvas">
          <div className="node"><Duty kind="L" /> Lập và gửi duyệt</div>
          {steps.map((s, i) => (
            <div key={s.id}>
              {dropZone(i)}
              <div className={`card step ${skipped(s) ? 'skipped' : ''}`} onDragEnd={end}>
                <span className="handle" draggable onDragStart={start({ from: i })} title="Kéo để đổi thứ tự">⠿</span>
                <b>{i + 1}</b>
                <label><span>Tên bước<Req /></span><input required value={s.name} onChange={(e) => update(i, { name: e.target.value })} /></label>
                <label><span>Loại bước<Req /></span>
                  <select required value={s.kind} onChange={(e) => update(i, { kind: e.target.value })}>
                    {['CONTROL', 'APPROVE'].map((k) => <option key={k} value={k}>{DUTY[k][0]} - {DUTY[k][1]}</option>)}
                  </select>
                </label>
                <label><span>Vai trò<Req /></span>
                  <select required value={s.role} onChange={(e) => update(i, { role: e.target.value })}>
                    {current?.roles.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                  </select>
                </label>
                {hasAmount && (
                  <label>Chỉ khi giá trị lớn hơn
                    <input type="number" min={0} value={s.minAmount ?? ''} placeholder="luôn áp dụng" onChange={(e) => update(i, { minAmount: e.target.value === '' ? null : Number(e.target.value) })} />
                  </label>
                )}
                <span className="actions">
                  <button className="outline" disabled={i === 0} onClick={() => place({ from: i }, i - 1)} aria-label="Chuyển lên">↑</button>
                  <button className="outline" disabled={i === steps.length - 1} onClick={() => place({ from: i }, i + 2)} aria-label="Chuyển xuống">↓</button>
                  <button className="danger" onClick={() => change(steps.filter((_, n) => n !== i))} aria-label="Xóa bước">✕</button>
                </span>
              </div>
            </div>
          ))}
          {dropZone(steps.length)}
          <div className="node end">Hoàn tất phê duyệt</div>
          <p className="muted">Luôn áp dụng: người lập không kiểm soát, không phê duyệt; một người không làm hai bước của cùng hồ sơ.</p>

          {hasAmount && (
            <div className="card">
              <h3>Sơ đồ theo số tiền (VND)</h3>
              {ranges(steps).map((r) => (
                <div className="route" key={String(r.from)}>
                  <b>{rangeLabel(r)}</b>
                  <span className="hop"><Duty kind="L" /> Người lập</span>
                  {r.path.map((s) => <span className="hop" key={s.id}>→ <Duty kind={s.kind} /> {label(s.role)}</span>)}
                  {!r.path.some((s) => s.kind === 'APPROVE') && <span className="neg">Thiếu bước Phê duyệt</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
