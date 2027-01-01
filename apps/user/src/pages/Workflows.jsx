import { Fragment, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { flowRoles, groupRoles } from '../about';
import { api, money } from '../api';
import { Icon } from '../icons';
import { notify } from '../notify';
import { DUTY, Duty, ROLE_LABEL } from '../status';
import { Alerts, PageHead, Req } from '../ui';
import { ask } from '../dialog';
import FlowChart from './FlowChart';
import FlowClone from './FlowClone';
import PeoplePick from './PeoplePick';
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
// Nhãn giai đoạn dùng đúng 5 nhóm màu trạng thái.
const STAGE = {
  start: ['Khởi tạo', 'IN_PROGRESS'],
  review: ['Rà soát', 'PENDING'],
  control: ['Kiểm soát', 'DRAFT'],
  approve: ['Phê duyệt', 'APPROVED'],
  external: ['Có ký ngoài', 'IN_PROGRESS'],
  release: ['Ban hành', 'APPROVED'],
};
const two = (n) => String(n).padStart(2, '0');
const SHOWN = 3;
// Người được chỉ định của một bước; userId là dữ liệu cũ chỉ một người.
const chosenOf = (s) => (s.userIds?.length ? s.userIds : s.userId ? [s.userId] : []);
// Gộp các Phòng ban có cùng người phụ trách. Nhóm chưa có người đứng đầu. Phòng ban rỗng nghĩa là toàn công ty.
function groupsOf(rows, { empty, optional } = {}) {
  if (!rows) return null;
  if (!rows.length) return [{ names: [], divisions: [], note: 'Không có Phòng ban nào đang dùng luồng này.' }];
  const bySet = new Map();
  for (const r of rows) {
    const key = r.names.join(', ');
    bySet.set(key, { names: r.names, divisions: [...(bySet.get(key)?.divisions || []), r.division].filter(Boolean) });
  }
  const warn = empty || (optional ? 'Chưa có ai, bước sẽ bỏ qua' : 'Chưa có ai, hồ sơ sẽ bị chặn gửi duyệt');
  return [...bySet.values()].sort((a, b) => (a.names.length ? 1 : 0) - (b.names.length ? 1 : 0))
    .map((g) => (g.names.length ? g : { ...g, warn }));
}

// Có Phòng ban nào chưa có người làm bước này.
const lacking = (rows) => !!rows?.some((r) => !r.names.length);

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
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState('');
  // Cách xem: bảng hoặc sơ đồ, nhớ theo trình duyệt.
  const [view, setView] = useState(() => localStorage.getItem('flowView') || 'table');
  const showAs = (v) => { localStorage.setItem('flowView', v); setView(v); };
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

  const add = (role) => {
    const part = isReview ? partOf(role) : undefined;
    const step = { ...newStep(role, label(role), slaDefault), ...(part ? { ...partStep(part), name: partName(part) } : {}) };
    setOpenId(step.id);
    setAdding(false);
    change([...steps, step]);
  };

  // Chuyển một bước tới vị trí index.
  const place = (source, index) => {
    if (!source) return;
    const next = [...steps];
    const [moved] = next.splice(source.from, 1);
    next.splice(source.from < index ? index - 1 : index, 0, moved);
    change(next);
  };

  const end = () => { setDrag(null); setOver(null); };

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

  // Xóa quy trình riêng của một phạm vi; mẫu mặc định không xóa được. Hồ sơ đã gửi giữ nguyên luồng cũ.
  const ownTemplates = (current?.templates || []).filter((t) => t.scopeType !== 'DEFAULT');
  const removeTemplate = async (kind, value) => {
    if (!await ask(`Xóa quy trình riêng của ${value}? Phạm vi này sẽ quay về quy trình cấp trên. Hồ sơ đã gửi duyệt không đổi.`)) return;
    setError('');
    setMsg('');
    try {
      await api(`/admin/workflows/${type}?scopeType=${kind}&scopeValue=${encodeURIComponent(value)}`, { method: 'DELETE' });
      setMsg('Đã xóa quy trình riêng.');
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
  const chosenIds = (key) => [].concat(options?.[key] || []);
  const chosenNames = (key) => chosenIds(key).map((id) => people?.actors?.[key]?.find((m) => m.id === id)?.name).filter(Boolean);
  const personPick = (key, role) => (
    <PeoplePick label="Người thực hiện" value={chosenIds(key)} people={peopleFor(key, role)} empty="Chưa chọn ai: mọi người đủ quyền đều làm được."
      onChange={(list) => setOption({ [key]: list.length ? list : null })} />
  );
  const pickedRows = (key) => [{ division: null, names: chosenNames(key) }];
  // Các bước cấp toàn công ty sau khi Khối duyệt: chỉ chọn người, ở mẫu mặc định.
  const COMPANY_STEPS = [['FAD lập gói trình', 'packageUserId'], ['CEO duyệt', 'ceoUserId'], ['HĐQT duyệt', 'boardUserId'], ['ĐHĐCĐ duyệt', 'agmUserId']];
  const personNames = (s) => chosenOf(s).map((id) => people?.members?.[s.role]?.find((m) => m.id === id)?.name).filter(Boolean);
  // Bước chỉ định người: người đó duyệt mọi Phòng ban, chỉ cảnh báo khi họ không còn giữ vai trò.
  const holderRows = (s) => {
    // Rà soát không xét Phòng ban: hiện người được chỉ định, hoặc cả nhóm.
    if (s.part) {
      const members = people?.members?.[s.role];
      return members && [{ division: null, names: s.userId ? personNames(s) : members.map((m) => m.name) }];
    }
    const rows = people?.holders[s.role];
    if (!rows || !chosenOf(s).length) return rows;
    const names = personNames(s);
    return rows.map((r) => ({ ...r, names }));
  };

  const selfOk = (s) => s.allowSelf ?? (type === 'budget_plan' && s.role === 'BUDGET_OWNER' && s.kind === 'CONTROL');

  // Cảnh báo, không chặn lưu: ADMIN quyết, nhưng cần biết hậu quả.
  const warnings = () => {
    const list = [];
    if (isPlan && options.publishOff) list.push('Đã gỡ bước phê duyệt phát hành: một người phát hành được ngay, không có người thứ hai kiểm.');
    if (isPlan && options.notifyOff) list.push('Đã gỡ bước thư phát hành: Phòng ban không nhận thư và tệp tổng hợp. Thông báo chung trên hệ thống vẫn hiện.');
    if (isPlan && options.prepareOff) list.push('Đã gỡ bước Phòng ban nộp: phiếu vẫn cần người gửi duyệt, ai có quyền lập đều gửi được.');
    if (isPlan && chosenIds('publishUserId').length === 1 && chosenIds('draftUserId').join() === chosenIds('publishUserId').join()) {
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
      if (chosenOf(s).length === 1 && !s.allowRepeat && flowSteps.slice(0, n).some((x) => chosenOf(x).includes(chosenOf(s)[0]))) {
        list.push(`Bước "${s.name}": người được chỉ định đã ở bước trước mà chưa bật duyệt tiếp, hồ sơ sẽ kẹt ở bước này.`);
      }
    });
    return list;
  };

  const stepForm = (s, i) => (
    <div className="form-grid">
        <label><span>Tên bước<Req /></span><input required value={s.name} onChange={(e) => update(i, { name: e.target.value })} /></label>
        <label><span>Loại bước<Req /></span>
          <select required value={s.part || s.kind} onChange={(e) => update(i, ['FINANCE', 'LEGAL'].includes(e.target.value) ? partStep(e.target.value) : { part: undefined, kind: e.target.value, ...(e.target.value === 'APPROVE' ? {} : { externalRole: undefined }) })}>
            {isReview && ['FINANCE', 'LEGAL'].map((p) => <option key={p} value={p} disabled={p !== s.part && steps.some((x) => x.part === p)}>{partName(p)}</option>)}
            {['CONTROL', 'APPROVE'].map((k) => <option key={k} value={k}>{DUTY[k][0]} - {DUTY[k][1]}</option>)}
          </select>
        </label>
        <label><span>Vai trò<Req /></span>
          <select required value={s.role} onChange={(e) => update(i, { role: e.target.value, userId: null, userIds: undefined })}>
            {choices.map((r) => <option key={r} value={r}>{label(r)}</option>)}
          </select>
        </label>
        {scoped && s.part && (
          <label>Người duyệt
            <select value={s.userId || ''} onChange={(e) => update(i, { userId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Bất kỳ ai giữ vai trò</option>
              {(people?.members?.[s.role] || []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              {s.userId && people && !personNames(s).length && <option value={s.userId}>Người không còn giữ vai trò</option>}
            </select>
          </label>
        )}
        {scoped && !s.part && (
          <PeoplePick label="Người duyệt" value={chosenOf(s)} people={people?.members?.[s.role] || []} empty="Chưa chọn ai: bất kỳ ai giữ vai trò đều duyệt được."
            onChange={(list) => update(i, { userIds: list.length ? list : undefined, userId: undefined })} />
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
  );

  // Bảng: mỗi bước một dòng, theo đúng thứ tự hồ sơ đi qua.
  const toggle = (id) => setOpenId(openId === id ? null : id);
  const holders = (rows, props) => (people ? groupsOf(rows, props) : [{ names: [], divisions: [], note: 'Đang tải' }]);
  const unit = (code) => catalog.divisions.find((d) => d.code === code);
  // Danh sách dài thì thu gọn, bấm để xem hết.
  const more = (key, total, text) => total > SHOWN && (
    <button type="button" className="link-btn" onClick={() => setExpanded(expanded === key ? '' : key)}>{expanded === key ? 'Thu gọn' : text}</button>
  );
  const who = (r) => (r.groups || [{ names: [], divisions: [] }]).map((g, n) => {
    const key = `${r.id}|${n}`;
    const names = expanded === `${key}|p` ? g.names : g.names.slice(0, SHOWN);
    const divisions = expanded === `${key}|d` ? g.divisions : g.divisions.slice(0, SHOWN);
    return (
      <div className="flow-group" key={key}>
        <div>
          {g.warn && <p className="tl-people tl-warn"><Icon name="alert" size={16} /><b>{g.warn}</b></p>}
          {g.note && <span className="muted">{g.note}</span>}
          {names.length > 0 && (
            <ul className="flow-names">
              {names.map((name, i) => <li key={`${name}|${i}`}><i aria-hidden="true">{initial(name)}</i><span>{name}</span></li>)}
            </ul>
          )}
          {more(`${key}|p`, g.names.length, `Xem thêm ${g.names.length - SHOWN} người`)}
          {!g.warn && !g.note && !g.names.length && <span className="muted">-</span>}
        </div>
        <div>
          {divisions.map((code) => (
            <p className="flow-unit" key={code}><b title={unit(code)?.name}>{code}</b>{unit(code)?.groupName && <small>{unit(code).groupName}</small>}</p>
          ))}
          {more(`${key}|d`, g.divisions.length, `Xem thêm ${g.divisions.length - SHOWN} Phòng ban`)}
          {!g.divisions.length && <span className="muted">{g.names.length ? 'Toàn công ty' : '-'}</span>}
        </div>
      </div>
    );
  });
  const textInput = (key, fallback) => (
    <label>Tên bước<input maxLength={100} value={options[key] || ''} placeholder={fallback} onChange={(e) => setOption({ [key]: e.target.value })} /></label>
  );
  const cycleRow = (id, nameKey, roleKey, fallbackName, stage, rule) => {
    if (!shown(`${id}Off`)) return null;
    const rows = options[`${id}UserId`] ? pickedRows(`${id}UserId`)
      : people?.cycleHolders && [{ division: null, names: options[roleKey] ? people.cycleHolders[options[roleKey]] || [] : [...new Set(Object.values(people.cycleHolders).flat())].sort() }];
    return {
      id,
      no: headMark(`${id}Off`),
      name: options[nameKey] || fallbackName,
      stage,
      role: options[roleKey] ? roleName(current.cycleRoles, options[roleKey]) : 'Mọi vai trò quản lý kỳ ngân sách',
      groups: holders(rows, { empty: 'Chưa gán người phụ trách' }),
      missing: !!people && lacking(rows),
      rules: [rule],
      remove: () => removeHead(`${id}Off`),
      form: () => (
        <div className="form-grid">
          {textInput(nameKey, fallbackName)}
          <label>Vai trò thực hiện
            <select value={options[roleKey] || ''} onChange={(e) => setOption({ [roleKey]: e.target.value || null, [`${id}UserId`]: null })}>
              <option value="">Mọi vai trò quản lý kỳ ngân sách</option>
              {(current.cycleRoles || []).map((r) => <option key={r.code} value={r.code}>{roleName(current.cycleRoles, r.code)}</option>)}
            </select>
          </label>
          {personPick(`${id}UserId`, options[roleKey])}
        </div>
      ),
    };
  };
  const mailDivisions = people?.holders && Object.values(people.holders)[0]?.map((r) => r.division);
  const mailRows = (release?.recipients || []).filter((r) => !mailDivisions || mailDivisions.includes(r.division));
  const picked = isPlan ? chosenIds('notifyUserIds') : [];
  const mailLacking = picked.length ? [] : mailRows.filter((r) => !r.people.length).map((r) => r.division);
  const mailRow = () => shown('notifyOff') && {
    id: 'notify',
    no: headMark('notifyOff'),
    name: 'GĐĐH, GĐNV/TPNV nhận thư phát hành',
    stage: STAGE.release,
    role: 'Hệ thống tự gửi',
    groups: picked.length ? [{ names: chosenNames('notifyUserIds'), divisions: [] }]
      : !release ? [{ names: [], divisions: [], note: 'Đang tải' }]
        : [...mailRows].sort((a, b) => a.people.length - b.people.length).map((r) => ({
          names: r.people.map((p) => p.name), divisions: [r.division], warn: r.people.length ? undefined : 'Chưa có GĐNV/TPNV, GĐĐH Khối',
        })),
    missing: mailLacking.length > 0,
    sla: 'Tức thì',
    rules: ['Gửi thư kèm tệp tổng hợp của Phòng ban'],
    remove: () => removeHead('notifyOff'),
    form: () => (
      <>
        <div className="form-grid">
          <PeoplePick label="Người nhận thư" value={picked} people={people?.actors?.notifyUserIds || []} empty="Chưa chọn ai: gửi cho GĐNV/TPNV và GĐĐH Khối của từng Phòng ban."
            onChange={(list) => setOption({ notifyUserIds: list })} />
          {picked.length > 0 && <p className="full muted">Người được chọn nhận thư thay cho GĐNV/TPNV, GĐĐH Khối, mỗi Phòng ban một thư.</p>}
        </div>
        <ReleaseMail key={scope} info={release} divisions={mailDivisions} options={options} companyScope={scopeType === 'DEFAULT'} onChange={setOption} />
      </>
    ),
  };
  const prepareRow = () => {
    if (!isPlan) {
      return { id: 'start', no: null, name: isReview ? 'Gửi hồ sơ' : 'Lập và gửi duyệt', stage: STAGE.start, role: 'Người lập', rules: [], fixed: true };
    }
    if (options.prepareOff) return null;
    const rows = options.prepareUserId ? pickedRows('prepareUserId')
      : people?.creators && (options.creatorRole ? people.creators[options.creatorRole] : unionByDivision(people.creators));
    return {
      id: 'prepare',
      no: headMark('prepareOff'),
      name: options.prepareName || 'GĐNV/TPNV rà soát và nộp',
      stage: STAGE.start,
      role: options.creatorRole ? roleName(current.creatorRoles, options.creatorRole) : 'Mọi vai trò được lập phiếu',
      groups: holders(rows, { empty: 'Chưa gán người phụ trách' }),
      missing: !!people && lacking(rows),
      rules: ['Gửi duyệt phiếu dự toán', 'Giao việc cho cấp dưới: làm trên phiếu, bảng Phân công lập ngân sách'],
      remove: () => removeHead('prepareOff'),
      form: () => (
        <div className="form-grid">
          {textInput('prepareName', 'GĐNV/TPNV rà soát và nộp')}
          <label>Vai trò được gửi duyệt
            <select value={options.creatorRole || ''} onChange={(e) => setOption({ creatorRole: e.target.value || null, prepareUserId: null })}>
              <option value="">Mọi vai trò được lập phiếu</option>
              {current.creatorRoles.map((r) => <option key={r.code} value={r.code}>{roleName(current.creatorRoles, r.code)}</option>)}
            </select>
          </label>
          {personPick('prepareUserId', options.creatorRole)}
        </div>
      ),
    };
  };
  const flowRow = (s, i) => {
    const rows = holderRows(s);
    const grant = s.part ? !!current?.reviewers && !current.reviewers[s.part].includes(s.role) : lacksApprove(s.role);
    const empty = chosenOf(s).length ? 'Người được chỉ định không còn giữ vai trò này, hãy chọn người khác' : undefined;
    return {
      id: s.id,
      index: i,
      no: stepNo(s, i),
      name: s.name || 'Chưa đặt tên',
      stage: s.part ? STAGE.review : s.kind !== 'APPROVE' ? STAGE.control : canExternal && s.externalRole ? STAGE.external : STAGE.approve,
      role: <><Duty kind={s.kind} /> {label(s.role)}</>,
      groups: holders(rows, { optional: s.optional, empty }),
      missing: !!people && !s.optional && lacking(rows),
      grant,
      sla: `${s.slaDays ?? '-'} ngày làm việc`,
      rules: [
        s.part && `${partName(s.part)}, chạy song song`,
        s.minAmount !== null && `Chỉ khi trên ${money(s.minAmount)} VND`,
        has(s.maxAmount) && `Chỉ khi đến ${money(s.maxAmount)} VND`,
        conditional(s) && conditionText(s),
        canExternal && s.kind === 'APPROVE' && s.externalRole && `Cho ký ngoài: ${label(s.externalRole)} ghi nhận`,
        !canChooseFail || s.onFail === 'REJECT' ? 'Từ chối' : s.onFail === 'RETURN' ? 'Trả lại' : 'Trả lại hoặc Từ chối',
        s.returnTo && (s.returnTo === 'CREATOR' ? 'Trả về người lập' : `Trả về bước ${steps.findIndex((x) => x.id === s.returnTo) + 1 + offset}`),
      ].filter(Boolean),
      skip: skipped(s),
      step: true,
      kind: s.kind === 'APPROVE' ? 'pd' : 'ks',
      parallel: !!s.part,
      byAmount: s.minAmount !== null || has(s.maxAmount),
      when: [
        s.minAmount !== null && `Giá trị trên ${money(s.minAmount)} VND`,
        has(s.maxAmount) && `Giá trị đến ${money(s.maxAmount)} VND`,
        s.onlyNew && 'Hồ sơ có dòng NEW',
        s.consultGroup && `Hồ sơ có mã nhóm ${s.consultGroup}`,
      ].filter(Boolean),
      back: s.returnTo && (s.returnTo === 'CREATOR' ? 'Trả về người lập' : `Trả về bước ${steps.findIndex((x) => x.id === s.returnTo) + 1 + offset}`),
      external: canExternal && s.kind === 'APPROVE' && !!s.externalRole,
      remove: () => change(steps.filter((_, n) => n !== i)),
      form: () => stepForm(s, i),
    };
  };
  const companyRow = ([name, key], i) => ({
    id: key,
    no: offset + steps.length + 1 + i,
    name,
    stage: STAGE.approve,
    role: 'Cấp toàn công ty',
    kind: 'pd',
    groups: [{
      divisions: [],
      names: chosenNames(key),
      ...(people?.actors?.[key]?.length === 0 ? { warn: 'Chưa gán người phụ trách' } : chosenNames(key).length ? {} : { note: 'Mọi người đủ quyền' }),
    }],
    missing: people?.actors?.[key]?.length === 0,
    rules: ['Làm ở màn Tổng hợp và áp dụng'],
    locked: scopeType !== 'DEFAULT',
    form: () => <div className="form-grid">{personPick(key)}</div>,
  });
  const endRow = () => {
    if (!isPlan) {
      const signed = isReview && steps.length === parallel;
      return {
        id: 'done',
        no: null,
        name: signed ? 'Đính bản ký, FAD xác nhận' : 'Hoàn tất phê duyệt',
        stage: STAGE.release,
        role: 'Hệ thống',
        rules: signed ? ['Chưa có bước phê duyệt: rà soát đạt thì trình ký, đính bản ký, FAD xác nhận.'] : [],
        fixed: true,
      };
    }
    const rows = people?.confirmers && [{ division: null, names: [...new Set(Object.values(people.confirmers).flat())].sort() }];
    return {
      id: 'approve',
      no: offset + steps.length + COMPANY_STEPS.length + 1,
      name: options.approveName || 'Áp dụng chính thức',
      stage: STAGE.release,
      role: 'Mọi vai trò được áp dụng ngân sách',
      groups: holders(rows, { empty: 'Chưa gán người phụ trách' }),
      missing: !!people && lacking(rows),
      rules: ['Áp dụng sau bước Phê duyệt cuối trong luồng quyết định'],
      form: () => (
        <div className="form-grid">
          {textInput('approveName', 'Áp dụng chính thức')}
          {scopeType === 'DEFAULT' ? personPick('applyUserId') : <span className="muted">Chọn người ở mẫu mặc định.</span>}
        </div>
      ),
    };
  };
  const phased = (phase, list) => list.filter(Boolean).map((r) => ({ ...r, phase }));
  const table = [
    ...phased('Phát hành', [
      isPlan && cycleRow('draft', 'draftName', 'draftRole', 'FAD tổng hợp', STAGE.start, 'Tạo bản nháp và trình phát hành ở màn Kỳ ngân sách'),
      isPlan && cycleRow('publish', 'publishName', 'publishRole', 'FAD phê duyệt và phát hành', STAGE.release, 'Người duyệt phải khác người trình'),
      isPlan && mailRow(),
    ]),
    ...phased(isPlan ? 'Phòng ban lập và nộp' : 'Gửi hồ sơ', [prepareRow()]),
    ...phased('Rà soát và duyệt', steps.map(flowRow)),
    ...phased('Cấp toàn công ty', isPlan ? COMPANY_STEPS.map(companyRow) : []),
    ...phased(isPlan ? 'Áp dụng' : 'Hoàn tất', [endRow()]),
  ];
  const problems = table.filter((r) => r.missing);
  const jump = (id) => document.getElementById(`flow-row-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  // Các bước rà soát chạy song song nên chỉ tính bước lâu nhất.
  const totalSla = Math.max(0, ...steps.filter((s) => s.part).map((s) => s.slaDays || 0))
    + steps.filter((s) => !s.part).reduce((sum, s) => sum + (s.slaDays || 0), 0);
  const stuck = sim && table.find((r) => r.missing && !r.skip);
  const lanes = hasAmount && ranges(steps).map((r) => ({
    label: rangeLabel(r),
    ids: new Set(r.path.map((s) => s.id)),
    days: Math.max(0, ...r.path.filter((s) => s.part).map((s) => s.slaDays || 0)) + r.path.filter((s) => !s.part).reduce((sum, s) => sum + (s.slaDays || 0), 0),
    lacksApprove: !isReview && !r.path.some((s) => s.kind === 'APPROVE' && !conditional(s)),
  }));
  const chosen = view === 'chart' && table.find((r) => r.id === openId && r.form);
  const dragRow = (r) => (r.index === undefined || !drag ? {} : {
    onDragOver: (e) => { e.preventDefault(); setOver(r.index); },
    onDrop: (e) => { e.preventDefault(); place(drag, drag.from < r.index ? r.index + 1 : r.index); end(); },
  });
  const state = (r) => {
    if (r.fixed) return <span className="badge APPROVED">Sẵn sàng</span>;
    if (r.missing) return <span className="badge REJECTED">Thiếu người</span>;
    if (r.grant) return <span className="badge PENDING" title="Vai trò chưa có quyền duyệt, sẽ được cấp khi lưu luồng">Cấp quyền khi lưu</span>;
    return <span className="badge APPROVED">Đã thiết lập</span>;
  };

  return (
    <>
      <PageHead title="Cấu hình luồng phê duyệt">
        {(dirty || isNew) && <span className="badge PENDING">Chưa lưu</span>}
        {scoped && <button type="button" className="outline" disabled={dirty || !steps.length} data-why="Lưu hoặc hoàn tác thay đổi trước khi nhân bản." onClick={() => setCloning(true)}>Nhân bản luồng</button>}
        <button type="button" className="danger" disabled={!template || scopeType === 'DEFAULT'}
          data-why={scopeType === 'DEFAULT' ? 'Quy trình mặc định không xóa được. Hãy chọn phạm vi có quy trình riêng, hoặc xóa từng bước.' : 'Phạm vi này chưa có quy trình riêng để xóa.'}
          onClick={() => void removeTemplate(scopeType, scopeValue)}><Icon name="trash" size={16} /> Xóa quy trình</button>
        <button type="button" className="outline" disabled={!dirty} data-why="Chưa có thay đổi để hoàn tác." onClick={undo}>Hoàn tác</button>
        <button type="button" disabled={!dirty && !isNew} data-why="Chưa có thay đổi để lưu." onClick={() => void save()}><Icon name="check" size={16} /> Lưu luồng</button>
      </PageHead>
      {scoped && (
        <div className="flow-scope">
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
          <span className="muted">
            Hồ sơ dùng mẫu của Phòng ban, không có thì của Khối, rồi đến mặc định.
            {isNew && ' Phạm vi này chưa có mẫu riêng; bấm Lưu luồng để tạo.'}
          </span>
          {ownTemplates.length > 0 && (
            <div className="flow-own">
              <span className="muted">Quy trình riêng đã tạo</span>
              {ownTemplates.map((o) => (
                <span key={`${o.scopeType}:${o.scopeValue}`} className={`flow-own-item ${`${o.scopeType}:${o.scopeValue}` === scope ? 'on' : ''}`}>
                  <button type="button" className="link-btn" onClick={() => { setScope(`${o.scopeType}:${o.scopeValue}`); setOpenId(null); setMsg(''); setError(''); }}>{o.scopeValue}</button>
                  <button type="button" className="outline icon" aria-label={`Xóa quy trình ${o.scopeValue}`} title={`Xóa quy trình ${o.scopeValue}`}
                    onClick={() => void removeTemplate(o.scopeType, o.scopeValue)}><Icon name="trash" size={16} /></button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="tabs">
        {Object.entries(TYPES).map(([k, v]) => (
          <button type="button" key={k} className={k === type ? 'on' : ''} onClick={() => { setType(k); setScope('DEFAULT:'); setOpenId(null); setAdding(false); setMsg(''); setError(''); }}>{v}</button>
        ))}
      </div>
      <Alerts error={error} msg={msg} />
      {cloning && (
        <FlowClone type={type} scope={scope} steps={steps} options={isPlan || reviewOptions ? options : null} templates={current?.templates || []}
          divisions={catalog.divisions} groups={groups} onDone={load} onClose={closeClone} />
      )}
      {problems.length > 0 && (
        <div className="alert error flow-alert">
          <Icon name="alert" size={16} />
          <b>{`${problems.length} bước chưa có người phụ trách`}</b>
          <span>{problems.map((r) => `#${two(r.no)} ${r.name}`).join(', ')}</span>
          <button type="button" className="link-btn" onClick={() => jump(problems[0].id)}>Nhảy tới dòng lỗi</button>
        </div>
      )}
      {warnings().map((w) => <div key={w} className="alert warn">{w}</div>)}
      {isReview && !parallel && <div className="alert warn">Không có bước rà soát: hồ sơ gửi lên đi thẳng tới bước tiếp theo</div>}

      <div className="card table-card flow-card">
        <div className="flow-head">
          <h3>{`Các bước của luồng: ${TYPES[type]}`}</h3>
          <div className="flow-views" role="group" aria-label="Cách xem">
            {[['table', 'Bảng', 'list'], ['chart', 'Sơ đồ', 'flow']].map(([key, text, icon]) => (
              <button type="button" key={key} className={view === key ? 'on' : ''} aria-pressed={view === key} onClick={() => showAs(key)}><Icon name={icon} size={16} /> {text}</button>
            ))}
          </div>
        </div>
        {view === 'chart' ? (
          <FlowChart rows={table} lanes={lanes} openId={openId} onSelect={toggle}>
            {chosen && (
              <div className="fc-edit">
                <div className="fc-edit-head">
                  <h4>{chosen.name}</h4>
                  {chosen.index !== undefined && (
                    <>
                      <button type="button" className="outline" disabled={chosen.index === 0} data-why="Bước đã ở đầu danh sách." onClick={() => place({ from: chosen.index }, chosen.index - 1)}>Chuyển lên trước</button>
                      <button type="button" className="outline" disabled={chosen.index === steps.length - 1} data-why="Bước đã ở cuối danh sách." onClick={() => place({ from: chosen.index }, chosen.index + 2)}>Chuyển xuống sau</button>
                    </>
                  )}
                  {chosen.remove && <button type="button" className="danger" onClick={chosen.remove}>Xóa bước</button>}
                  <button type="button" className="outline" onClick={() => setOpenId(null)}>Đóng</button>
                </div>
                {chosen.locked ? <span className="muted">Chọn người ở mẫu mặc định.</span> : chosen.form()}
              </div>
            )}
          </FlowChart>
        ) : (
        <div className="table-scroll">
          <table className="list-table flow-table">
            <thead>
              <tr>
                <th className="col-no mid">#</th>
                <th className="col-step">Bước và giai đoạn</th>
                <th className="col-role">Vai trò</th>
                <th className="col-people">Người phụ trách</th>
                <th className="col-unit">Khối / Phòng ban</th>
                <th className="col-sla mid">Thời hạn</th>
                <th>Cơ chế và điều kiện</th>
                <th className="col-state mid">Trạng thái</th>
                <th className="col-act mid">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <Fragment key={r.id}>
                  <tr id={`flow-row-${r.id}`} className={`${r.missing ? 'missing' : ''} ${r.skip ? 'skipped' : ''} ${drag && over === r.index ? 'over' : ''}`} {...dragRow(r)}>
                    <td className="mid">{r.no === null ? '-' : two(r.no)}</td>
                    <td><b>{r.name}</b><div><span className={`badge ${r.stage[1]}`}>{r.stage[0]}</span></div></td>
                    <td>{r.role}</td>
                    <td colSpan="2" className="flow-who">{who(r)}</td>
                    <td className="mid">{r.sla || <span className="muted">-</span>}</td>
                    <td>{r.rules.length ? r.rules.map((t) => <div key={t}>{t}</div>) : <span className="muted">-</span>}</td>
                    <td className="mid">{state(r)}</td>
                    <td className="mid">
                      {r.fixed ? <span className="muted">-</span> : (
                        <span className="actions">
                          {r.index !== undefined && (
                            <>
                              <span className="handle" draggable onDragStart={start({ from: r.index })} onDragEnd={end} title="Kéo để đổi thứ tự"><Icon name="sort" size={16} /></span>
                              <button type="button" className="outline icon" disabled={r.index === 0} data-why="Bước đã ở đầu danh sách." onClick={() => place({ from: r.index }, r.index - 1)} aria-label="Chuyển lên" title="Chuyển lên"><Icon name="up" size={16} /></button>
                              <button type="button" className="outline icon" disabled={r.index === steps.length - 1} data-why="Bước đã ở cuối danh sách." onClick={() => place({ from: r.index }, r.index + 2)} aria-label="Chuyển xuống" title="Chuyển xuống"><Icon name="down" size={16} /></button>
                            </>
                          )}
                          <button type="button" className="outline" disabled={r.locked} data-why="Chọn người ở mẫu mặc định." aria-expanded={openId === r.id} onClick={() => toggle(r.id)}>{openId === r.id ? 'Thu gọn' : r.editLabel || 'Sửa'}</button>
                          {r.remove && <button type="button" className="outline icon" onClick={r.remove} aria-label="Xóa bước" title="Xóa bước"><Icon name="trash" size={16} /></button>}
                        </span>
                      )}
                    </td>
                  </tr>
                  {openId === r.id && r.form && !r.locked && (
                    <tr className="flow-edit"><td colSpan="9">{r.form()}</td></tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        )}

        {adding && (
          <div className="palette">
            <span className="muted">Bấm vai trò để thêm bước vào cuối, rồi dùng mũi tên hoặc kéo để đổi vị trí.</span>
            {type === 'budget_plan' && <p className="muted">Bước thêm ở đây nằm sau khi Phòng ban nộp.</p>}
            {isPlan && HEAD_STEPS.some((h) => options[h.off]) && (
              <div>
                <h4>Bước đầu đã gỡ</h4>
                {HEAD_STEPS.filter((h) => options[h.off]).map((h) => <button type="button" key={h.off} onClick={() => setOption({ [h.off]: false })}>+ {h.name}</button>)}
              </div>
            )}
            {roleGroups.map(([name, list]) => (
              <div key={name}>
                <h4>{name}</h4>
                {list.map(({ code }) => (
                  <button type="button" key={code} onClick={() => add(code)}>
                    + {label(code)}
                    {nobody(code) && <small className="neg">Chưa có người</small>}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="flow-foot">
          <button type="button" className="outline" aria-expanded={adding} onClick={() => setAdding(!adding)}><Icon name={adding ? 'close' : 'plus'} size={16} /> {adding ? 'Đóng danh sách vai trò' : 'Thêm bước mới'}</button>
          {hasAmount && (
            <div className="flow-sim">
              <label>Chạy thử với giá trị (VND)<input type="number" min={0} value={amount} onChange={(e) => { setAmount(e.target.value); setSim(null); }} placeholder="không xét số tiền" /></label>
              {budgetScoped && (
                <>
                  <label>Có dòng NEW
                    <select value={simNew ? '1' : ''} onChange={(e) => { setSimNew(!!e.target.value); setSim(null); }}>
                      <option value="">Không</option>
                      <option value="1">Có</option>
                    </select>
                  </label>
                  <label>Nhóm chuyên môn
                    <select value={simGroup} onChange={(e) => { setSimGroup(e.target.value); setSim(null); }}>
                      <option value="">Không có</option>
                      {catalog.consultGroups.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
                    </select>
                  </label>
                </>
              )}
              <button type="button" className="outline" onClick={runSim}>Chạy thử</button>
              {sim && (
                <span role="status" className={stuck ? 'neg' : ''}>
                  {stuck ? `Đi qua ${steps.filter((x) => !skipped(x)).length}/${steps.length} bước duyệt, vướng bước #${two(stuck.no)}` : `Đi qua ${steps.filter((x) => !skipped(x)).length}/${steps.length} bước duyệt.`}
                </span>
              )}
            </div>
          )}
          <span className="flow-total">
            <b>{`Tổng thời hạn các bước duyệt: ${totalSla} ngày làm việc`}</b>
            <span className="muted">{`${table.filter((r) => r.no !== null).length} bước quy trình`}</span>
          </span>
        </div>
        <p className="muted">Mặc định người lập không tự xử lý bước duyệt và một người không làm hai bước của cùng hồ sơ. Đổi được trong từng bước.</p>
      </div>

    </>
  );
}
