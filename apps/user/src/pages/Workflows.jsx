import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { groupRoles } from '../about';
import { api, money } from '../api';
import { Icon } from '../icons';
import { DUTY, Duty, ROLE_LABEL } from '../status';
import { Alerts, PageHead, Req } from '../ui';
import FlowCanvas, { FAIL_LABEL, conditionLabel } from './workflow/FlowCanvas';

export const TYPES = {
  budget_plan: 'Phiếu dự toán ngân sách',
  budget_adjustment: 'Điều chỉnh ngân sách',
  supplier: 'Hồ sơ nhà cung cấp',
  supplier_evaluation: 'Đánh giá nhà cung cấp',
  to_trinh: 'Tờ trình',
  hop_dong: 'Hợp đồng',
  phu_luc: 'Phụ lục hợp đồng',
};
const REVIEW_TYPES = ['to_trinh', 'hop_dong', 'phu_luc'];
const BRANCH_AMOUNT = 100000000;

let seq = 0;
const newId = () => `n${Date.now()}-${(seq += 1)}`;
const newStep = (role, label, slaDays) => ({ id: newId(), name: `${label} kiểm soát`, role, kind: 'CONTROL', minAmount: null, slaDays });
const has = (v) => v !== null && v !== undefined;
const conditional = (s) => Boolean(s.onlyNew || s.consultGroup || s.optional);

// Các khoảng số tiền có đường đi khác nhau, tính từ những ngưỡng đang đặt.
function ranges(steps) {
  const marks = [...new Set(steps.flatMap((s) => [s.minAmount, s.maxAmount]).filter(has))].sort((a, b) => a - b);
  return [null, ...marks].map((from, i) => ({
    from,
    to: marks[i] ?? null,
    path: steps.filter((s) => (!has(s.minAmount) || (from !== null && s.minAmount <= from))
      && (!has(s.maxAmount) || (marks[i] !== undefined && s.maxAmount >= marks[i]))),
  }));
}

const rangeLabel = ({ from, to }) => {
  if (from === null) return to === null ? 'Mọi giá trị' : `Đến ${money(to)}`;
  return to === null ? `Trên ${money(from)}` : `Trên ${money(from)} đến ${money(to)}`;
};

const MoneyField = ({ label, value, placeholder, onChange }) => (
  <label>{label}
    <input type="number" min={0} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
  </label>
);

export default function Workflows() {
  const [query] = useSearchParams();
  const [items, setItems] = useState([]);
  const [type, setType] = useState(TYPES[query.get('type')] ? query.get('type') : 'budget_plan');
  const [steps, setSteps] = useState([]);
  const [options, setOptions] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [scope, setScope] = useState(query.get('scope') || 'DEFAULT:');
  const [catalog, setCatalog] = useState({ divisions: [], consultGroups: [] });
  const [simNew, setSimNew] = useState(false);
  const [simGroup, setSimGroup] = useState('');
  const [openId, setOpenId] = useState(null);
  const [sim, setSim] = useState(null);
  const [people, setPeople] = useState(null);
  const [adding, setAdding] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [miniMap, setMiniMap] = useState(false);

  useEffect(() => {
    api('/catalog').then(setCatalog).catch((e) => setError(e.message));
  }, []);

  const load = useCallback(() => {
    api('/admin/workflows').then(setItems).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  // items đổi sau khi lưu hoặc bỏ mẫu riêng: tải lại người phụ trách.
  useEffect(() => {
    let live = true;
    setPeople(null);
    const [kind, value] = [scope.slice(0, scope.indexOf(':')), scope.slice(scope.indexOf(':') + 1)];
    api(`/admin/workflows/${type}/holders?scopeType=${kind}&scopeValue=${encodeURIComponent(value)}`)
      .then((r) => { if (live) setPeople(r); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [type, scope, items]);

  const current = items.find((i) => i.type === type);
  const hasAmount = type !== 'supplier_evaluation';
  const label = (role) => ROLE_LABEL[role] || current?.roleNames?.[role] || role;
  const scoped = !!current?.scoped;
  const [scopeType, scopeValue] = [scope.slice(0, scope.indexOf(':')), scope.slice(scope.indexOf(':') + 1)];
  const template = current?.templates.find((t) => t.scopeType === scopeType && t.scopeValue === scopeValue);
  // Phạm vi chưa có mẫu riêng thì bắt đầu từ mẫu mặc định.
  const saved = template?.steps || current?.steps;
  const isNew = scopeType !== 'DEFAULT' && !template;
  const slaDefault = current?.defaultSlaDays;
  const savedOptions = template?.options || current?.options || null;
  useEffect(() => {
    setSteps((saved || []).map((s) => ({ ...s, slaDays: s.slaDays || slaDefault })));
    setOptions(savedOptions);
    setDirty(false);
    setSim(null);
  }, [saved, savedOptions, scope, slaDefault]);
  const isPlan = type === 'budget_plan' && !!options;
  const isReview = REVIEW_TYPES.includes(type);
  const reviewOptions = isReview && !!options;
  // Điều kiện theo dòng ngân sách chỉ có ở hồ sơ ngân sách.
  const budgetScoped = scoped && !isReview;
  // Loại có cả Trả lại và Từ chối thì chọn được theo từng bước.
  const canChooseFail = type === 'budget_plan' || isReview;
  const systemApproval = (isPlan || reviewOptions) && options.approval === 'SYSTEM';
  const needsApprove = !(type === 'budget_plan' || isReview) || systemApproval;
  const roleName = (list, code) => ROLE_LABEL[code] || list?.find((r) => r.code === code)?.name || code;

  const touched = () => { setDirty(true); setMsg(''); setError(''); };
  const setOption = (patch) => { setOptions((o) => ({ ...o, ...patch })); touched(); };
  const change = (next) => { setSteps(next); touched(); };
  const pick = (next) => { setOpenId(null); setMsg(''); setError(''); next(); };

  const groups = [...new Set(catalog.divisions.map((d) => d.groupName).filter(Boolean))];
  const own = (kind, value) => (current?.templates.some((t) => t.scopeType === kind && t.scopeValue === value) ? ' (có mẫu riêng)' : '');

  const add = (role, index = steps.length) => {
    const step = newStep(role, label(role), slaDefault);
    const next = [...steps];
    next.splice(index, 0, step);
    setOpenId(step.id);
    setAdding(false);
    change(next);
  };

  // Thả vai trò mới hoặc chuyển bước đang kéo vào vị trí index.
  const place = (source, index) => {
    if (!source) return;
    if (source.role) {
      add(source.role, index);
      return;
    }
    const next = [...steps];
    const [moved] = next.splice(source.from, 1);
    next.splice(source.from < index ? index - 1 : index, 0, moved);
    change(next);
  };

  const end = () => { setDrag(null); setOver(null); };
  const startDrag = (source) => (e) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '');
    setDrag(source);
  };
  const update = (i, patch) => change(steps.map((s, n) => (n === i ? { ...s, ...patch } : s)));

  // Tách bước đang chọn thành hai nhánh "trên ngưỡng" và "từ ngưỡng trở xuống".
  const branch = () => {
    const i = steps.findIndex((s) => s.id === openId);
    const s = steps[i];
    if (!s) { setError('Chọn một bước trên sơ đồ trước khi thêm điều kiện rẽ nhánh.'); return; }
    if (conditionLabel(s)) { setError('Bước này đã có điều kiện, hãy chọn bước khác.'); return; }
    const other = { ...s, id: newId(), name: `${s.name} (nhánh No)`, maxAmount: BRANCH_AMOUNT, userId: null };
    change([...steps.slice(0, i), { ...s, minAmount: BRANCH_AMOUNT }, other, ...steps.slice(i + 1)]);
  };

  // Đổi ngưỡng của một nhánh thì nhánh kia đổi theo để hai nhánh luôn bù nhau.
  const setAmountLimit = (i, key, value) => {
    const s = steps[i];
    const j = key === 'minAmount' ? i + 1 : i - 1;
    const peerKey = key === 'minAmount' ? 'maxAmount' : 'minAmount';
    const paired = has(s[key]) && value !== null && steps[j]?.[peerKey] === s[key];
    change(steps.map((x, n) => {
      if (n === i) return { ...x, [key]: value };
      if (paired && n === j) return { ...x, [peerKey]: value };
      return x;
    }));
  };

  const save = async () => {
    setError('');
    setMsg('');
    try {
      await api(`/admin/workflows/${type}`, { method: 'PUT', body: { scopeType, scopeValue, steps, ...(isPlan || reviewOptions ? { options } : {}) } });
      setMsg('Đã lưu. Áp dụng cho hồ sơ gửi duyệt từ bây giờ.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const removeTemplate = async () => {
    if (!window.confirm('Bỏ mẫu riêng của phạm vi này?')) return;
    setError('');
    setMsg('');
    try {
      await api(`/admin/workflows/${type}?scopeType=${scopeType}&scopeValue=${encodeURIComponent(scopeValue)}`, { method: 'DELETE' });
      setMsg('Đã bỏ mẫu riêng.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  // Chạy thử: để trống số tiền thì chỉ xét điều kiện NEW và nhóm chuyên môn.
  const skipped = (s) => sim !== null && ((sim.amount !== null && has(s.minAmount) && !(sim.amount > s.minAmount))
    || (sim.amount !== null && has(s.maxAmount) && sim.amount > s.maxAmount)
    || (s.onlyNew && !sim.hasNew) || (s.consultGroup && s.consultGroup !== sim.group));
  const runSim = () => setSim({ amount: amount === '' ? null : Number(amount), hasNew: simNew, group: simGroup });

  const undo = () => {
    setSteps(saved.map((x) => ({ ...x, slaDays: x.slaDays || slaDefault })));
    setOptions(savedOptions);
    setDirty(false);
    setError('');
  };
  const roleGroups = groupRoles((current?.roles || []).map((code) => ({ code })));

  const personName = (s) => people?.members?.[s.role]?.find((m) => m.id === s.userId)?.name;
  const unique = (rows) => [...new Set((rows || []).flatMap((r) => r.names))].sort();
  const shortList = (names) => (names.length > 3 ? [...names.slice(0, 2), `+${names.length - 2} người`] : names);

  const stepNode = (s, i) => {
    const rows = people?.holders[s.role];
    const name = s.userId ? personName(s) : null;
    const mine = rows && s.userId ? rows.map((r) => ({ ...r, names: r.names.includes(name) ? [name] : [] })) : rows;
    const vacant = (mine || []).filter((r) => !r.names.length).map((r) => r.division).filter(Boolean);
    const empty = mine && !unique(mine).length;
    let warn = null;
    if (empty) warn = s.optional ? 'Chưa có ai, bước sẽ bỏ qua' : 'Chưa có người phụ trách';
    else if (vacant.length) warn = `Thiếu người: ${vacant.slice(0, 3).join(', ')}${vacant.length > 3 ? '...' : ''}`;
    return {
      title: s.name || 'Chưa đặt tên',
      people: shortList(unique(mine)),
      warn,
      note: `${label(s.role)} · ${s.slaDays ?? '-'} ngày${s.optional ? ' · bỏ qua nếu không có người' : ''}`,
      fails: canChooseFail ? FAIL_LABEL[s.onFail || 'BOTH'] : ['Từ chối'],
      dimmed: skipped(s),
      drag: { draggable: true, onDragStart: startDrag({ from: i }), onDragEnd: end },
    };
  };

  const plus = (index) => (
    <button
      type="button"
      className={`fc-plus ${drag ? 'ready' : ''} ${over === index ? 'over' : ''}`}
      aria-label="Thêm bước vào đây"
      title="Thêm bước vào đây"
      onClick={() => { const role = current?.roles[0]; if (role) add(role, index); }}
      onDragOver={(e) => { e.preventDefault(); setOver(index); }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => { e.preventDefault(); place(drag, index); end(); }}
    >
      <Icon name="plus" size={14} />
    </button>
  );

  const creators = isPlan && people?.creators
    ? unique(options.creatorRole ? people.creators[options.creatorRole] : Object.values(people.creators).flat())
    : [];
  const startNode = isPlan
    ? {
      title: options.prepareName || 'Lập và gửi duyệt',
      people: shortList(creators),
      note: options.creatorRole ? roleName(current.creatorRoles, options.creatorRole) : 'Mọi vai trò được lập phiếu',
    }
    : { title: isReview ? 'Gửi hồ sơ và rà soát' : 'Lập và gửi duyệt' };

  let endNode = { title: 'Hoàn tất phê duyệt' };
  if (isPlan) {
    endNode = {
      title: options.approveName || (systemApproval ? 'Áp dụng chính thức' : 'Đính bản ký và áp dụng'),
      note: systemApproval ? 'Mọi vai trò được áp dụng ngân sách' : options.confirmRole ? roleName(current.confirmRoles, options.confirmRole) : 'FAD ngân sách',
    };
  } else if (reviewOptions) {
    endNode = {
      title: systemApproval ? 'Phê duyệt trên hệ thống' : 'Đính bản ký, FAD xác nhận',
      note: systemApproval ? 'Hồ sơ được duyệt sau bước cuối' : 'Ký ngoài hệ thống',
    };
  }

  const index = steps.findIndex((s) => s.id === openId);
  const step = steps[index];

  const stepForm = (s, i) => (
    <>
      <div className="preview-head">
        <h3>{`Bước ${i + 1}: ${s.name || 'Chưa đặt tên'}`}</h3>
        <span className="row-actions">
          <button type="button" className="outline" disabled={i === 0} data-why="Bước đã ở đầu danh sách." onClick={() => place({ from: i }, i - 1)}>Chuyển trước</button>
          <button type="button" className="outline" disabled={i === steps.length - 1} data-why="Bước đã ở cuối danh sách." onClick={() => place({ from: i }, i + 2)}>Chuyển sau</button>
          <button type="button" className="danger" onClick={() => { setOpenId(null); change(steps.filter((_, n) => n !== i)); }}>Xóa bước</button>
        </span>
      </div>
      <div className="form-grid">
        <label><span>Tên bước<Req /></span><input required value={s.name} onChange={(e) => update(i, { name: e.target.value })} /></label>
        <label><span>Loại bước<Req /></span>
          <select required value={s.kind} onChange={(e) => update(i, { kind: e.target.value })}>
            {['CONTROL', 'APPROVE'].map((k) => <option key={k} value={k}>{DUTY[k][0]} - {DUTY[k][1]}</option>)}
          </select>
        </label>
        <label><span>Vai trò<Req /></span>
          <select required value={s.role} onChange={(e) => update(i, { role: e.target.value, userId: null })}>
            {current?.roles.map((r) => <option key={r} value={r}>{label(r)}</option>)}
          </select>
        </label>
        {scoped && (
          <label>Người duyệt
            <select value={s.userId || ''} onChange={(e) => update(i, { userId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Bất kỳ ai giữ vai trò</option>
              {(people?.members?.[s.role] || []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              {s.userId && people && !personName(s) && <option value={s.userId}>Người không còn giữ vai trò</option>}
            </select>
          </label>
        )}
        <label><span>Thời hạn (ngày làm việc)<Req /></span>
          <input required type="number" min={1} max={60} value={s.slaDays ?? ''} onChange={(e) => update(i, { slaDays: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </label>
        <label>Khi không đồng ý
          {canChooseFail ? (
            <select value={s.onFail || 'BOTH'} onChange={(e) => update(i, { onFail: e.target.value })}>
              <option value="BOTH">Trả lại hoặc Từ chối</option>
              <option value="RETURN">Chỉ Trả lại</option>
              <option value="REJECT">Chỉ Từ chối</option>
            </select>
          ) : <select disabled value="REJECT"><option value="REJECT">Từ chối, kết thúc hồ sơ</option></select>}
        </label>
        {hasAmount && (
          <>
            <MoneyField label="Chỉ khi giá trị lớn hơn" value={s.minAmount} placeholder="luôn áp dụng" onChange={(v) => setAmountLimit(i, 'minAmount', v)} />
            <MoneyField label="Chỉ khi giá trị từ mức này trở xuống" value={s.maxAmount} placeholder="không giới hạn" onChange={(v) => setAmountLimit(i, 'maxAmount', v)} />
          </>
        )}
        {budgetScoped && (
          <>
            <label>Chỉ khi có dòng NEW
              <select value={s.onlyNew ? '1' : ''} onChange={(e) => update(i, { onlyNew: !!e.target.value })}>
                <option value="">Không xét</option>
                <option value="1">Đúng</option>
              </select>
            </label>
            <label>Thẩm định nhóm
              <select value={s.consultGroup || ''} onChange={(e) => update(i, { consultGroup: e.target.value || null })}>
                <option value="">Không xét</option>
                {catalog.consultGroups.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
              </select>
            </label>
          </>
        )}
        {scoped && (
          <label>Phòng không có người giữ vai trò
            <select value={s.optional ? '1' : ''} onChange={(e) => update(i, { optional: !!e.target.value })}>
              <option value="">Chặn gửi duyệt</option>
              <option value="1">Bỏ qua bước</option>
            </select>
          </label>
        )}
      </div>
    </>
  );

  const approvalSelect = () => (
    <label>Cách phê duyệt
      <select value={options.approval} onChange={(e) => setOption({ approval: e.target.value })}>
        <option value="SIGNED">Đính kèm bản ký</option>
        <option value="SYSTEM">Duyệt trên hệ thống</option>
      </select>
    </label>
  );

  let inspector = <p className="muted">Bấm vào một node để cấu hình. Kéo node vào dấu + để đổi thứ tự.</p>;
  if (step) inspector = stepForm(step, index);
  else if (openId === 'prepare' && isPlan) {
    inspector = (
      <>
        <h3>Bước lập</h3>
        <div className="form-grid">
          <label>Tên bước<input maxLength={100} value={options.prepareName} placeholder="Lập và gửi duyệt" onChange={(e) => setOption({ prepareName: e.target.value })} /></label>
          <label>Vai trò được gửi duyệt
            <select value={options.creatorRole || ''} onChange={(e) => setOption({ creatorRole: e.target.value || null })}>
              <option value="">Mọi vai trò được lập phiếu</option>
              {current.creatorRoles.map((r) => <option key={r.code} value={r.code}>{roleName(current.creatorRoles, r.code)}</option>)}
            </select>
          </label>
        </div>
      </>
    );
  } else if (openId === 'approve' && (isPlan || reviewOptions)) {
    inspector = (
      <>
        <h3>Bước cuối</h3>
        <div className="form-grid">
          {isPlan && <label>Tên bước<input maxLength={100} value={options.approveName} placeholder="Đính bản ký, phê duyệt và áp dụng" onChange={(e) => setOption({ approveName: e.target.value })} /></label>}
          {approvalSelect()}
          {isPlan && !systemApproval && (
            <label>Vai trò đính kèm bản ký
              <select value={options.confirmRole || ''} onChange={(e) => setOption({ confirmRole: e.target.value || null })}>
                <option value="">Mọi vai trò FAD ngân sách</option>
                {current.confirmRoles.map((r) => <option key={r.code} value={r.code}>{roleName(current.confirmRoles, r.code)}</option>)}
              </select>
            </label>
          )}
        </div>
      </>
    );
  }

  const canvas = (extra) => (
    <FlowCanvas steps={steps} start={startNode} end={endNode} selected={openId} onSelect={setOpenId} nodeOf={stepNode} {...extra} />
  );

  return (
    <>
      <PageHead title="Cấu hình luồng phê duyệt">
        {(dirty || isNew) && <span className="badge PENDING">Chưa lưu</span>}
        {template && <button type="button" className="danger" onClick={() => void removeTemplate()}>Bỏ mẫu riêng</button>}
        <button type="button" className="outline" disabled={!dirty} data-why="Chưa có thay đổi để hoàn tác." onClick={undo}>Hoàn tác</button>
        <button type="button" disabled={!dirty && !isNew} data-why="Chưa có thay đổi để lưu." onClick={() => void save()}><Icon name="check" size={16} /> Lưu luồng</button>
      </PageHead>
      <div className="tabs">
        {Object.entries(TYPES).map(([k, v]) => (
          <button type="button" key={k} className={k === type ? 'on' : ''} onClick={() => pick(() => { setType(k); setScope('DEFAULT:'); })}>{v}</button>
        ))}
      </div>
      <Alerts error={error} msg={msg} />
      {reviewOptions && !systemApproval && (
        <div className="alert warn">Đang phê duyệt bằng bản ký, các bước trên sơ đồ chưa áp dụng. Muốn dùng, bấm node cuối và chọn Duyệt trên hệ thống.</div>
      )}
      {scoped && (
        <div className="card">
          <div className="row">
            <label>Phạm vi áp dụng
              <select value={scope} onChange={(e) => pick(() => setScope(e.target.value))}>
                <option value="DEFAULT:">Mặc định toàn công ty</option>
                <optgroup label="Khối">
                  {groups.map((g) => <option key={g} value={`GROUP:${g}`}>{g}{own('GROUP', g)}</option>)}
                </optgroup>
                <optgroup label="Phòng ban">
                  {catalog.divisions.map((d) => <option key={d.code} value={`DIVISION:${d.code}`}>{d.code} - {d.name}{own('DIVISION', d.code)}</option>)}
                </optgroup>
              </select>
            </label>
          </div>
          <span className="muted">
            Hồ sơ dùng mẫu của Phòng ban, không có thì của Khối, rồi đến mặc định.
            {isNew && ' Phạm vi này chưa có mẫu riêng; bấm Lưu luồng để tạo.'}
          </span>
        </div>
      )}

      <div className="card fc-card">
        <div className="fc-toolbar">
          <button type="button" className={openId ? 'outline' : ''} onClick={() => { setOpenId(null); setAdding(false); }}>Chọn</button>
          <button type="button" className="outline" aria-expanded={adding} onClick={() => setAdding(!adding)}><Icon name="plus" size={16} />Thêm bước</button>
          {hasAmount && <button type="button" className="outline" onClick={branch}><Icon name="flow" size={16} />Thêm điều kiện rẽ nhánh</button>}
          <span className="fc-space" />
          <button type="button" className="outline" aria-pressed={miniMap} onClick={() => setMiniMap(!miniMap)}>Bản đồ nhỏ</button>
          <button type="button" className="outline icon" aria-label="Thu nhỏ" title="Thu nhỏ" disabled={zoom <= 0.5} data-why="Đã thu nhỏ tối đa." onClick={() => setZoom(zoom - 0.1)}>-</button>
          <button type="button" className="outline" title="Về 100%" onClick={() => setZoom(1)}>{`${Math.round(zoom * 100)}%`}</button>
          <button type="button" className="outline icon" aria-label="Phóng to" title="Phóng to" disabled={zoom >= 1.45} data-why="Đã phóng to tối đa." onClick={() => setZoom(zoom + 0.1)}>+</button>
        </div>
        {adding && (
          <div className="palette">
            {roleGroups.map(([name, list]) => (
              <div key={name}>
                <h4>{name}</h4>
                {list.map(({ code }) => (
                  <button type="button" key={code} draggable onDragStart={startDrag({ role: code })} onDragEnd={end} onClick={() => add(code)}>
                    + {label(code)}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="fc-view">
          <div className="fc-zoom" style={{ zoom }}>{canvas({ plus })}</div>
        </div>
        {miniMap && <div className="fc-mini" aria-hidden="true" inert=""><div>{canvas({ plus: () => null })}</div></div>}
        <small className="muted">Luôn áp dụng: người lập không kiểm soát, không phê duyệt; một người không làm hai bước của cùng hồ sơ.</small>
      </div>

      <div className="card">{inspector}</div>

      {hasAmount && (
        <div className="card">
          <h3>Chạy thử và sơ đồ theo số tiền (VND)</h3>
          <div className="row">
            <label>Giá trị hồ sơ (VND)<input type="number" min={0} value={amount} onChange={(e) => { setAmount(e.target.value); setSim(null); }} placeholder="để trống = không xét số tiền" /></label>
            {budgetScoped && (
              <>
                <label>Hồ sơ có dòng NEW
                  <select value={simNew ? '1' : ''} onChange={(e) => { setSimNew(!!e.target.value); setSim(null); }}>
                    <option value="">Không</option>
                    <option value="1">Có</option>
                  </select>
                </label>
                <label>Nhóm chuyên môn trong hồ sơ
                  <select value={simGroup} onChange={(e) => { setSimGroup(e.target.value); setSim(null); }}>
                    <option value="">Không có</option>
                    {catalog.consultGroups.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
                  </select>
                </label>
              </>
            )}
            <button type="button" className="outline" onClick={runSim}>Chạy thử luồng phê duyệt</button>
            {sim && <span className="muted" role="status">{`Đi qua ${steps.filter((x) => !skipped(x)).length}/${steps.length} bước.`}</span>}
          </div>
          {ranges(steps).map((r) => (
            <div className="route" key={String(r.from)}>
              <b>{rangeLabel(r)}</b>
              <span className="hop"><Duty kind="L" /> Người lập</span>
              {r.path.map((s) => <span className="hop" key={s.id}>→ <Duty kind={s.kind} /> {label(s.role)}{conditional(s) ? ' (có điều kiện)' : ''}</span>)}
              {needsApprove && !r.path.some((s) => s.kind === 'APPROVE' && !conditional(s)) && <span className="neg">Thiếu bước Phê duyệt</span>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
