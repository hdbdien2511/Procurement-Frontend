import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { ask } from '../dialog';
import { docLabel, useMeta, useSubmit } from '../review';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';
import RuleSuggestions from './review/RuleSuggestions';

export const LEVELS = { BLOCK: ['Chặn', 'REJECTED'], WARN: ['Cảnh báo', 'PENDING'], SUGGEST: ['Gợi ý', 'DRAFT'] };
const CHECKS = {
  MANUAL: 'Người rà soát tự đánh giá',
  REQUIRE: 'Báo khi thiếu từ khóa',
  FORBID: 'Báo khi có từ khóa',
  MAX_PERCENT: 'Báo khi tỷ lệ % vượt mức',
  CHANGE_TEXT: 'Báo khi sửa đoạn có từ khóa',
  CHANGE_MONEY: 'Báo khi đổi số tiền',
  CHANGE_PERCENT: 'Báo khi đổi tỷ lệ %',
  CHANGE_TIME: 'Báo khi đổi thời hạn, ngày tháng',
};
const NEEDS_KEYWORDS = ['REQUIRE', 'FORBID', 'MAX_PERCENT', 'CHANGE_TEXT'];
const EMPTY = { code: '', area: '', title: '', benefit: '', level: 'WARN', docTypes: [], contractKinds: [], checkType: 'MANUAL', keywords: '', threshold: null, active: true };

export const LevelBadge = ({ level }) => <span className={`badge ${LEVELS[level][1]}`}>{LEVELS[level][0]}</span>;

function EditModal({ rule, areas, meta, onClose, onDone }) {
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, rule[k]])));
  const { busy, error, submit } = useSubmit();
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const changing = form.checkType.startsWith('CHANGE_');
  const needs = NEEDS_KEYWORDS.includes(form.checkType);
  const percent = form.checkType === 'MAX_PERCENT';
  const ready = form.code.trim() && form.area.trim() && form.title.trim() && (!needs || form.keywords.trim()) && (!percent || String(form.threshold ?? '') !== '');
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      const body = { ...form, threshold: percent ? Number(form.threshold) : null };
      await api(rule.id ? `/review/rules/${rule.id}` : '/review/rules', { method: rule.id ? 'PUT' : 'POST', body });
      onDone();
    });
  };
  const toggle = (key, code) => setForm({ ...form, [key]: form[key].includes(code) ? form[key].filter((c) => c !== code) : [...form[key], code] });
  return (
    <Modal title={rule.id ? 'Sửa quy tắc' : 'Thêm quy tắc'} wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Mã<Req /></span><input required maxLength={20} value={form.code} onChange={set('code')} /></label>
        <label><span>Nhóm<Req /></span><input required maxLength={100} list="rule-areas" value={form.area} onChange={set('area')} /></label>
        <datalist id="rule-areas">{areas.map((a) => <option key={a} value={a} />)}</datalist>
        <label className="full"><span>Quy tắc<Req /></span><input required maxLength={250} value={form.title} onChange={set('title')} /></label>
        <label className="full">Lợi ích cho công ty<input maxLength={500} value={form.benefit} onChange={set('benefit')} /></label>
        <label>Mức độ
          <select value={form.level} onChange={set('level')}>
            {Object.entries(LEVELS).map(([code, [label]]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </label>
        <label>Cách kiểm
          <select value={form.checkType} onChange={set('checkType')}>
            {Object.entries(CHECKS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </label>
        {needs && <label className="full"><span>Từ khóa, cách nhau bằng dấu phẩy<Req /></span><input required maxLength={500} value={form.keywords} onChange={set('keywords')} /></label>}
        {percent && <label><span>Mức % tối đa<Req /></span><input type="number" min="0" max="1000" step="0.01" required value={form.threshold ?? ''} onChange={set('threshold')} /></label>}
        <label>Trạng thái
          <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
            <option value="1">Đang dùng</option>
            <option value="0">Ngừng dùng</option>
          </select>
        </label>
        {!changing && (
          <div className="full type-picks">
            <span>Áp cho (không chọn là mọi loại):</span>
            {meta?.docTypes.map((t) => <label key={t.code}><input type="checkbox" checked={form.docTypes.includes(t.code)} onChange={() => toggle('docTypes', t.code)} /> {t.label}</label>)}
          </div>
        )}
        {!changing && (
          <div className="full type-picks">
            <span>Loại hợp đồng (không chọn là mọi loại):</span>
            {meta?.contractKinds.map((k) => <label key={k.code}><input type="checkbox" checked={form.contractKinds.includes(k.code)} onChange={() => toggle('contractKinds', k.code)} /> {k.label}</label>)}
          </div>
        )}
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !ready} data-why="Nhập đủ các ô bắt buộc.">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ReviewRules() {
  const [rows, setRows] = useState([]);
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [saved, setSaved] = useState(0);
  const meta = useMeta(setError);
  const close = useCallback(() => setItem(null), []);

  const load = useCallback(() => {
    api('/review/rules').then(setRows).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const open = (rule) => { setMsg(''); setError(''); setItem(rule); };
  const remove = async (rule) => {
    if (!(await ask(`Xóa quy tắc ${rule.code}? Muốn tạm dừng thì chọn Sửa rồi Ngừng dùng.`))) return;
    setMsg('');
    setError('');
    try {
      await api(`/review/rules/${rule.id}`, { method: 'DELETE' });
      setMsg('Đã xóa quy tắc.');
      setSaved((n) => n + 1);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  // Đề xuất mở sẵn biểu mẫu, người điều phối đọc lại rồi mới lưu.
  const use = (s) => {
    if (s.type === 'NOISY') {
      const rule = rows.find((r) => r.code === s.code);
      if (rule) open(rule);
      return;
    }
    const next = rows.filter((r) => /^S\d+$/.test(r.code)).reduce((n, r) => Math.max(n, Number(r.code.slice(1))), 0) + 1;
    open({
      ...EMPTY, code: `S${next}`, area: 'Đề xuất từ rà soát', docTypes: ['HOP_DONG', 'PHU_LUC'], checkType: s.type, keywords: s.phrase,
      title: s.type === 'FORBID' ? `Có nội dung "${s.phrase}"` : `Thiếu nội dung "${s.phrase}"`,
    });
  };

  const types = (r) => (r.docTypes.length ? r.docTypes.map((c) => docLabel(meta, c)).join(', ') : 'Mọi loại');
  const kindLabel = (code) => meta?.contractKinds.find((k) => k.code === code)?.label || code;
  const scope = (r) => [types(r), r.contractKinds.map(kindLabel).join(', ')].filter(Boolean).join(' · ');
  const check = (r) => [CHECKS[r.checkType], r.checkType === 'MAX_PERCENT' ? `${r.threshold}%` : '', r.keywords].filter(Boolean).join(' · ');
  const columns = [
    { key: 'code', label: 'Mã' },
    { key: 'title', label: 'Quy tắc', value: (r) => r.title, render: (r) => <><b>{r.title}</b><br /><small className="muted">{[r.area, r.benefit].filter(Boolean).join(' · ')}</small></> },
    { key: 'level', label: 'Mức độ', value: (r) => LEVELS[r.level][0], render: (r) => <LevelBadge level={r.level} /> },
    { key: 'docTypes', label: 'Áp cho', value: scope },
    { key: 'checkType', label: 'Cách kiểm', value: check },
    {
      key: 'active',
      label: 'Trạng thái',
      value: (r) => (r.active ? 'Đang dùng' : 'Ngừng dùng'),
      render: (r) => <span className={`badge ${r.active ? 'ACTIVE' : 'CANCELLED'}`}>{r.active ? 'Đang dùng' : 'Ngừng dùng'}</span>,
    },
  ];

  return (
    <>
      <PageHead title="Quy tắc rà soát" note="Áp ngay cho hồ sơ; quy tắc chỉ cảnh báo, không khóa phê duyệt.">
        <button type="button" onClick={() => open(EMPTY)}>Thêm quy tắc</button>
      </PageHead>
      <Alerts error={error} msg={msg} />
      <RuleSuggestions version={saved} onUse={use} />
      <DataTable columns={columns} rows={rows} exportName="quy-tac-ra-soat" actions={(r) => (
        <>
          <button className="outline" onClick={() => open(r)}>Sửa</button>
          <button className="outline" onClick={() => remove(r)}>Xóa</button>
        </>
      )} />
      {item && (
        <EditModal
          rule={item}
          areas={[...new Set(rows.map((r) => r.area))]}
          meta={meta}
          onClose={close}
          onDone={() => { setItem(null); setMsg('Đã lưu quy tắc.'); setSaved((n) => n + 1); load(); }}
        />
      )}
    </>
  );
}
