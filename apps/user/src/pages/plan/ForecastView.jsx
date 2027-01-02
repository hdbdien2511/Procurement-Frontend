// Forecast ngân sách của một Phòng ban: FAD lập, người duyệt rà soát và chỉnh.
import { Fragment, useCallback, useEffect, useState } from 'react';
import { api, money } from '../../api';
import { ask, askText } from '../../dialog';
import { Icon } from '../../icons';
import { dateTime, saveFile } from '../../review';
import { Alerts, Modal, Skeleton } from '../../ui';
import PlanLink from './PlanLink';
import { UnitSwitch, useUnit } from './unit';
import './forecast.css';

const METHODS = [['AVERAGE', 'Bình quân tháng'], ['NONE', 'Không phát sinh thêm'], ['MANUAL', 'Nhập tay']];
const WARNINGS = {
  ONE_OFF: 'Có thể là khoản trả một lần hoặc theo đợt nên không bình quân. Kiểm tra và nhập số nếu còn phát sinh.',
  NO_ACTUAL: 'Chưa có thực chi.',
  FEW_MONTHS: 'Ít tháng số liệu, số ước chưa chắc.',
  VOLATILE: 'Chi các tháng chênh nhau nhiều, số ước chưa chắc.',
};
const ACTIONS = { FORECAST_GENERATE: 'Tính từ thực chi', FORECAST_UPDATE: 'Sửa số', FORECAST_RETURN: 'Trả lại', FORECAST_REJECT: 'Từ chối' };

const blank = (v) => (v === null || v === undefined ? '' : v);
const numberOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const signed = (n) => (n === null || n === undefined ? 'mới' : `${n > 0 ? '+' : ''}${n}%`);
const quarters = (amount) => {
  const each = Math.floor(amount / 12);
  return [each * 3, each * 3, each * 3, amount - each * 9];
};
const keyOf = (l) => `${l.costCode}|${l.expenseType}`;

// Mở đè lên màn đang đứng: đóng lại là về đúng chỗ cũ.
export default function ForecastView({ cycle, code, onBack, onPublish, onChanged }) {
  const path = `/budget-cycles/${cycle.id}/forecast/${encodeURIComponent(code)}`;
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const unit = useUnit();

  const accept = useCallback((d) => {
    setData(d);
    setForm({ costCenter: d.header?.costCenter || (d.costCenters.includes(d.division) ? d.division : d.costCenters[0] || ''), settings: d.settings, lines: d.lines });
    setDirty(false);
  }, []);
  useEffect(() => { api(path).then(accept).catch((e) => setError(e.message)); }, [path, accept]);

  const run = async (work, message) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      accept(await work());
      setMsg(message);
      onChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data || !form) {
    return (
      <Modal title={`Forecast ${cycle.year} - ${code}`} wide onClose={onBack}>
        <div className="forecast">{error ? <div className="alert error">{error}</div> : <Skeleton />}</div>
      </Modal>
    );
  }

  const editable = Boolean(data.role);
  // Đủ 12 tháng thực chi thì lấy luôn số thực chi, không ước.
  const full = data.lastMonth >= 12;
  const base = full ? `thực chi ${data.year - 1}` : `ước ${data.year - 1}`;
  const change = (next) => { setForm({ ...form, ...next }); setDirty(true); };
  const setSetting = (patch) => change({ settings: { ...form.settings, ...patch } });
  const setLine = (key, patch) => change({ lines: form.lines.map((l) => (keyOf(l) === key ? { ...l, ...patch } : l)) });

  const save = () => run(() => api(path, {
    method: 'PUT',
    body: {
      costCenter: form.costCenter,
      settings: {
        ratePct: Number(form.settings.ratePct) || 0,
        groupRates: Object.fromEntries(Object.entries(form.settings.groupRates).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])),
        months: Number(form.settings.months),
        spreadPct: Number(form.settings.spreadPct) || 0,
      },
      lines: form.lines.map((l) => ({
        costCode: l.costCode, expenseType: l.expenseType, method: l.method || null, months: l.months || null,
        ratePct: numberOrNull(l.ratePct), manualEstimate: numberOrNull(l.manualEstimate), override: numberOrNull(l.override),
        note: l.note || null, comment: l.comment || null, excluded: Boolean(l.excluded),
      })),
    },
  }), 'Đã lưu và tính lại.');

  const generate = async () => {
    if (data.header && !await ask('Chuyển sang số thực chi mới nhất và tính lại? Các ô bạn đã nhập tay được giữ nguyên.')) return;
    await run(() => api(`${path}/generate`, { method: 'POST', body: {} }), 'Đã tính forecast từ thực chi.');
  };

  const decide = async (decision) => {
    const reason = await askText(decision === 'RETURNED' ? `Lý do trả lại ${data.division}` : `Lý do từ chối ${data.division} khỏi đợt phát hành này`);
    if (reason === null) return;
    await run(async () => {
      await api(`/budget-cycles/${cycle.id}/publish/decide`, { method: 'POST', body: { division: data.division, decision, reason } });
      return api(path);
    }, decision === 'RETURNED' ? 'Đã trả lại cho người trình.' : 'Đã từ chối, loại khỏi đợt phát hành này.');
  };

  const leave = async () => {
    if (dirty && !await ask('Bỏ các thay đổi chưa lưu?')) return;
    onBack();
  };

  const add = () => {
    const found = data.codes.find((c) => c.code === adding);
    if (!found) return;
    const expenseType = found.expenseType || 'BAU';
    const line = {
      costCode: found.code, expenseType, name: found.name, group: found.code.split(/[_.]/)[0], actuals: Array(12).fill(0),
      method: null, months: null, ratePct: null, manualEstimate: null, override: null, note: '', comment: '', excluded: false,
      toDate: 0, estimate: 0, amount: 0, warnings: ['NO_ACTUAL'], added: true,
    };
    const old = form.lines.find((l) => keyOf(l) === keyOf(line));
    change({ lines: old ? form.lines.map((l) => (l === old ? { ...l, excluded: false } : l)) : [...form.lines, line] });
    setAdding('');
  };

  const remove = (l) => (l.added
    ? change({ lines: form.lines.filter((x) => x !== l) })
    : setLine(keyOf(l), { excluded: true }));

  const live = form.lines.filter((l) => !l.excluded);
  const removed = form.lines.filter((l) => l.excluded);
  const sum = (field) => live.reduce((s, l) => s + (l[field] || 0), 0);
  const toDate = sum('toDate');
  const estimate = sum('estimate');
  const amount = sum('amount');
  const missing = data.lines.filter((l) => l.needsNote && !l.note?.trim()).length;
  const groups = [...new Set(live.map((l) => l.group))].sort();
  const free = data.codes.filter((c) => !live.some((l) => l.costCode === c.code));
  const canAdd = editable && (data.header || data.lastMonth === 0);
  const blocked = busy ? 'Đang xử lý.' : !dirty ? 'Chưa có thay đổi.' : '';

  return (
    <Modal title={`Forecast ${data.year} - ${data.division}`} wide onClose={() => void leave()}>
    <div className="forecast">
      <div className="page-head">
        <div className="head-actions">
          {data.header && <button type="button" className="outline" onClick={() => void saveFile(`${path}/xlsx`).catch((e) => setError(e.message))}><Icon name="download" size={16} /> Tải Excel</button>}
          {editable && data.lastMonth > 0 && (
            <button type="button" className={data.header ? 'outline' : ''} disabled={busy || dirty} data-why="Lưu hoặc bỏ thay đổi trước." onClick={() => void generate()}>
              {data.header ? 'Tính lại từ thực chi' : 'Tính forecast từ thực chi'}
            </button>
          )}
          {data.role === 'approver' && (
            <>
              <button type="button" className="danger" disabled={busy || dirty} data-why="Lưu hoặc bỏ thay đổi trước." onClick={() => void decide('RETURNED')}>Trả lại</button>
              <button type="button" className="danger" disabled={busy || dirty} data-why="Lưu hoặc bỏ thay đổi trước." onClick={() => void decide('REJECTED')}>Từ chối</button>
              <button type="button" className="outline" disabled={dirty} data-why="Lưu hoặc bỏ thay đổi trước." onClick={onPublish}>Duyệt phát hành</button>
            </>
          )}
          {editable && <button type="button" disabled={Boolean(blocked)} data-why={blocked} onClick={() => void save()}>Lưu và tính lại</button>}
        </div>
      </div>
      <Alerts error={error} msg={msg} />
      {data.block && <div className="alert warn">{data.block}{data.released && data.planId && <> <PlanLink to={`/plans/${data.planId}`}>Mở phiếu</PlanLink></>}</div>}
      {data.header?.decision && <div className="alert error">{`${data.header.decision === 'RETURNED' ? 'Đã trả lại' : 'Đã từ chối'} bởi ${data.header.decidedBy}: ${data.header.decisionReason}`}</div>}
      {data.stale && <div className="alert warn">Có thực chi mới hoặc cách tính chung đã đổi. Số đang hiện chưa cập nhật, bấm Tính lại từ thực chi.</div>}
      {dirty && <div className="alert warn">Có thay đổi chưa lưu. Bấm Lưu và tính lại để cập nhật số.</div>}
      {data.lastMonth === 0 && <div className="alert warn">{`${data.division} chưa có thực chi năm ${data.year - 1}. Thêm mã rồi nhập số forecast và giải trình.`}</div>}

      <div className="forecast-unit"><UnitSwitch /><span className="muted">{`Số đang hiện theo ${unit.name}. Ô nhập số vẫn nhập bằng VND.`}</span></div>

      <div className="forecast-kpis">
        <div className="card"><small>{full ? `Thực chi ${data.year - 1}, đủ 12 tháng` : `Thực chi ${data.year - 1}, mới có ${data.lastMonth} tháng`}</small><b title={money(toDate)}>{unit.show(toDate)}</b></div>
        {!full && <div className="card"><small>{`Ước cả năm ${data.year - 1}`}</small><b title={money(estimate)}>{unit.show(estimate)}</b></div>}
        <div className="card"><small>{`Forecast ${data.year}`}</small><b title={money(amount)}>{unit.show(amount)}</b></div>
        <div className="card"><small>{`So với ${base}`}</small><b>{estimate > 0 ? signed(Math.round(((amount - estimate) / estimate) * 1000) / 10) : '-'}</b></div>
        <div className="card"><small>Thiếu giải trình</small><b className={missing ? 'bad' : ''}>{missing}</b></div>
      </div>

      <section className="card">
        <h3>Cách tính (áp dụng chung cho cả kỳ)</h3>
        <div className="forecast-settings">
          <label>Tăng giá chung (%)<input type="number" step="0.5" value={form.settings.ratePct} disabled={!editable} onChange={(e) => setSetting({ ratePct: e.target.value })} /></label>
          {!full && <label>Bình quân mấy tháng gần nhất<select value={form.settings.months} disabled={!editable} onChange={(e) => setSetting({ months: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>}
          {!full && <label>Cảnh báo khi tháng chênh quá (%)<input type="number" min="0" value={form.settings.spreadPct} disabled={!editable} onChange={(e) => setSetting({ spreadPct: e.target.value })} /></label>}
          <label>{`Cost Center của ${data.division}`}<select value={form.costCenter} disabled={!editable} onChange={(e) => change({ costCenter: e.target.value })}>{data.costCenters.map((c) => <option key={c}>{c}</option>)}</select></label>
          {groups.map((g) => (
            <label key={g}>{`Tăng giá nhóm ${g} (%)`}<input type="number" step="0.5" placeholder={`${form.settings.ratePct}`} disabled={!editable}
              value={blank(form.settings.groupRates[g])} onChange={(e) => setSetting({ groupRates: { ...form.settings.groupRates, [g]: e.target.value } })} /></label>
          ))}
        </div>
        <p className="muted">{`Tỷ lệ của từng dòng được ưu tiên, sau đó đến nhóm mã, rồi tỷ lệ chung. Khoản trả một lần không tự cộng tăng giá. Tăng quá ${data.variancePct}% hoặc mã mới phải giải trình.`}</p>
      </section>

      <section className="card">
        <h3>Chi tiết theo mã chi phí</h3>
        {!live.length && <p className="muted">{data.lastMonth > 0 ? 'Chưa có dòng nào. Bấm Tính forecast từ thực chi.' : 'Chưa có dòng nào. Thêm mã bên dưới.'}</p>}
        {live.length > 0 && (
          <div className="table-scroll">
            <table className="forecast-table">
              <thead>
                <tr>
                  <th>Mã chi phí</th><th>{full ? `Thực chi ${data.year - 1}` : `Ước cả năm ${data.year - 1}`}</th><th>Tăng giá %</th><th>{`Forecast ${data.year}`}</th><th>Giải trình và góp ý</th><th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {live.map((l) => {
                  const key = keyOf(l);
                  const method = l.method || l.usedMethod || 'AVERAGE';
                  return (
                    <Fragment key={key}>
                      <tr>
                        <td>
                          <b>{l.costCode}</b> <span className="badge DRAFT">{l.expenseType}</span>
                          {l.name && <small>{l.name}</small>}
                          {l.warnings?.map((w) => <small key={w} className="forecast-warn"><Icon name="alert" size={16} /> {WARNINGS[w]}</small>)}
                          <small>{l.editedBy ? `Sửa bởi ${l.editedBy}, ${dateTime(l.editedAt)}` : l.added ? 'Mã mới thêm, chưa lưu' : 'Hệ thống tự tính'}</small>
                        </td>
                        <td>
                          <strong className="forecast-num">{unit.show(l.estimate)}</strong>
                          {!full && <small>{`Đã chi ${unit.show(l.toDate)}`}</small>}
                          {(!full || l.method === 'MANUAL') && <select aria-label="Cách ước" value={method} disabled={!editable} onChange={(e) => setLine(key, { method: e.target.value })}>
                            {METHODS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
                          </select>}
                          {!full && method === 'AVERAGE' && (
                            <select aria-label="Số tháng bình quân" value={l.months || ''} disabled={!editable} onChange={(e) => setLine(key, { months: numberOrNull(e.target.value) })}>
                              <option value="">{`Theo chung (${form.settings.months} tháng)`}</option>
                              {[1, 2, 3].map((n) => <option key={n} value={n}>{`${n} tháng gần nhất`}</option>)}
                            </select>
                          )}
                          {method === 'MANUAL' && <input type="number" min="0" aria-label="Ước cả năm nhập tay" value={blank(l.manualEstimate)} disabled={!editable} onChange={(e) => setLine(key, { manualEstimate: e.target.value })} />}
                        </td>
                        <td><input type="number" step="0.5" aria-label="Tỷ lệ tăng giá của dòng" placeholder={`${blank(l.usedRate)}`} value={blank(l.ratePct)} disabled={!editable} onChange={(e) => setLine(key, { ratePct: e.target.value })} /></td>
                        <td>
                          <strong className="forecast-num">{unit.show(l.amount)}</strong>
                          {!l.added && <small className={l.needsNote ? 'forecast-warn' : ''}>{`${signed(l.changePct)} so với ${base}`}</small>}
                          <input type="number" min="0" aria-label="Nhập số forecast" placeholder="Nhập số khác số tự tính" value={blank(l.override)} disabled={!editable} onChange={(e) => setLine(key, { override: e.target.value })} />
                        </td>
                        <td>
                          <textarea rows={2} maxLength={2000} aria-label="Giải trình" placeholder={l.needsNote ? 'Bắt buộc: vì sao tăng hoặc mã mới' : 'Giải trình'} className={l.needsNote && !l.note?.trim() ? 'forecast-missing' : ''} value={l.note || ''} disabled={!editable} onChange={(e) => setLine(key, { note: e.target.value })} />
                          <input maxLength={2000} aria-label="Góp ý" placeholder="Góp ý giữa người lập và người duyệt" value={l.comment || ''} disabled={!editable} onChange={(e) => setLine(key, { comment: e.target.value })} />
                        </td>
                        <td className="row-actions">
                          <button type="button" className="outline" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>{open === key ? 'Ẩn tháng' : 'Xem tháng'}</button>
                          {editable && <button type="button" className="danger" onClick={() => remove(l)} aria-label="Xóa dòng" title="Xóa dòng"><Icon name="trash" size={16} /></button>}
                        </td>
                      </tr>
                      {open === key && (
                        <tr>
                          <td colSpan={6}>
                            <b>{`Thực chi ${data.year - 1} theo tháng`}</b>
                            <div className="forecast-months">
                              {l.actuals.map((n, i) => <span key={i}><small>{`T${i + 1}`}</small>{i < data.lastMonth ? unit.show(n) : '-'}</span>)}
                            </div>
                            <b>{`Forecast ${data.year} theo quý (chia đều 12 tháng)`}</b>
                            <div className="forecast-months">
                              {quarters(l.amount).map((n, i) => <span key={i}><small>{`Q${i + 1}`}</small>{unit.show(n)}</span>)}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {canAdd && (
          <div className="forecast-add">
            <select aria-label="Mã chi phí cần thêm" value={adding} onChange={(e) => setAdding(e.target.value)}>
              <option value="">Chọn mã chi phí để thêm</option>
              {free.map((c) => <option key={c.code} value={c.code}>{`${c.code} - ${c.name}`}</option>)}
            </select>
            <button type="button" className="outline" disabled={!adding} data-why="Chọn mã chi phí trước." onClick={add}><Icon name="plus" size={16} /> Thêm mã</button>
          </div>
        )}
        {removed.length > 0 && (
          <div className="forecast-add">
            <span className="muted">Đã bỏ:</span>
            {removed.map((l) => (
              <button key={keyOf(l)} type="button" className="outline" disabled={!editable} data-why={data.block || ''} onClick={() => setLine(keyOf(l), { excluded: false })}>{`Khôi phục ${l.costCode}`}</button>
            ))}
          </div>
        )}
      </section>

      {data.history.length > 0 && (
        <section className="card">
          <h3>Lịch sử</h3>
          <ul className="forecast-history">
            {data.history.map((h, i) => (
              <li key={i}>
                <b>{ACTIONS[h.action]}</b> <span>{`${h.actorName || '-'}, ${dateTime(h.at)}`}</span>
                {h.detail?.reason && <small>{`Lý do: ${h.detail.reason}`}</small>}
                {h.detail?.changed?.map((x) => (
                  <small key={x.costCode}>{x.excluded ? `${x.costCode}: bỏ` : x.before === null ? `${x.costCode}: thêm ${unit.show(x.after || 0)}` : `${x.costCode}: ${unit.show(x.before)} thành ${unit.show(x.after || 0)}`}</small>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
    </Modal>
  );
}
