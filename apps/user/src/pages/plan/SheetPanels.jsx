// Khung bên phải của bảng lập ngân sách: mỗi việc phụ mở ở đây, bảng vẫn đứng yên bên trái.
import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { Icon } from '../../icons';
import { dateTime, fileSize, saveFile } from '../../review';
import { allColumns, bandTitle, figures } from './columns';
import LineItems from './LineItems';

const ACCEPT = '.pdf,.xlsx,.docx,.msg,.jpg,.jpeg,.png';
const METHODS = [['AVERAGE', 'Bình quân tháng'], ['NONE', 'Không phát sinh thêm'], ['MANUAL', 'Nhập tay']];
const WARNINGS = {
  ONE_OFF: 'Có thể là khoản trả một lần hoặc theo đợt nên không bình quân. Kiểm tra và nhập số nếu còn phát sinh.',
  NO_ACTUAL: 'Chưa có thực chi.',
  FEW_MONTHS: 'Ít tháng số liệu, số ước chưa chắc.',
  VOLATILE: 'Chi các tháng chênh nhau nhiều, số ước chưa chắc.',
};
const ACTIONS = { FORECAST_GENERATE: 'Tính từ thực chi', FORECAST_UPDATE: 'Sửa số', FORECAST_RETURN: 'Trả lại', FORECAST_REJECT: 'Loại Phòng ban' };
const blank = (v) => (v === null || v === undefined ? '' : v);
const numberOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

export function Panel({ title, size, onClose, children }) {
  return (
    <aside className={size ? `budget-side ${size}` : 'budget-side'} aria-label={title}>
      <h3><span>{title}</span><button type="button" className="outline" onClick={onClose}>Đóng</button></h3>
      {children}
    </aside>
  );
}

export function CalcPanel({ line, year, lastMonth, settings, editable, unit, onChange, onItems }) {
  const f = figures(line);
  const method = line.method || line.usedMethod || 'AVERAGE';
  const full = lastMonth >= 12;
  const pct = f.total > 0 ? `${(((f.amount - f.total) / f.total) * 100).toFixed(1)}%` : 'mới';
  return (
    <>
      {line.warnings?.map((w) => <p key={w} className="warnline">{WARNINGS[w]}</p>)}
      <dl>
        <dt>{`Thực chi ${lastMonth} tháng`}</dt><dd>{unit.show(f.toDate)}</dd>
        {!full && <><dt>{`Ước ${12 - lastMonth} tháng còn lại`}</dt><dd>{unit.show(f.forecast)}</dd></>}
        <dt>{`Cả năm ${year - 1}`}</dt><dd>{unit.show(f.total)}</dd>
        <dt>{`Số ${year}`}</dt><dd>{unit.show(f.amount)}</dd>
        <dt>{`So với ${year - 1}`}</dt><dd>{pct}</dd>
      </dl>
      {!full && (
        <label>Cách ước<select value={method} disabled={!editable} onChange={(e) => onChange({ method: e.target.value })}>
          {METHODS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
        </select></label>
      )}
      {!full && method === 'AVERAGE' && (
        <label>Bình quân mấy tháng gần nhất<select value={line.months || ''} disabled={!editable} onChange={(e) => onChange({ months: numberOrNull(e.target.value) })}>
          <option value="">{`Theo chung (${settings.months} tháng)`}</option>
          {[1, 2, 3].map((n) => <option key={n} value={n}>{`${n} tháng`}</option>)}
        </select></label>
      )}
      <label>Tỷ lệ tăng giá của dòng (%)<input type="number" step="0.5" placeholder={`${blank(line.usedRate)}`} value={blank(line.ratePct)} disabled={!editable} onChange={(e) => onChange({ ratePct: e.target.value })} /></label>
      <div className="row">
        <button type="button" className="outline" onClick={onItems}>{line.sheet?.items?.length ? 'Xem dòng chi tiết' : 'Tách thành dòng chi tiết'}</button>
        {editable && !line.sheet?.items?.length && line.override !== null && line.override !== undefined && (
          <button type="button" className="outline" onClick={() => onChange({ override: null })}>Bỏ số nhập tay, dùng số tự tính</button>
        )}
      </div>
      <h4>{`Thực chi ${year - 1} theo tháng`}</h4>
      <dl>{line.actuals.map((n, i) => <FragmentRow key={i} label={`T${i + 1}`} value={i < lastMonth ? unit.show(n) : '-'} />)}</dl>
      <small className="muted">{line.editedBy ? `Sửa bởi ${line.editedBy}, ${dateTime(line.editedAt)}` : line.added ? 'Mã mới thêm, chưa lưu' : 'Hệ thống tự tính'}</small>
    </>
  );
}
const FragmentRow = ({ label, value }) => <><dt>{label}</dt><dd>{value}</dd></>;

export function ItemsPanel({ line, editable, unit, onChange }) {
  return <LineItems line={line} editable={editable} unit={unit} onChange={(items) => onChange({ sheet: { ...line.sheet, items }, ...(items.length ? {} : { override: figures(line).amount }) })} />;
}

export function SettingsPanel({ settings, groups, divisions, costCenter, variancePct, editable, onSetting, onCostCenter }) {
  const toggle = (field, on) => onSetting({ required: on ? [...settings.required, field] : settings.required.filter((x) => x !== field) });
  return (
    <>
      <p className="warnline">Cách tính ở đây dùng cho mọi Phòng ban của kỳ.</p>
      <label>Tỷ lệ tăng chung (%)<input type="number" step="0.5" value={settings.ratePct} disabled={!editable} onChange={(e) => onSetting({ ratePct: e.target.value })} /></label>
      {groups.map((g) => (
        <label key={g}>{`Tăng giá Main Item ${g} (%)`}<input type="number" step="0.5" placeholder={`${settings.ratePct}`} disabled={!editable}
          value={blank(settings.groupRates[g])} onChange={(e) => onSetting({ groupRates: { ...settings.groupRates, [g]: e.target.value } })} /></label>
      ))}
      <label>Tăng mỗi năm của định hướng (%)<input type="number" step="0.5" placeholder={`${settings.ratePct}`} value={blank(settings.outlookRatePct)} disabled={!editable} onChange={(e) => onSetting({ outlookRatePct: e.target.value })} /></label>
      <label>Bình quân mấy tháng gần nhất<select value={settings.months} disabled={!editable} onChange={(e) => onSetting({ months: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
      <label>Cảnh báo khi tháng chênh quá (%)<input type="number" min="0" value={settings.spreadPct} disabled={!editable} onChange={(e) => onSetting({ spreadPct: e.target.value })} /></label>
      <label>Cost Center<select value={costCenter} disabled={!editable} onChange={(e) => onCostCenter(e.target.value)}>{divisions.map((c) => <option key={c}>{c}</option>)}</select></label>
      <b>Bắt buộc điền trước khi trình</b>
      {[['basis', 'Cơ sở ước tính'], ['factors', 'Yếu tố cấu thành (FAD)']].map(([field, name]) => (
        <label key={field} className="check"><input type="checkbox" checked={settings.required.includes(field)} disabled={!editable} onChange={(e) => toggle(field, e.target.checked)} /> {name}</label>
      ))}
      <p className="muted">{`Tỷ lệ của từng dòng được ưu tiên, sau đó đến Main Item, rồi tỷ lệ chung. Tăng quá ${variancePct}% hoặc mã mới phải giải trình.`}</p>
    </>
  );
}

export function ColumnsPanel({ shown, year, lastMonth, onChange }) {
  const cols = allColumns(year, lastMonth);
  const bands = [...new Set(cols.map((c) => c.band))];
  const toggle = (id, on) => { const next = new Set(shown); if (on) next.add(id); else next.delete(id); onChange(next); };
  return bands.map((band) => (
    <div key={band}>
      <b>{bandTitle(band, year)}</b>
      {cols.filter((c) => c.band === band).map((c) => (
        <label key={c.id} className="check"><input type="checkbox" checked={shown.has(c.id)} onChange={(e) => toggle(c.id, e.target.checked)} /> {c.title}</label>
      ))}
    </div>
  ));
}

export function AddPanel({ tab, free, division, editable, dirty, onAdd, onCreate }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', budgetLevel: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/catalog').then((d) => setItems((d.mainItems || []).filter((m) => m.active))).catch(() => setItems([])); }, []);
  const level = form.budgetLevel || items[0]?.name || '';
  const why = !editable ? 'Bảng đang khóa.' : dirty ? 'Lưu nháp trước khi tạo mã mới.' : !form.code.trim() || !form.name.trim() || !level ? 'Nhập mã, tên khoản chi và Main Item.' : '';
  const create = async () => {
    setBusy(true);
    if (await onCreate({ code: form.code.trim(), name: form.name.trim(), budgetLevel: level, expenseType: tab })) setForm({ code: '', name: '', budgetLevel: level });
    setBusy(false);
  };
  return (
    <>
      <b>Đã có trong danh mục</b>
      {free.length ? free.map((c) => (
        <p key={c.code}>
          <button type="button" className="outline" disabled={!editable} data-why="Bảng đang khóa." onClick={() => onAdd(c)}>Thêm</button> <b>{c.code}</b> {c.name}
          <small className="muted">{c.mainItem}</small>
        </p>
      )) : <p className="muted">Đã thêm hết mã của Phòng ban.</p>}
      <hr />
      <b>Chưa có trong danh mục: tạo mã mới</b>
      <label>Mã L8<input value={form.code} maxLength={50} onChange={(e) => setForm({ ...form, code: e.target.value })} /></label>
      <label>Tên khoản chi<input value={form.name} maxLength={500} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label>Main Item<select value={level} onChange={(e) => setForm({ ...form, budgetLevel: e.target.value })}>{items.map((m) => <option key={m.name}>{m.name}</option>)}</select></label>
      <p className="muted">{`Mã được ghi vào Danh mục mã chi phí, giao cho ${division}, dùng được ngay. Người quản trị danh mục được báo để rà và bổ sung sau.`}</p>
      <button type="button" disabled={Boolean(why) || busy} data-why={why || 'Đang xử lý.'} onClick={() => void create()}>Tạo mã và thêm vào bảng</button>
    </>
  );
}

// Chứng từ của một mã hoặc của nhiều mã đang chọn. Tải lại cùng tên tạo bản mới.
export function EvidencePanel({ codes, name, files, editable, planId, userName, onUpload, onRemove, onError }) {
  const picker = useRef(null);
  const list = codes.length === 1 ? files.get(codes[0]) || [] : [];
  const can = editable && planId;
  return (
    <>
      <p className="muted">{codes.length === 1 ? `${name}: bằng chứng cho yếu tố cấu thành chi phí.` : `Một hợp đồng hay báo giá dùng chung cho ${codes.join(', ')}.`}</p>
      {codes.length === 1 && !list.length && <p>Chưa có tệp.</p>}
      {list.map((f) => (
        <p key={f.id}>
          <button type="button" className="file-name" onClick={() => void saveFile(`/budget-attachments/${f.id}/download`).catch((e) => onError(e.message))}>
            {`${f.name}${f.version > 1 ? ` (bản ${f.version})` : ''}`}
          </button>
          <span className="muted">{`${f.uploadedByName}, ${dateTime(f.uploadedAt)}, ${fileSize(f.size)}`}</span>
          {editable && f.uploadedByName === userName && <button type="button" className="outline" onClick={() => onRemove(f)}>Gỡ</button>}
        </p>
      ))}
      {editable && !planId && <p className="warnline">Bấm Lưu nháp một lần rồi mới đính kèm được.</p>}
      {can && (
        <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onUpload(codes, [...e.dataTransfer.files]); }}>
          <span>Kéo tệp vào đây hoặc kéo thẳng vào dòng trên bảng.</span>
          <button type="button" className="outline" onClick={() => picker.current.click()}><Icon name="upload" size={16} /> Chọn tệp</button>
          <input ref={picker} type="file" multiple hidden accept={ACCEPT} onChange={(e) => { onUpload(codes, [...e.target.files]); e.target.value = ''; }} />
          <small className="muted">PDF, Excel, Word, ảnh, thư Outlook (.msg). Tối đa 25 MB mỗi tệp. Trùng tên tạo bản mới.</small>
        </div>
      )}
    </>
  );
}

export function OverviewPanel({ divisions, current, unit, deadline, stateOf, onSwitch }) {
  return (
    <table className="line-items">
      <thead><tr><th>Phòng ban</th><th>Trạng thái</th><th>Mã thiếu</th><th>Tổng forecast</th><th>Hạn</th></tr></thead>
      <tbody>
        {divisions.map((d) => (
          <tr key={d.code}>
            <td><button type="button" className="mini" disabled={d.code === current} data-why="Đang xem Phòng ban này." onClick={() => onSwitch(d.code)}>{d.code}</button></td>
            <td>{stateOf(d)}{d.forecast?.problem && <small className="muted">{d.forecast.problem}</small>}</td>
            <td className="n">{d.forecast ? d.forecast.missing : '-'}</td>
            <td className="n">{d.forecast ? unit.show(d.forecast.total) : '-'}</td>
            <td>{deadline}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function HistoryPanel({ history, unit }) {
  if (!history.length) return <p className="muted">Chưa có lần sửa nào.</p>;
  return (
    <ul className="forecast-history">
      {history.map((h, i) => (
        <li key={i}>
          <b>{ACTIONS[h.action]}</b> <span>{`${h.actorName || '-'}, ${dateTime(h.at)}`}</span>
          {h.detail?.reason && <small>{`Lý do: ${h.detail.reason}`}</small>}
          {h.detail?.changed?.map((x) => (
            <small key={x.costCode}>{x.excluded ? `${x.costCode}: bỏ` : x.before === null ? `${x.costCode}: thêm ${unit.show(x.after || 0)}` : `${x.costCode}: ${unit.show(x.before)} thành ${unit.show(x.after || 0)}`}</small>
          ))}
        </li>
      ))}
    </ul>
  );
}

// Trình: chọn các Phòng ban đã đủ điều kiện. Phát hành: xác nhận số và người nhận của Phòng ban đang xem.
export function SubmitPanel({ divisions, current, ready, approvers, noProof, onSubmit, busy }) {
  const [picked, setPicked] = useState([current]);
  const chosen = divisions.filter((d) => picked.includes(d.code) && ready(d));
  return (
    <>
      {divisions.filter((d) => !(d.planId && !d.fadDraft)).map((d) => (
        <label key={d.code} className="check">
          <input type="checkbox" checked={picked.includes(d.code) && ready(d)} disabled={!ready(d)}
            onChange={(e) => setPicked(e.target.checked ? [...picked, d.code] : picked.filter((x) => x !== d.code))} />
          {` ${d.code} - ${d.name}`} <span className="muted">{ready(d) ? 'đủ điều kiện' : d.forecast?.problem || 'chưa lập'}</span>
        </label>
      ))}
      {noProof.length > 0 && <p className="warnline">{`Nhắc (không chặn): ${noProof.join(', ')} tăng quá ngưỡng hoặc là khoản mới, chưa có chứng từ.`}</p>}
      <p className="muted">{`Người duyệt: ${approvers.join(', ') || '-'}`}</p>
      <button type="button" disabled={busy || !chosen.length} data-why="Chọn ít nhất một Phòng ban đã đủ điều kiện." onClick={() => onSubmit(chosen.map((d) => d.code))}>
        {chosen.length && chosen.every((d) => d.direct) ? 'Phát hành' : 'Trình'}
      </button>
    </>
  );
}

export function ReleasePanel({ lines, unit, year, summary, userId, noProof, onConfirm, busy }) {
  const live = lines.map(figures);
  const total = live.reduce((s, f) => s + f.amount, 0);
  const before = live.reduce((s, f) => s + f.total, 0);
  return (
    <>
      <dl>
        <dt>Số mã</dt><dd>{lines.length}</dd>
        <dt>{`Tổng Y${year}`}</dt><dd>{unit.show(total)}</dd>
        <dt>{`So với ${year - 1}`}</dt><dd>{before > 0 ? `${(((total - before) / before) * 100).toFixed(1)}%` : 'mới'}</dd>
        <dt>Mã bạn đã sửa</dt><dd>{lines.filter((l) => l.editedById === userId && l.changed?.length).length}</dd>
        <dt>Mã đánh dấu cần sửa</dt><dd>{lines.filter((l) => l.sheet?.fix && !l.sheet.fix.done).length}</dd>
      </dl>
      {noProof.length > 0 && <p className="warnline">{`Nhắc (không chặn): ${noProof.join(', ')} tăng quá ngưỡng hoặc là khoản mới, chưa có chứng từ.`}</p>}
      <b>Nhận thư kèm tệp tổng hợp:</b>
      <ul>{(summary?.receivers || []).map((n) => <li key={n}>{n}</li>)}</ul>
      <button type="button" disabled={busy} data-why="Đang xử lý." onClick={onConfirm}>Xác nhận phát hành</button>
    </>
  );
}
