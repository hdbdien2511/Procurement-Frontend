import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { flowRoles, groupRoles } from '../about';
import { api, money } from '../api';
import { Icon } from '../icons';
import { notify } from '../notify';
import { DUTY, Duty, ROLE_LABEL } from '../status';
import { Alerts, PageHead, Req } from '../ui';
import { ask } from '../dialog';
import FlowClone from './FlowClone';
import ReleaseMail from './ReleaseMail';

export const TYPES = {
  budget_plan: 'Phiếu dự toán ngân sách',
  budget_adjustment: 'Điều chỉnh ngân sách',
  supplier: 'Hồ sơ nhà cung cấp',
  supplier_evaluation: 'Đánh giá nhà cung cấp',
  supplier_list: 'Danh sách nhà cung cấp năm',
  to_trinh: 'Tờ trình',
  hop_dong: 'Hợp đồng',
  phu_luc: 'Phụ lục hợp đồng',
};
const REVIEW_TYPES = ['to_trinh', 'hop_dong', 'phu_luc'];

let seq = 0;
const newStep = (role, label, slaDays) => ({ id: `n${Date.now()}-${(seq += 1)}`, name: `${label} kiểm soát`, role, kind: 'CONTROL', minAmount: null, slaDays });

const conditional = (s) => s.onlyNew || s.consultGroup || s.optional;

const DEADLINE_LABELS = [['departmentSubmit', 'Phòng ban nộp'], ['fadReview', 'FAD rà soát'], ['groupApproval', 'Khối phê duyệt'], ['seniorApproval', 'Cấp cao phê duyệt']];

const has = (v) => v !== null && v !== undefined;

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

// Chữ cái đầu của tên gọi, dùng thay ảnh đại diện.
const initial = (name) => name.replace(/\(.*?\)/g, '').trim().split(/\s+/).pop().charAt(0).toUpperCase();
const MAX_GROUPS = 3;

// Gộp các Phòng có cùng người phụ trách vào một dòng để danh sách ngắn. Nhóm chưa có người đứng đầu.
function Holders({ rows, optional, empty, all }) {
  if (!rows) return null;
  const bySet = new Map();
  for (const r of rows) {
    const key = r.names.join(', ');
    bySet.set(key, { names: r.names, divisions: [...(bySet.get(key)?.divisions || []), r.division].filter(Boolean) });
  }
  if (!rows.length) return <p className="tl-people muted">Không có Phòng ban nào đang dùng luồng này.</p>;
  const groups = [...bySet].sort(([a], [b]) => (a ? 1 : 0) - (b ? 1 : 0));
  const shown = all ? groups : groups.slice(0, MAX_GROUPS);
  return (
    <>
      {shown.map(([key, { names, divisions }]) => (
        <p className={`tl-people ${key ? '' : 'tl-warn'}`} key={key}>
          {key ? (
            <>
              <span className="tl-avatars" aria-hidden="true">{names.slice(0, 3).map((n) => <i key={n}>{initial(n)}</i>)}</span>
              <b>{key}</b>
            </>
          ) : (
            <>
              <Icon name="alert" size={16} />
              <b>{empty || (optional ? 'Chưa có ai, bước sẽ bỏ qua' : 'Chưa có ai, hồ sơ sẽ bị chặn gửi duyệt')}</b>
            </>
          )}
          {divisions.length > 0 && <small>{divisions.join(', ')}</small>}
        </p>
      ))}
      {shown.length < groups.length && <p className="tl-people muted">{`Còn ${groups.length - shown.length} nhóm Phòng ban, bấm Sửa để xem.`}</p>}
    </>
  );
}

// Một mốc trên trục thời gian: chấm tròn, thẻ, rồi vùng thả ngay dưới.
const Stop = ({ mark, tone = '', after, children }) => (
  <div className={`tl-item ${tone}`}>
    <span className="tl-dot">{mark}</span>
    <div className="tl-main">
      {children}
      {after}
    </div>
  </div>
);

// Bước đầu và cuối của phiếu dự toán: luôn nằm ở hai đầu, ADMIN sửa được tên, vai trò và cách phê duyệt.
const EndStep = ({ title, role, open, onToggle, onRemove, note, people, children }) => (
  <div className={`card step ${open ? 'open' : ''}`}>
    <div className="step-head">
      <div className="step-title">
        <b>{title}</b>
        <span className="tl-role">{role}</span>
        {people}
        {note && <small className="muted">{note}</small>}
      </div>
      <span className="actions">
        <button type="button" className="outline" aria-expanded={open} onClick={onToggle}>{open ? 'Thu gọn' : 'Sửa'}</button>
        {onRemove && <button type="button" className="outline icon" onClick={onRemove} aria-label="Xóa bước" title="Xóa bước"><Icon name="close" size={16} /></button>}
      </span>
    </div>
    {open && <div className="step-body form-grid">{children}</div>}
  </div>
);

// Gộp người phụ trách của nhiều vai trò theo từng Phòng ban.
function unionByDivision(byRole) {
  const map = new Map();
  for (const rows of Object.values(byRole)) {
    for (const { division, names } of rows) map.set(division, new Set([...(map.get(division) || []), ...names]));
  }
  return [...map].map(([division, names]) => ({ division, names: [...names].sort() }));
}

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
  // Người nhận thư phát hành và mẫu mặc định.
  const [release, setRelease] = useState(null);
  useEffect(() => {
    if (type === 'budget_plan') api('/budget-cycles/release-preview').then(setRelease).catch((e) => setError(e.message));
  }, [type]);
  const [cloning, setCloning] = useState(false);
  const closeClone = useCallback(() => setCloning(false), []);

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
  const hasAmount = !['supplier_evaluation', 'supplier_list'].includes(type);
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
  const budgetScoped = scoped && !isReview && type !== 'supplier_list';
  // Cấp duyệt ký ngoài hệ thống: chỉ ngân sách và hồ sơ rà soát.
  const canExternal = type === 'budget_plan' || isReview;
  // Loại có cả Trả lại và Từ chối thì chọn được theo từng bước.
  const canChooseFail = type === 'budget_plan' || isReview;
  const lacksApprove = (role) => !!current?.approvers && !current.approvers.includes(role);
  const nobody = (role) => people?.members?.[role]?.length === 0;
  const roleName = (list, code) => ROLE_LABEL[code] || list?.find((r) => r.code === code)?.name || code;
  const setOption = (patch) => {
    setOptions((o) => ({ ...o, ...patch }));
    setDirty(true);
    setMsg('');
    setError('');
  };

  const groups = [...new Set(catalog.divisions.map((d) => d.groupName).filter(Boolean))];
  const ownMark = (type_, value) => (current?.templates.some((t) => t.scopeType === type_ && t.scopeValue === value) ? ' (có mẫu riêng)' : '');

  // Bước rà soát chạy trước và song song nên luôn đứng đầu.
  const change = (next) => {
    const ordered = [...next.filter((s) => s.part), ...next.filter((s) => !s.part)];
    // Đổi thứ tự hay xóa bước thì bỏ nơi trả về không còn đứng trước.
    setSteps(ordered.map((s, i) => (!s.returnTo || s.returnTo === 'CREATOR' || ordered.slice(0, i).some((x) => x.id === s.returnTo)
      ? s : { ...s, returnTo: undefined })));
    setDirty(true);
    setMsg('');
    setError('');
  };

  // Vai trò rà soát thì thêm thành bước rà soát, nếu phần đó chưa có bước.
  const partOf = (role) => ['LEGAL', 'FINANCE'].find((p) => current?.reviewers?.[p].includes(role) && !steps.some((s) => s.part === p));
  const partName = (p) => (p === 'LEGAL' ? 'Rà soát Pháp chế' : 'Rà soát Tài chính');
  const partStep = (part) => ({ part, kind: 'CONTROL', minAmount: null, maxAmount: undefined, externalRole: undefined, optional: undefined, onFail: undefined });

  const add = (role, index = steps.length) => {
    const part = isReview ? partOf(role) : undefined;
    const step = { ...newStep(role, label(role), slaDefault), ...(part ? { ...partStep(part), name: partName(part) } : {}) };
    const next = [...steps];
    next.splice(index, 0, step);
    setOpenId(step.id);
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

  const dropZone = (index) => (
    <div
      className={`drop ${drag ? 'ready' : ''} ${over === index ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(index); }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => { e.preventDefault(); place(drag, index); end(); }}
    >
      {drag ? 'Thả vào đây' : ''}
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
    const grant = [...new Set(steps.flatMap((s) => [s.role, s.externalRole]).filter((r) => r && lacksApprove(r)))].map(label).join(', ');
    if (grant && !await ask(`Vai trò ${grant} chưa có quyền duyệt loại hồ sơ này. Lưu luồng sẽ cấp quyền cho vai trò đó. Tiếp tục?`)) {
      notify('Chưa lưu luồng vì bạn không đồng ý cấp quyền.');
      return;
    }
    try {
      await api(`/admin/workflows/${type}`, { method: 'PUT', body: { scopeType, scopeValue, steps, ...(isPlan || reviewOptions ? { options } : {}) } });
      setMsg('Đã lưu. Áp dụng cho hồ sơ gửi duyệt từ bây giờ.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const removeTemplate = async () => {
    if (!await ask('Bỏ mẫu riêng của phạm vi này?')) return;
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
  const skipped = (s) => sim !== null && ((sim.amount !== null && s.minAmount !== null && !(sim.amount > s.minAmount))
    || (sim.amount !== null && has(s.maxAmount) && sim.amount > s.maxAmount)
    || (s.onlyNew && !sim.hasNew) || (s.consultGroup && s.consultGroup !== sim.group));
  const runSim = () => setSim({ amount: amount === '' ? null : Number(amount), hasNew: simNew, group: simGroup });
  const conditionText = (s) => [
    s.onlyNew && 'khi có NEW',
    s.consultGroup && `khi có mã nhóm ${s.consultGroup}`,
    s.optional && 'bỏ qua nếu không có người',
  ].filter(Boolean).join(', ');

  const undo = () => {
    setSteps(saved.map((x) => ({ ...x, slaDays: x.slaDays || slaDefault })));
    setOptions(savedOptions);
    setDirty(false);
    setError('');
  };
  const choices = flowRoles(type, current?.roles || [], steps.flatMap((s) => [s.role, s.externalRole]));
  const roleGroups = groupRoles(choices.map((code) => ({ code })));

  const parallel = steps.filter((s) => s.part).length;
  // Các bước đứng trước của phiếu dự toán. Gỡ hay thêm lại được theo từng phạm vi.
  const HEAD_STEPS = [
    { off: 'draftOff', clear: { draftRole: null, draftName: '', draftUserId: null }, name: 'FAD tổng hợp' },
    { off: 'publishOff', clear: { publishRole: null, publishName: '', publishUserId: null }, name: 'FAD phê duyệt và phát hành' },
    { off: 'notifyOff', clear: {}, name: 'Thư phát hành' },
    { off: 'prepareOff', clear: { creatorRole: null, prepareName: '', prepareUserId: null }, name: 'GĐNV/TPNV rà soát và nộp' },
  ];
  const shown = (off) => isPlan && !options[off];
  const offset = HEAD_STEPS.filter((h) => shown(h.off)).length;
  const headMark = (off) => HEAD_STEPS.filter((h) => shown(h.off)).findIndex((h) => h.off === off) + 1;
  const removeHead = (off) => { setOpenId(null); setOption({ [off]: true, ...HEAD_STEPS.find((h) => h.off === off).clear }); };
  const stepNo = (s, i) => (s.part ? 1 : parallel ? i - parallel + 2 : i + 1 + offset);
  // Ô chọn người cho bước ngoài các bước duyệt; bỏ trống là mọi người đủ quyền.
  const peopleFor = (key, role) => (role ? people?.members?.[role] : people?.actors?.[key]) || [];
  const chosenName = (key) => people?.actors?.[key]?.find((m) => m.id === options?.[key])?.name;
  const personPick = (key, role) => (
    <label>Người thực hiện
      <select value={options[key] || ''} onChange={(e) => setOption({ [key]: e.target.value ? Number(e.target.value) : null })}>
        <option value="">Mọi người đủ quyền</option>
        {peopleFor(key, role).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        {options[key] && people && !peopleFor(key, role).some((m) => m.id === options[key]) && <option value={options[key]}>Người không còn giữ vai trò</option>}
      </select>
    </label>
  );
  const pickedRows = (key) => [{ division: null, names: chosenName(key) ? [chosenName(key)] : [] }];
  const cycleStep = (id, nameKey, roleKey, fallbackName) => shown(`${id}Off`) && (
    <Stop mark={headMark(`${id}Off`)}>
      <EndStep
        onRemove={() => removeHead(`${id}Off`)}
        title={options[nameKey] || fallbackName}
        role={options[roleKey] ? roleName(current.cycleRoles, options[roleKey]) : 'Mọi vai trò quản lý kỳ ngân sách'}
        open={openId === id}
        onToggle={() => setOpenId(openId === id ? null : id)}
        note={id === 'publish' ? 'Người duyệt phải khác người trình. Làm ở màn Kỳ ngân sách.' : 'Tạo bản nháp và trình phát hành ở màn Kỳ ngân sách.'}
        people={people?.cycleHolders && (
          <Holders empty="Chưa có ai" rows={options[`${id}UserId`] ? pickedRows(`${id}UserId`) : [{ division: null, names: options[roleKey] ? people.cycleHolders[options[roleKey]] || [] : [...new Set(Object.values(people.cycleHolders).flat())].sort() }]} />
        )}
      >
        <label>Tên bước<input maxLength={100} value={options[nameKey] || ''} placeholder={fallbackName} onChange={(e) => setOption({ [nameKey]: e.target.value })} /></label>
        <label>Vai trò thực hiện
          <select value={options[roleKey] || ''} onChange={(e) => setOption({ [roleKey]: e.target.value || null, [`${id}UserId`]: null })}>
            <option value="">Mọi vai trò quản lý kỳ ngân sách</option>
            {(current.cycleRoles || []).map((r) => <option key={r.code} value={r.code}>{roleName(current.cycleRoles, r.code)}</option>)}
          </select>
        </label>
        {personPick(`${id}UserId`, options[roleKey])}
      </EndStep>
    </Stop>
  );
  // Các bước cấp toàn công ty sau khi Khối duyệt: chỉ chọn người, ở mẫu mặc định.
  const COMPANY_STEPS = [['FAD lập gói trình', 'packageUserId'], ['CEO duyệt', 'ceoUserId'], ['HĐQT duyệt', 'boardUserId'], ['ĐHĐCĐ duyệt', 'agmUserId']];
  const personName = (s) => people?.members?.[s.role]?.find((m) => m.id === s.userId)?.name;
  // Bước chỉ định người: người đó duyệt mọi Phòng ban, chỉ cảnh báo khi họ không còn giữ vai trò.
  const holderRows = (s) => {
    // Rà soát không xét Phòng ban: hiện người được chỉ định, hoặc cả nhóm.
    if (s.part) {
      const members = people?.members?.[s.role];
      return members && [{ division: null, names: s.userId ? [personName(s)].filter(Boolean) : members.map((m) => m.name) }];
    }
    const rows = people?.holders[s.role];
    if (!rows || !s.userId) return rows;
    const name = personName(s);
    return rows.map((r) => ({ ...r, names: name ? [name] : [] }));
  };

  const selfOk = (s) => s.allowSelf ?? (type === 'budget_plan' && s.role === 'BUDGET_OWNER' && s.kind === 'CONTROL');

  // Cảnh báo, không chặn lưu: ADMIN quyết, nhưng cần biết hậu quả.
  const warnings = () => {
    const list = [];
    if (isPlan && options.publishOff) list.push('Đã gỡ bước phê duyệt phát hành: một người phát hành được ngay, không có người thứ hai kiểm.');
    if (isPlan && options.notifyOff) list.push('Đã gỡ bước thư phát hành: Phòng ban không nhận thư và tệp tổng hợp. Thông báo chung trên hệ thống vẫn hiện.');
    if (isPlan && options.prepareOff) list.push('Đã gỡ bước Phòng ban nộp: phiếu vẫn cần người gửi duyệt, ai có quyền lập đều gửi được.');
    if (isPlan && options.publishUserId && options.publishUserId === options.draftUserId) {
      list.push('Người tổng hợp và người phê duyệt phát hành là một: người trình không tự duyệt được nên sẽ không phát hành được.');
    }
    if (isPlan && options.prepareUserId && scopeType !== 'DIVISION') {
      list.push('Bước Phòng ban nộp đang chỉ định một người cho nhiều Phòng ban: chỉ người đó gửi duyệt được. Muốn mỗi Phòng ban một người thì tạo mẫu riêng cho từng Phòng ban.');
    }
    const flowSteps = steps.filter((s) => !s.part);
    const always = (s) => s.kind === 'APPROVE' && !conditional(s) && s.minAmount === null && !has(s.maxAmount);
    if (!isReview && steps.length && !flowSteps.some(always)) {
      list.push('Không có bước Phê duyệt nào luôn áp dụng: có hồ sơ chỉ qua bước Kiểm soát, hoặc không gửi duyệt được vì không còn bước nào.');
    }
    flowSteps.forEach((s, n) => {
      if (s.userId && !s.allowRepeat && flowSteps.slice(0, n).some((x) => x.userId === s.userId)) {
        list.push(`Bước "${s.name}": người được chỉ định đã ở bước trước mà chưa bật duyệt tiếp, hồ sơ sẽ kẹt ở bước này.`);
      }
    });
    return list;
  };

  const stepCard = (s, i) => {
    const open = openId === s.id;
    return (
      <div className={`card step ${open ? 'open' : ''} ${skipped(s) ? 'skipped' : ''}`} onDragEnd={end}>
        <div className="step-head">
          <div className="step-title">
            <b>{`${stepNo(s, i)}. `}{s.name || 'Chưa đặt tên'}</b>
            <span className="tl-role"><Duty kind={s.kind} /> {label(s.role)}</span>
            {s.part && <span className="badge PENDING">{`${partName(s.part)}, chạy song song`}</span>}
            <div>
              <span className="badge tl-sla"><Icon name="clock" size={13} /> {`Hạn ${s.slaDays ?? '-'} ngày làm việc`}</span>
              {s.minAmount !== null && <span className="badge PENDING">{`Chỉ khi trên ${money(s.minAmount)} VND`}</span>}
              {has(s.maxAmount) && <span className="badge PENDING">{`Chỉ khi đến ${money(s.maxAmount)} VND`}</span>}
              {conditional(s) && <span className="badge PENDING">{conditionText(s)}</span>}
              {canExternal && s.kind === 'APPROVE' && s.externalRole && <span className="badge PENDING">{`Cho ký ngoài: ${label(s.externalRole)} ghi nhận`}</span>}
              <span className="badge TU_CHOI">{!canChooseFail || s.onFail === 'REJECT' ? 'Từ chối' : s.onFail === 'RETURN' ? 'Trả lại' : 'Trả lại hoặc Từ chối'}</span>
              {s.returnTo && <span className="badge">{s.returnTo === 'CREATOR' ? 'Trả về người lập' : `Trả về bước ${steps.findIndex((x) => x.id === s.returnTo) + 1 + offset}`}</span>}
            </div>
            {(s.part ? !!current?.reviewers && !current.reviewers[s.part].includes(s.role) : lacksApprove(s.role)) && <p className="tl-people tl-warn"><Icon name="alert" size={16} /><b>Vai trò chưa có quyền duyệt, sẽ được cấp khi lưu luồng</b></p>}
            <Holders rows={holderRows(s)} optional={s.optional} all={open} empty={s.userId ? 'Người được chỉ định không còn giữ vai trò này, hãy chọn người khác' : undefined} />
          </div>
          <span className="actions">
            <span className="handle" draggable onDragStart={start({ from: i })} title="Kéo để đổi thứ tự"><Icon name="sort" size={16} /></span>
            <button type="button" className="outline icon" disabled={i === 0} data-why="Bước đã ở đầu danh sách." onClick={() => place({ from: i }, i - 1)} aria-label="Chuyển lên" title="Chuyển lên"><Icon name="up" size={16} /></button>
            <button type="button" className="outline icon" disabled={i === steps.length - 1} data-why="Bước đã ở cuối danh sách." onClick={() => place({ from: i }, i + 2)} aria-label="Chuyển xuống" title="Chuyển xuống"><Icon name="down" size={16} /></button>
            <button type="button" className="outline" aria-expanded={open} onClick={() => setOpenId(open ? null : s.id)}>{open ? 'Thu gọn' : 'Sửa'}</button>
            <button type="button" className="outline icon" onClick={() => change(steps.filter((_, n) => n !== i))} aria-label="Xóa bước" title="Xóa bước"><Icon name="close" size={16} /></button>
          </span>
        </div>
        {open && (
          <div className="step-body form-grid">
            <label><span>Tên bước<Req /></span><input required value={s.name} onChange={(e) => update(i, { name: e.target.value })} /></label>
            <label><span>Loại bước<Req /></span>
              <select required value={s.part || s.kind} onChange={(e) => update(i, ['FINANCE', 'LEGAL'].includes(e.target.value) ? partStep(e.target.value) : { part: undefined, kind: e.target.value, ...(e.target.value === 'APPROVE' ? {} : { externalRole: undefined }) })}>
                {isReview && ['FINANCE', 'LEGAL'].map((p) => <option key={p} value={p} disabled={p !== s.part && steps.some((x) => x.part === p)}>{partName(p)}</option>)}
                {['CONTROL', 'APPROVE'].map((k) => <option key={k} value={k}>{DUTY[k][0]} - {DUTY[k][1]}</option>)}
              </select>
            </label>
            <label><span>Vai trò<Req /></span>
              <select required value={s.role} onChange={(e) => update(i, { role: e.target.value, userId: null })}>
                {choices.map((r) => <option key={r} value={r}>{label(r)}</option>)}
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
              <input required type="number" min={1} max={365} value={s.slaDays ?? ''} onChange={(e) => update(i, { slaDays: e.target.value === '' ? undefined : Number(e.target.value) })} />
            </label>
            {canExternal && s.kind === 'APPROVE' && (
              <label>Ký ngoài hệ thống
                <select value={s.externalRole || ''} onChange={(e) => update(i, { externalRole: e.target.value || undefined })}>
                  <option value="">Không cho phép</option>
                  {choices.map((r) => <option key={r} value={r}>{`Cho phép, ${label(r)} ghi nhận`}</option>)}
                </select>
              </label>
            )}
            {canChooseFail && !s.part && (
              <label>Khi không đồng ý
                <select value={s.onFail || 'BOTH'} onChange={(e) => update(i, { onFail: e.target.value })}>
                  <option value="BOTH">Trả lại hoặc Từ chối</option>
                  <option value="RETURN">Chỉ Trả lại</option>
                  <option value="REJECT">Chỉ Từ chối</option>
                </select>
              </label>
            )}
            {type === 'budget_plan' && s.onFail !== 'REJECT' && (
              <label>Khi trả lại thì về
                <select value={s.returnTo || ''} onChange={(e) => update(i, { returnTo: e.target.value || undefined })}>
                  <option value="">Người duyệt tự chọn</option>
                  <option value="CREATOR">Người lập (sửa lại phiếu)</option>
                  {steps.slice(0, i).map((x, n) => <option key={x.id} value={x.id}>{`${n + 1 + offset}. ${x.name || label(x.role)}`}</option>)}
                </select>
              </label>
            )}
            {hasAmount && !s.part && (
              <label>Chỉ khi giá trị lớn hơn
                <input type="number" min={0} value={s.minAmount ?? ''} placeholder="luôn áp dụng" onChange={(e) => update(i, { minAmount: e.target.value === '' ? null : Number(e.target.value) })} />
              </label>
            )}
            {has(s.maxAmount) && (
              <label>Chỉ khi giá trị từ mức này trở xuống
                <input type="number" min={0} value={s.maxAmount} onChange={(e) => update(i, { maxAmount: e.target.value === '' ? null : Number(e.target.value) })} />
              </label>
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
            {!s.part && (
              <>
                <label>Người lập được tự xử lý bước này
                  <select value={selfOk(s) ? '1' : ''} onChange={(e) => update(i, { allowSelf: !!e.target.value })}>
                    <option value="">Không</option>
                    <option value="1">Được</option>
                  </select>
                </label>
                <label>Người đã duyệt bước trước được duyệt tiếp
                  <select value={s.allowRepeat ? '1' : ''} onChange={(e) => update(i, { allowRepeat: !!e.target.value })}>
                    <option value="">Không</option>
                    <option value="1">Được</option>
                  </select>
                </label>
              </>
            )}
            {type === 'budget_plan' && (
              <>
                <label>Được chỉnh số ở bước này
                  <select value={(s.canAdjust ?? s.role === 'FAD_BUDGET') ? '1' : ''} onChange={(e) => update(i, { canAdjust: !!e.target.value })}>
                    <option value="">Không</option>
                    <option value="1">Được</option>
                  </select>
                </label>
                <label>Nhắc hạn theo mốc của kỳ
                  <select value={s.deadlineKey || ''} onChange={(e) => update(i, { deadlineKey: e.target.value || undefined })}>
                    <option value="">Tự động theo vai trò</option>
                    {DEADLINE_LABELS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </>
            )}
            {scoped && !s.part && (
              <label>Phòng không có người giữ vai trò
                <select value={s.optional ? '1' : ''} onChange={(e) => update(i, { optional: !!e.target.value })}>
                  <option value="">Chặn gửi duyệt</option>
                  <option value="1">Bỏ qua bước</option>
                </select>
              </label>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <PageHead title="Cấu hình luồng phê duyệt">
        {(dirty || isNew) && <span className="badge PENDING">Chưa lưu</span>}
        {scoped && <button type="button" className="outline" disabled={dirty || !steps.length} data-why="Lưu hoặc hoàn tác thay đổi trước khi nhân bản." onClick={() => setCloning(true)}>Nhân bản luồng</button>}
        {template && <button type="button" className="danger" onClick={() => void removeTemplate()}>Bỏ mẫu riêng</button>}
        <button type="button" className="outline" disabled={!dirty} data-why="Chưa có thay đổi để hoàn tác." onClick={undo}>Hoàn tác</button>
        <button type="button" disabled={!dirty && !isNew} data-why="Chưa có thay đổi để lưu." onClick={() => void save()}><Icon name="check" size={16} /> Lưu luồng</button>
      </PageHead>
      {warnings().map((w) => <div key={w} className="alert warn">{w}</div>)}
      <div className="tabs">
        {Object.entries(TYPES).map(([k, v]) => (
          <button type="button" key={k} className={k === type ? 'on' : ''} onClick={() => { setType(k); setScope('DEFAULT:'); setOpenId(null); setMsg(''); setError(''); }}>{v}</button>
        ))}
      </div>
      <Alerts error={error} msg={msg} />
      {cloning && (
        <FlowClone type={type} scope={scope} steps={steps} options={isPlan || reviewOptions ? options : null} templates={current?.templates || []}
          divisions={catalog.divisions} groups={groups} onDone={load} onClose={closeClone} />
      )}
      {scoped && (
        <div className="card">
          <div className="row">
            <label>Phạm vi áp dụng
              <select value={scope} onChange={(e) => { setScope(e.target.value); setOpenId(null); setMsg(''); setError(''); }}>
                <option value="DEFAULT:">Mặc định toàn công ty</option>
                <optgroup label="Khối">
                  {groups.map((g) => <option key={g} value={`GROUP:${g}`}>{g}{ownMark('GROUP', g)}</option>)}
                </optgroup>
                <optgroup label="Phòng ban">
                  {catalog.divisions.map((d) => <option key={d.code} value={`DIVISION:${d.code}`}>{d.code} - {d.name}{ownMark('DIVISION', d.code)}</option>)}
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

      <div className="builder">
        <div className="canvas">
          {isPlan && (
            <>
              {cycleStep('draft', 'draftName', 'draftRole', 'FAD tổng hợp')}
              {cycleStep('publish', 'publishName', 'publishRole', 'FAD phê duyệt và phát hành')}
              {shown('notifyOff') && (
                <Stop mark={headMark('notifyOff')}>
                  <ReleaseMail
                    key={scope}
                    info={release}
                    divisions={people?.holders && Object.values(people.holders)[0]?.map((r) => r.division)}
                    options={options}
                    companyScope={scopeType === 'DEFAULT'}
                    onChange={setOption}
                    onRemove={() => removeHead('notifyOff')}
                  />
                </Stop>
              )}
            </>
          )}
          {isPlan && options.prepareOff ? dropZone(0) : (
          <Stop mark={isPlan ? headMark('prepareOff') : 'L'} after={dropZone(0)}>
          {isPlan ? (
            <EndStep
              onRemove={() => removeHead('prepareOff')}
              title={options.prepareName || 'GĐNV/TPNV rà soát và nộp'}
              role={options.creatorRole ? roleName(current.creatorRoles, options.creatorRole) : 'Mọi vai trò được lập phiếu'}
              open={openId === 'prepare'}
              onToggle={() => setOpenId(openId === 'prepare' ? null : 'prepare')}
              people={<Holders rows={options.prepareUserId ? pickedRows('prepareUserId') : people?.creators && (options.creatorRole ? people.creators[options.creatorRole] : unionByDivision(people.creators))} />}
            >
              <label>Tên bước<input maxLength={100} value={options.prepareName} placeholder="GĐNV/TPNV rà soát và nộp" onChange={(e) => setOption({ prepareName: e.target.value })} /></label>
              <label>Vai trò được gửi duyệt
                <select value={options.creatorRole || ''} onChange={(e) => setOption({ creatorRole: e.target.value || null, prepareUserId: null })}>
                  <option value="">Mọi vai trò được lập phiếu</option>
                  {current.creatorRoles.map((r) => <option key={r.code} value={r.code}>{roleName(current.creatorRoles, r.code)}</option>)}
                </select>
              </label>
              {personPick('prepareUserId', options.creatorRole)}
            </EndStep>
          ) : <div className="card step tl-plain"><b>{isReview ? 'Gửi hồ sơ' : 'Lập và gửi duyệt'}</b></div>}
          </Stop>
          )}
          {isReview && !parallel && <p className="tl-people tl-warn"><Icon name="alert" size={16} /><b>Không có bước rà soát: hồ sơ gửi lên đi thẳng tới bước tiếp theo</b></p>}
          {steps.map((s, i) => (
            <Stop key={s.id} mark={stepNo(s, i)} after={dropZone(i + 1)}>{stepCard(s, i)}</Stop>
          ))}
          {isPlan && COMPANY_STEPS.map(([name, key], i) => (
            <Stop key={name} mark={offset + steps.length + 1 + i}>
              <div className="card step tl-plain">
                <b>{name}</b>
                <span className="tl-role">Bước cấp toàn công ty, làm ở màn Tổng hợp và áp dụng.</span>
                {scopeType === 'DEFAULT' ? personPick(key) : <span className="muted">Chọn người ở mẫu mặc định.</span>}
              </div>
            </Stop>
          ))}
          <Stop mark={<Icon name="check" size={16} />} tone="done">
          {isPlan ? (
            <EndStep
              title={options.approveName || 'Áp dụng chính thức'}
              role="Mọi vai trò được áp dụng ngân sách"
              open={openId === 'approve'}
              onToggle={() => setOpenId(openId === 'approve' ? null : 'approve')}
              note="Bước Phê duyệt cuối trong luồng quyết định, sau đó áp dụng chính thức."
              people={people?.confirmers && (
                <Holders empty="Chưa có ai" rows={[{ division: null, names: [...new Set(Object.values(people.confirmers).flat())].sort() }]} />
              )}
            >
              <label>Tên bước<input maxLength={100} value={options.approveName} placeholder="Áp dụng chính thức" onChange={(e) => setOption({ approveName: e.target.value })} /></label>
              {scopeType === 'DEFAULT' ? personPick('applyUserId') : <span className="muted">Chọn người ở mẫu mặc định.</span>}
            </EndStep>
          )
          : isReview && steps.length === parallel
            ? <div className="card step tl-plain"><b>Đính bản ký, FAD xác nhận</b><span className="tl-role">Chưa có bước phê duyệt: rà soát đạt thì trình ký, đính bản ký, FAD xác nhận.</span></div>
            : <div className="card step tl-plain"><b>Hoàn tất phê duyệt</b></div>}
          </Stop>
          <p className="muted">Mặc định người lập không tự xử lý bước duyệt và một người không làm hai bước của cùng hồ sơ. Đổi được trong từng bước.</p>
        </div>

        <aside className="builder-side">
          <div className="card palette">
            <h3>Thêm bước nhanh</h3>
            <span className="muted">Bấm vai trò để thêm vào cuối, hoặc kéo vào đúng vị trí.</span>
            {isPlan && HEAD_STEPS.some((h) => options[h.off]) && (
              <div>
                <h4>Bước đầu đã gỡ</h4>
                {HEAD_STEPS.filter((h) => options[h.off]).map((h) => <button type="button" key={h.off} onClick={() => setOption({ [h.off]: false })}>+ {h.name}</button>)}
              </div>
            )}
            {type === 'budget_plan' && <p className="muted">Các bước đầu sửa hoặc gỡ ngay trên thẻ. Bước thêm ở đây nằm sau khi Phòng ban nộp.</p>}
            {roleGroups.map(([name, list]) => (
              <div key={name}>
                <h4>{name}</h4>
                {list.map(({ code }) => (
                  <button type="button" key={code} draggable onDragStart={start({ role: code })} onDragEnd={end} onClick={() => add(code)}>
                    + {label(code)}
                    {nobody(code) && <small className="neg">Chưa có người</small>}
                  </button>
                ))}
              </div>
            ))}
          </div>
          {hasAmount && (
            <div className="card sim">
              <h3>Chạy thử luồng</h3>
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
          )}
        </aside>
      </div>

      {hasAmount && (
        <div className="card">
          <h3>Sơ đồ theo số tiền (VND)</h3>
          {ranges(steps).map((r) => (
            <div className="route" key={String(r.from)}>
              <b>{rangeLabel(r)}</b>
              <span className="hop"><Duty kind="L" /> Người lập</span>
              {r.path.map((s) => <span className="hop" key={s.id}>→ <Duty kind={s.kind} /> {label(s.role)}{conditional(s) ? ` (${conditionText(s)})` : ''}</span>)}
              {!isReview && !r.path.some((s) => s.kind === 'APPROVE' && !conditional(s)) && <span className="neg">Thiếu bước Phê duyệt</span>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
