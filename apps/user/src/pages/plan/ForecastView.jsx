// Màn lập và duyệt phát hành ngân sách của một Phòng ban (bước 1 và 2), dựng theo bản demo.
// Toàn màn hình: đầu trang, thanh tab BAU/NEW, bảng, khung chi tiết bên phải, thanh nút ở chân.
import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../../api';
import { useAuth } from '../../auth';
import { ask, askText } from '../../dialog';
import { encodeFiles, saveFile } from '../../review';
import { Alerts, Modal, Skeleton } from '../../ui';
import ActualsPanel from './ActualsPanel';
import { FILTERS, VIEWS, figures, groupOf, keyOf, nameCounts } from './columns';
import ForecastSheet from './ForecastSheet';
import HistoryDrawer from './HistoryDrawer';
import PlanLink from './PlanLink';
import { ready } from './PublishCycleModal';
import ReasonModal from './ReasonModal';
import {
  AddPanel, CalcPanel, ColumnsPanel, EvidencePanel, HistoryPanel, ItemsPanel, OverviewPanel, Panel, ReleasePanel, SettingsPanel, SubmitPanel,
} from './SheetPanels';
import StageProgress from './StageProgress';
import { findText } from './sheet';
import { UnitSwitch, useUnit } from './unit';
import './forecast.css';

const TABS = { BAU: 'BAU (chi thường xuyên)', NEW: 'NEW (khoản mới)' };
const VIEW_KEY = 'budget-columns';
const numberOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const readColumns = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(VIEW_KEY));
    if (Array.isArray(saved) && saved.length) return new Set(saved);
  } catch { /* lựa chọn cũ hỏng thì dùng mặc định */ }
  return new Set(VIEWS['Đầy đủ']);
};

// Menu thả xuống; chọn xong thì đóng.
function Menu({ label, children }) {
  return (
    <details className="sheet-menu" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
      <summary>{label}</summary>
      <div onClick={(e) => { if (e.target.closest('button')) e.currentTarget.parentElement.open = false; }}>{children}</div>
    </details>
  );
}

export default function ForecastView({ cycle, code, onBack, onChanged, onSwitch }) {
  const path = `/budget-cycles/${cycle.id}/forecast/${encodeURIComponent(code)}`;
  const { user } = useAuth();
  const unit = useUnit();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [divisions, setDivisions] = useState([]);
  const [people, setPeople] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [past, setPast] = useState([]);
  const [typing, setTyping] = useState({ tag: '', at: 0 });
  const [tab, setTab] = useState('BAU');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(null);
  const [ownPct, setBigPct] = useState(null);
  const [columns, setColumns] = useState(readColumns);
  const [picked, setPicked] = useState(() => new Set());
  const [panel, setPanel] = useState(null);
  const [fill, setFill] = useState('');
  const [actuals, setActuals] = useState(false);
  const [reasons, setReasons] = useState(null);
  const [numbers, setNumbers] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const closeNumbers = useCallback(() => setNumbers(null), []);
  const accept = useCallback((d) => {
    setData(d);
    setForm({
      costCenter: d.header?.costCenter || (d.costCenters.includes(d.division) ? d.division : d.costCenters[0] || ''),
      settings: d.settings, lines: d.lines, revision: d.revision,
    });
    setDirty(false);
    setPast([]);
    setRevision((n) => n + 1);
  }, []);
  const loadSide = useCallback(() => {
    api(`/budget-cycles/${cycle.id}/divisions`).then(setDivisions).catch((e) => setError(e.message));
    api(`/budget-cycles/${cycle.id}/people`).then(setPeople).catch(() => setPeople(null));
  }, [cycle.id]);
  // Vừa mở mà đang bị trả lại thì người lập thấy ngay các dòng cần sửa.
  useEffect(() => {
    api(path).then((d) => {
      accept(d);
      if (d.header?.decision === 'RETURNED' && d.role === 'preparer' && d.lines.some((l) => l.sheet?.fix && !l.sheet.fix.done)) setFilter('fix');
    }).catch((e) => setError(e.message));
  }, [path, accept]);
  useEffect(loadSide, [loadSide]);

  const planId = data?.planId;
  const loadFiles = useCallback(() => {
    if (!planId) { setAttachments([]); return; }
    api(`/budget-attachments?planId=${planId}`).then(setAttachments).catch((e) => setError(e.message));
  }, [planId]);
  useEffect(loadFiles, [loadFiles]);

  // Đóng tab hay tải lại trang khi còn thay đổi thì trình duyệt hỏi lại.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const leave = async (then) => {
    if (dirty && !await ask('Bỏ các thay đổi chưa lưu?')) return;
    then();
  };

  if (!data || !form) {
    return (
      <Modal title={`Kỳ ngân sách ${cycle.year} · ${code}`} wide onClose={onBack}>
        <div className="budget-screen">{error ? <div className="alert error">{error}</div> : <Skeleton />}</div>
      </Modal>
    );
  }

  const editable = Boolean(data.role);
  const approver = data.role === 'approver';
  const full = data.lastMonth >= 12;
  const current = divisions.find((d) => d.code === data.division);
  const bigPct = ownPct ?? data.variancePct;

  // File chứng từ theo mã, mỗi tên chỉ lấy bản mới nhất.
  const files = new Map();
  for (const f of attachments) {
    if (f.category !== 'EVIDENCE' || !f.costCode) continue;
    const list = files.get(f.costCode) || [];
    if (!list.some((x) => x.name === f.name)) files.set(f.costCode, [...list, f]);
  }

  // tag: gõ liên tục vào cùng một ô thì hoàn tác một lần.
  const change = (next, tag = '') => {
    if (!tag || tag !== typing.tag || Date.now() - typing.at > 2000) setPast([...past.slice(-29), form]);
    setTyping({ tag, at: Date.now() });
    setForm({ ...form, ...next });
    setDirty(true);
  };
  const undo = () => { setForm(past[past.length - 1]); setPast(past.slice(0, -1)); setTyping({ tag: '', at: 0 }); setDirty(true); };
  const setLines = (patches) => change({ lines: form.lines.map((l) => patches.get(keyOf(l)) || l) });
  const setSetting = (patch) => change({ settings: { ...form.settings, ...patch }, settingsChanged: true }, `settings:${Object.keys(patch).join()}`);
  const setLine = (key, patch) => change({ lines: form.lines.map((l) => (keyOf(l) === key ? { ...l, ...patch } : l)) }, `${key}:${Object.keys(patch).join()}`);

  const live = form.lines.filter((l) => !l.excluded);
  const removed = form.lines.filter((l) => l.excluded);
  const ctx = { bigPct, userId: user.id, files, names: nameCounts(live) };
  const shown = live.filter((l) => l.expenseType === tab && findText(search, l.costCode, l.name) && (!filter || FILTERS[filter][1](l, ctx)));
  const countOf = (name) => live.filter((l) => FILTERS[name][1](l, ctx)).length;
  const incomplete = live.filter((l) => l.missing?.length);
  const unfixed = live.filter((l) => l.sheet?.fix && !l.sheet.fix.done);
  const noProof = live.filter((l) => FILTERS.noproof[1](l, ctx)).map((l) => l.costCode);
  const total = live.reduce((s, l) => s + figures(l).amount, 0);
  const before = live.reduce((s, l) => s + figures(l).total, 0);
  const rank = (name) => { const at = data.mainItems.indexOf(name); return at < 0 ? data.mainItems.length : at; };
  const order = (items) => [...new Set(items)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'vi'));
  const free = data.codes.filter((c) => !live.some((l) => l.costCode === c.code));
  const panelLine = panel?.key && form.lines.find((l) => keyOf(l) === panel.key);
  const openPanel = (kind, line) => setPanel(line ? { kind, key: keyOf(line), codes: [line.costCode] } : { kind });

  const attempt = async (work, message) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await work();
      if (message) setMsg(message);
      onChanged();
      loadSide();
      return true;
    } catch (e) {
      if (e.code === 'CHANGE_REASON_REQUIRED') setReasons(e.details);
      else setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const reload = async () => accept(await api(path));

  const payload = (extra) => ({
    costCenter: form.costCenter,
    revision: form.revision,
    settings: form.settingsChanged ? {
      ratePct: Number(form.settings.ratePct) || 0,
      groupRates: Object.fromEntries(Object.entries(form.settings.groupRates).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])),
      months: Number(form.settings.months),
      spreadPct: Number(form.settings.spreadPct) || 0,
      outlookRatePct: numberOrNull(form.settings.outlookRatePct),
      required: form.settings.required,
    } : undefined,
    lines: form.lines.map((l) => ({
      costCode: l.costCode, expenseType: l.expenseType, method: l.method || null, months: l.months || null,
      ratePct: numberOrNull(l.ratePct), manualEstimate: numberOrNull(l.manualEstimate), override: numberOrNull(l.override),
      note: l.note || null, comment: l.comment || null, excluded: Boolean(l.excluded), sheet: l.sheet || {},
    })),
    ...extra,
  });
  const save = (extra) => attempt(async () => accept(await api(path, { method: 'PUT', body: payload(extra) })), 'Đã lưu và tính lại.');

  const generate = async () => {
    if (data.header && !await ask('Chuyển sang số thực chi mới nhất và tính lại? Các ô bạn đã nhập tay được giữ nguyên.')) return;
    await attempt(async () => accept(await api(`${path}/generate`, { method: 'POST', body: {} })), 'Đã tính forecast từ thực chi.');
  };

  // Bình luận và cờ cần sửa ghi ngay ở máy chủ, không đụng số đang sửa dở.
  const annotate = (method, url, body) => attempt(async () => {
    const next = await api(url, { method, body });
    const fresh = new Map(next.lines.map((l) => [keyOf(l), l]));
    const apply = (l) => {
      const saved = fresh.get(keyOf(l));
      return saved ? { ...l, threads: saved.threads, missing: saved.missing, sheet: { ...l.sheet, threads: saved.sheet?.threads, fix: saved.sheet?.fix } } : l;
    };
    setForm((now) => ({ ...now, lines: now.lines.map(apply) }));
    setData(next);
  });
  const lineRef = (l) => ({ costCode: l.costCode, expenseType: l.expenseType });

  const newLine = (found) => ({
    costCode: found.code, expenseType: tab, name: found.name, mainItem: found.mainItem, sheet: {}, group: found.code.split(/[_.]/)[0], actuals: Array(12).fill(0),
    method: null, months: null, ratePct: null, manualEstimate: null, override: null, note: '', comment: '', excluded: false,
    toDate: 0, estimate: 0, amount: 0, warnings: ['NO_ACTUAL'], added: true,
  });
  const add = (found) => {
    const line = newLine({ ...found, code: found.code });
    const old = form.lines.find((l) => keyOf(l) === keyOf(line));
    change({ lines: old ? form.lines.map((l) => (l === old ? { ...l, excluded: false } : l)) : [...form.lines, line] });
  };
  const create = (body) => attempt(async () => {
    const next = await api(`${path}/new-code`, { method: 'POST', body });
    accept(next);
    const line = newLine({ code: body.code, name: body.name, mainItem: body.budgetLevel });
    setForm((now) => (now.lines.some((l) => keyOf(l) === keyOf(line)) ? now : { ...now, lines: [...now.lines, line] }));
    setDirty(true);
  }, `Đã tạo mã ${body.code}. Nhập số rồi Lưu nháp.`);

  const remove = (l) => (l.added ? change({ lines: form.lines.filter((x) => x !== l) }) : setLine(keyOf(l), { excluded: true }));

  const upload = (codes, list) => {
    if (!list.length) return;
    if (!data.planId) { setError('Bấm Lưu nháp một lần rồi mới đính kèm được.'); return; }
    void attempt(async () => {
      const encoded = await encodeFiles(list);
      for (const costCode of codes) await api('/budget-attachments', { method: 'POST', body: { category: 'EVIDENCE', planId: data.planId, costCode, files: encoded } });
      loadFiles();
    }, `Đã đính kèm ${list.length} tệp cho ${codes.join(', ')}.`);
  };
  const removeFile = async (f) => {
    if (!await ask(`Gỡ tệp ${f.name}?`)) return;
    await attempt(async () => { await api(`/budget-attachments/${f.id}`, { method: 'DELETE' }); loadFiles(); }, 'Đã gỡ tệp.');
  };

  const submit = (codes) => attempt(async () => {
    await api(`/budget-cycles/${cycle.id}/publish`, { method: 'POST', body: { divisions: codes } });
    setPanel(null);
    await reload();
  }, 'Đã trình.');
  const release = () => attempt(async () => {
    await api(`/budget-cycles/${cycle.id}/publish/approve`, { method: 'POST', body: { divisions: [data.division] } });
    setPanel(null);
    await reload();
  }, `Đã phát hành ngân sách ${data.division}.`);
  const decide = async (decision) => {
    const reason = await askText(decision === 'RETURNED' ? `Lý do trả lại ${data.division}` : `Lý do loại ${data.division} khỏi đợt phát hành này`);
    if (reason === null) return;
    await attempt(async () => {
      await api(`/budget-cycles/${cycle.id}/publish/decide`, { method: 'POST', body: { division: data.division, decision, reason } });
      await reload();
    }, decision === 'RETURNED' ? 'Đã trả lại cho người trình.' : 'Đã loại Phòng ban khỏi đợt phát hành này.');
  };
  const withdraw = async () => {
    if (!await ask('Rút lại yêu cầu phát hành?')) return;
    await attempt(async () => { await api(`/budget-cycles/${cycle.id}/publish/reject`, { method: 'POST', body: {} }); await reload(); }, 'Đã rút lại yêu cầu phát hành.');
  };

  const jump = (l) => {
    setTab(l.expenseType);
    setFilter(null);
    setSearch('');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const row = document.querySelector(`tr[data-code="${keyOf(l)}"]`);
      row?.scrollIntoView({ block: 'center' });
      row?.querySelector('textarea.need, input.need')?.focus();
    }));
  };
  const pickRow = (key, on) => { const next = new Set(picked); if (on) next.add(key); else next.delete(key); setPicked(next); };
  const pickedLines = live.filter((l) => picked.has(keyOf(l)));
  const fillNote = () => { setLines(new Map(pickedLines.map((l) => [keyOf(l), { ...l, note: fill }]))); setFill(''); };
  const chooseColumns = (next) => { setColumns(next); localStorage.setItem(VIEW_KEY, JSON.stringify([...next])); };
  const viewName = Object.keys(VIEWS).find((name) => VIEWS[name].length === columns.size && VIEWS[name].every((id) => columns.has(id)));

  const rate = (v) => (1 + Number(v || 0) / 100).toLocaleString('vi-VN', { maximumFractionDigits: 4 });
  const outlookRate = form.settings.outlookRatePct === null || form.settings.outlookRatePct === '' ? form.settings.ratePct : form.settings.outlookRatePct;
  const formulas = {
    f27: `= Y${data.year - 1} × ${rate(form.settings.ratePct)}`,
    o1: `= Y${data.year} × ${rate(outlookRate)}`,
    o2: `= Y${data.year + 1} × ${rate(outlookRate)}`,
    o3: `= Y${data.year + 2} × ${rate(outlookRate)}`,
  };

  const deadline = cycle.deadlines?.departmentSubmit ? new Date(cycle.deadlines.departmentSubmit).toLocaleDateString('vi-VN') : '-';
  const holders = (data.pending ? people?.approvers : people?.preparers)?.map((p) => p.name).join(', ');
  const step = data.released ? 'Đã phát hành' : data.pending ? 'Bước 2: FAD duyệt phát hành' : 'Bước 1: FAD lập';
  const lockWhy = editable ? '' : data.block || 'Bảng đang khóa.';
  const submitWhy = busy ? 'Đang xử lý.' : lockWhy || (dirty ? 'Lưu nháp trước khi trình.' : incomplete.length ? 'Điền đủ ô đỏ trước.' : unfixed.length ? 'Còn dòng cần sửa chưa tích "Đã sửa".' : '');
  const dirtyWhy = busy ? 'Đang xử lý.' : dirty ? 'Lưu hoặc bỏ thay đổi trước.' : '';
  const saveWhy = busy ? 'Đang xử lý.' : lockWhy || (!dirty ? 'Chưa có thay đổi.' : '');
  const cards = approver || data.pending ? ['big', 'fresh', 'manual', 'edited', 'changed', 'fix', 'noproof'] : [];

  const request = cycle.publishRequest;
  const stateOf = (d) => {
    if (d.planId && !d.fadDraft) return 'Đã phát hành';
    if (request?.divisions.includes(d.code)) return 'Chờ duyệt';
    if (d.forecast?.decision === 'RETURNED') return 'Bị trả lại';
    if (d.forecast?.decision === 'REJECTED') return 'Đã loại';
    return d.forecast ? 'Đang lập' : 'Chưa lập';
  };

  const side = () => {
    if (!panel) return null;
    const close = () => setPanel(null);
    const wrap = (title, body, size) => <Panel key={panel.kind} title={title} size={size} onClose={close}>{body}</Panel>;
    const line = panelLine;
    const onLine = (patch) => setLine(panel.key, patch);
    if (panel.kind === 'calc' && line) {
      return wrap(`${line.costCode} ${line.name || ''}`, <CalcPanel line={line} year={data.year} lastMonth={data.lastMonth} settings={form.settings} editable={editable} unit={unit}
        onChange={onLine} onItems={() => openPanel('items', line)} />);
    }
    if (panel.kind === 'items' && line) return wrap(`Chi tiết ${line.costCode} ${line.name || ''}`, <ItemsPanel line={line} editable={editable} unit={unit} onChange={onLine} />, 'xwide');
    if (panel.kind === 'evidence') {
      const title = panel.codes.length === 1 ? `Chứng từ ${panel.codes[0]}` : `Đính kèm cho ${panel.codes.length} dòng`;
      return wrap(title, <EvidencePanel codes={panel.codes} name={line?.name || ''} files={files} editable={editable} planId={data.planId} userName={user.fullName}
        onUpload={upload} onRemove={(f) => void removeFile(f)} onError={setError} />);
    }
    if (panel.kind === 'settings') {
      return wrap('Cách tính chung', <SettingsPanel settings={form.settings} groups={order(live.map(groupOf))} divisions={data.costCenters} costCenter={form.costCenter}
        variancePct={data.variancePct} editable={editable} onSetting={setSetting} onCostCenter={(costCenter) => change({ costCenter })} />);
    }
    if (panel.kind === 'columns') return wrap('Chọn cột hiển thị', <ColumnsPanel shown={columns} year={data.year} lastMonth={data.lastMonth} onChange={chooseColumns} />);
    if (panel.kind === 'add') {
      return wrap(`Thêm mã vào tab ${tab}`, <AddPanel tab={tab} free={free} division={data.division} editable={editable} dirty={dirty} onAdd={add} onCreate={create} />);
    }
    if (panel.kind === 'overview') {
      return wrap('Tổng quan phòng ban', <OverviewPanel divisions={divisions} current={data.division} unit={unit} deadline={deadline} stateOf={stateOf}
        onSwitch={(next) => void leave(() => onSwitch(next))} />, 'wide');
    }
    if (panel.kind === 'history') return wrap('Lịch sử trình, sửa', <HistoryPanel history={data.history} unit={unit} />);
    if (panel.kind === 'submit') {
      return wrap('Trình duyệt phát hành', <SubmitPanel divisions={divisions} current={data.division} ready={ready} approvers={(people?.approvers || []).map((p) => p.name)}
        noProof={noProof} busy={busy} onSubmit={(codes) => void submit(codes)} />);
    }
    if (panel.kind === 'release') {
      return wrap(`Phát hành ngân sách ${data.division}`, <ReleasePanel lines={live} unit={unit} year={data.year} summary={current} userId={user.id} noProof={noProof} busy={busy} onConfirm={() => void release()} />);
    }
    return null;
  };

  return (
    <Modal title={`Kỳ ngân sách ${data.year} · ${step} · Hạn: ${deadline} · Đang giữ: ${holders || '-'}`} wide onClose={() => void leave(onBack)}>
      <div className="budget-screen">
        <StageProgress year={data.year} division={data.division} refreshKey={revision} />
        <Alerts error={error} msg={msg} />
        {data.header?.decision && (
          <div className="alert error">
            <span>{`${data.header.decision === 'RETURNED' ? 'Đã trả lại' : 'Đã loại khỏi đợt'} bởi ${data.header.decidedBy}: ${data.header.decisionReason}`}</span>
            {unfixed.length > 0 && <b>{`Còn ${unfixed.length} dòng cần sửa.`}</b>}
            {countOf('fix') > 0 && <button type="button" className="outline" onClick={() => setFilter(filter === 'fix' ? null : 'fix')}>{filter === 'fix' ? 'Xem tất cả' : 'Chỉ xem dòng cần sửa'}</button>}
          </div>
        )}
        {data.block && (
          <div className="alert warn">
            <span>{data.block}</span>
            {data.released && data.planId && <PlanLink to={`/plans/${data.planId}`}>Mở phiếu</PlanLink>}
            {data.pending && !approver && !data.released && <button type="button" className="outline" disabled={busy} data-why="Đang xử lý." onClick={() => void withdraw()}>Rút lại</button>}
          </div>
        )}
        {data.stale && <div className="alert warn">Có thực chi mới hoặc cách tính chung đã đổi. Số đang hiện chưa cập nhật, chọn Cách tính rồi Tính lại từ thực chi.</div>}

        {data.pending && request && (
          <div className="alert warn">{`${request.byName} trình ngày ${new Date(request.at).toLocaleString('vi-VN')}. Đang chờ duyệt: ${request.divisions.join(', ')}.`}</div>
        )}

        <div className="budget-bar">
          <label>Phòng ban
            <select value={data.division} onChange={(e) => { const next = e.target.value; void leave(() => onSwitch(next)); }}>
              {!divisions.length && <option value={data.division}>{data.division}</option>}
              {divisions.map((d) => <option key={d.code} value={d.code}>{`${d.code}: ${stateOf(d)}`}</option>)}
            </select>
          </label>
          <button type="button" className="outline" onClick={() => openPanel('overview')}>Tổng quan phòng ban</button>
          <span className="muted">{data.lastMonth ? `Số liệu: thực chi ${data.lastMonth} tháng ${data.year - 1}` : `Chưa có thực chi ${data.year - 1}`}</span>
          <button type="button" className="outline" onClick={() => setActuals(true)}>{approver ? 'Xem tệp thực chi' : 'Xem và nạp tệp'}</button>
          <span className="spacer" />
          <UnitSwitch />
        </div>

        {cards.length > 0 && (
          <div className="budget-cards">
            <div><small>{`Tổng Y${data.year}`}</small><b title={money(total)}>{unit.show(total)}</b></div>
            <div><small>{`So với ${data.year - 1}`}</small><b>{before > 0 ? `${(((total - before) / before) * 100).toFixed(1)}%` : '-'}</b></div>
            {cards.map((name) => (
              <button key={name} type="button" className={filter === name ? 'on' : ''} aria-pressed={filter === name} onClick={() => setFilter(filter === name ? null : name)}>
                <small>{name === 'big' ? `Tăng, giảm trên ${bigPct}%` : FILTERS[name][0]}</small><b>{countOf(name)}</b>
              </button>
            ))}
          </div>
        )}

        <div className="budget-tabbar">
          <div role="tablist" aria-label="Loại chi">
            {Object.entries(TABS).map(([id, name]) => {
              const own = live.filter((l) => l.expenseType === id);
              const left = incomplete.filter((l) => l.expenseType === id).length;
              return (
                <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'ptab on' : 'ptab'} onClick={() => setTab(id)}>
                  {`${name} · ${own.length} mã`}{left > 0 && <em>{`thiếu ${left}`}</em>}
                </button>
              );
            })}
          </div>
          <div className="budget-tools">
            <input type="search" aria-label="Tìm mã, tên khoản" placeholder="Tìm mã, tên khoản" value={search} onChange={(e) => setSearch(e.target.value)} />
            {picked.size > 0 && (
              <>
                <b>{`Đã chọn ${picked.size} dòng`}</b>
                {editable && <input aria-label="Yếu tố cấu thành cho các dòng đã chọn" placeholder="Yếu tố cấu thành cho các dòng đã chọn" maxLength={2000} value={fill} onChange={(e) => setFill(e.target.value)} />}
                {editable && <button type="button" disabled={!fill.trim()} data-why="Nhập nội dung trước." onClick={fillNote}>Điền hàng loạt</button>}
                {editable && <button type="button" className="outline" onClick={() => setPanel({ kind: 'evidence', codes: pickedLines.map((l) => l.costCode) })}>Đính kèm</button>}
                <button type="button" className="outline" onClick={() => setPicked(new Set())}>Bỏ chọn</button>
              </>
            )}
            <button type="button" className="outline" disabled={!editable} data-why={lockWhy} onClick={() => openPanel('add')}>Thêm mã</button>
            <button type="button" className="outline" disabled={!past.length} data-why="Chưa có thay đổi nào để hoàn tác." onClick={undo}>Hoàn tác</button>
            <Menu label="Cách tính">
              <button type="button" disabled={!editable || dirty || !data.lastMonth} data-why={lockWhy || (dirty ? 'Lưu hoặc bỏ thay đổi trước.' : 'Chưa có thực chi.')} onClick={() => void generate()}>Tính lại từ thực chi</button>
              <button type="button" onClick={() => openPanel('settings')}>Tỷ lệ tăng giá, ô bắt buộc</button>
            </Menu>
            <Menu label={`Hiển thị${viewName && viewName !== 'Đầy đủ' ? `: ${viewName}` : ''}${filter ? ' (đang lọc)' : ''}`}>
              {Object.keys(VIEWS).map((name) => <button key={name} type="button" className={name === viewName ? 'on' : ''} onClick={() => chooseColumns(new Set(VIEWS[name]))}>{name}</button>)}
              <button type="button" onClick={() => openPanel('columns')}>Chọn từng cột</button>
              <hr />
              <label><input type="checkbox" checked={filter === 'big'} onChange={(e) => setFilter(e.target.checked ? 'big' : null)} /> Chỉ xem dòng tăng, giảm trên
                <input type="number" min="0" aria-label="Ngưỡng phần trăm" value={bigPct} onChange={(e) => setBigPct(Number(e.target.value) || 0)} />%
              </label>
            </Menu>
            <Menu label="Khác">
              <button type="button" onClick={() => setNumbers({})}>Lịch sử sửa số</button>
              <button type="button" onClick={() => openPanel('history')}>Lịch sử trình, trả lại</button>
              <button type="button" disabled={!data.header} data-why="Chưa lưu bảng lần nào." onClick={() => void saveFile(`${path}/xlsx`).catch((e) => setError(e.message))}>Tải Excel</button>
              {!full && <button type="button" onClick={() => openPanel('settings')}>Cách ước tháng còn lại</button>}
            </Menu>
          </div>
        </div>

        <div className="budget-main">
          <ForecastSheet lines={shown} all={live} tab={tab} year={data.year} lastMonth={data.lastMonth} columns={columns} formulas={formulas} editable={editable} role={data.role}
            userId={user.id} canComment={!data.released} required={form.settings.required} unit={unit} order={order} files={files} bigPct={bigPct} picked={picked} onPick={pickRow}
            current={panel?.key} onHistory={(l) => setNumbers({ costCode: l.costCode, expenseType: l.expenseType })} searching={Boolean(search.trim() || filter)} onLine={setLine} onLines={setLines} onRemove={remove} onPanel={openPanel} onFiles={upload} divisionName={data.division}
            onComment={(method, l, body) => annotate(method, `${path}/comment`, { ...lineRef(l), ...body })}
            onFix={(l, action) => void annotate('POST', `${path}/fix`, { ...lineRef(l), action })}
            empty={data.lastMonth > 0 && editable ? 'Chưa có dòng nào. Chọn Cách tính rồi Tính lại từ thực chi.' : 'Chưa có dòng nào. Bấm Thêm mã.'} />
          {side()}
        </div>

        <div className="budget-foot">
          {incomplete.length > 0 ? (
            <>
              <span className="bad">{`Còn ${incomplete.length} mã chưa điền đủ:`}</span>
              {incomplete.slice(0, 12).map((l) => <button key={keyOf(l)} type="button" className="outline" onClick={() => jump(l)}>{l.costCode}</button>)}
            </>
          ) : <span>Đã điền đủ.</span>}
          {removed.length > 0 && (
            <>
              <span className="muted">Đã bỏ:</span>
              {removed.map((l) => <button key={keyOf(l)} type="button" className="outline" disabled={!editable} data-why={lockWhy} onClick={() => setLine(keyOf(l), { excluded: false })}>{`Khôi phục ${l.costCode}`}</button>)}
            </>
          )}
          {countOf('odd') > 0 && <button type="button" className="outline" onClick={() => setFilter(filter === 'odd' ? null : 'odd')}>{filter === 'odd' ? 'Xem tất cả' : `Nhắc: ${countOf('odd')} dòng số bất thường`}</button>}
          <span className="spacer" />
          <span className="muted hint">{`Ctrl + bấm vào dòng để tính tổng. Số xanh đậm: nhập tay. Ô ${data.year} tô vàng: tăng, giảm trên ${bigPct}%. Dán từ Excel: Ctrl+V vào ô đầu tiên.`}{approver ? ' Gạch xanh dương: bạn đã sửa. Gạch xanh lá: đổi so với lần trước.' : ''}</span>
          <button type="button" className={approver ? 'outline' : ''} disabled={Boolean(saveWhy)} data-why={saveWhy} onClick={() => void save()}>{approver ? 'Lưu chỉnh sửa' : 'Lưu nháp'}</button>
          {data.role === 'preparer' && <button type="button" disabled={Boolean(submitWhy)} data-why={submitWhy} onClick={() => openPanel('submit')}>Trình duyệt phát hành</button>}
          {approver && (
            <>
              <button type="button" className="danger" disabled={Boolean(dirtyWhy)} data-why={dirtyWhy} onClick={() => void decide('REJECTED')}>Loại Phòng ban</button>
              <button type="button" className="outline" disabled={Boolean(dirtyWhy)} data-why={dirtyWhy} onClick={() => void decide('RETURNED')}>Trả lại</button>
              <button type="button" disabled={Boolean(dirtyWhy)} data-why={dirtyWhy} onClick={() => openPanel('release')}>Phát hành</button>
            </>
          )}
        </div>

        {actuals && (
          <Modal title="Thực chi theo tháng" wide onClose={() => setActuals(false)}>
            <ActualsPanel initialYear={data.year - 1} onImported={() => {
              loadSide();
              if (dirty) setMsg('Đã nạp tệp. Số đang sửa dở được giữ: lưu xong thì chọn Cách tính rồi Tính lại từ thực chi.');
              else void reload();
            }} />
          </Modal>
        )}
        {numbers && <HistoryDrawer year={data.year} division={data.division} costCode={numbers.costCode} expenseType={numbers.expenseType} refreshKey={revision} onClose={closeNumbers} />}
        {reasons && <ReasonModal details={reasons} onDone={(list) => { setReasons(null); if (list) void save({ reasons: list }); }} />}
      </div>
    </Modal>
  );
}
