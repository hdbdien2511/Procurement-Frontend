import { CURRENCY_DECIMALS } from '../../amount';
import MoneyInput from '../../MoneyInput';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { useSubmit } from '../../review';
import { Alerts } from '../../ui';

const money = (n) => Number(n).toLocaleString('vi-VN');
const EMPTY_ROW = { percent: '', days: '', advance: false };
const FIELDS = ['warrantyBefore', 'warrantyAfter', 'warrantyYearCost', 'holdBefore', 'holdAfter', 'holdYearFee', 'priceIncrease'];
// Chi phí vốn tạm tính, chờ FAD chốt.
const DEFAULT_RATE = 6;

const toForm = (info) => {
  const d = info.data || {};
  return {
    value: d.value ?? info.value ?? '',
    rate: d.rate ?? DEFAULT_RATE,
    before: d.before || [],
    after: d.after || [],
    ...Object.fromEntries(FIELDS.map((k) => [k, d[k] || ''])),
    note: d.note || '',
  };
};
const num = (v) => Number(v) || 0;
const clean = (rows) => rows.filter((r) => r.percent !== '').map((r) => ({ percent: num(r.percent), days: num(r.days), advance: r.advance }));

function Schedule({ title, rows, onChange, disabled }) {
  const set = (i, key, value) => onChange(rows.map((r, n) => (n === i ? { ...r, [key]: value } : r)));
  const total = rows.reduce((n, r) => n + num(r.percent), 0);
  return (
    <fieldset className="full" disabled={disabled}>
      <legend>{title}{rows.length > 0 && <span className={`badge ${Math.abs(total - 100) < 0.01 ? 'ACTIVE' : 'PENDING'}`}>{`${total}%`}</span>}</legend>
      {rows.map((r, i) => (
        <div key={i} className="type-picks">
          <label>% <input type="number" min="0" max="100" step="0.01" value={r.percent} onChange={(e) => set(i, 'percent', e.target.value)} /></label>
          <label>Số ngày sau khi ký <input type="number" min="0" max="3650" value={r.days} onChange={(e) => set(i, 'days', e.target.value)} /></label>
          <label><input type="checkbox" checked={r.advance} onChange={(e) => set(i, 'advance', e.target.checked)} /> Tạm ứng</label>
          <button type="button" className="outline" onClick={() => onChange(rows.filter((_, n) => n !== i))}>Xóa</button>
        </div>
      ))}
      <button type="button" className="outline" onClick={() => onChange([...rows, EMPTY_ROW])}>Thêm đợt</button>
    </fieldset>
  );
}

export function BenefitSummary({ benefit, currency }) {
  return (
    <ul className="rule-list">
      <li>Lợi ích chi phí vốn: <b>{`${money(benefit.capital)} ${currency}`}</b></li>
      <li>Bảo hành thêm: <b>{`${money(benefit.warranty)} ${currency}`}</b></li>
      <li>Giữ giá thêm: <b>{`${money(benefit.priceHold)} ${currency}`}</b></li>
      <li>Tổng lợi ích ước tính: <b>{`${money(benefit.total)} ${currency}`}</b></li>
      <li className="muted">{`Rủi ro tạm ứng giảm (không tính là tiết kiệm): ${money(benefit.riskReduced)} ${currency}`}</li>
    </ul>
  );
}

// Người rà soát nhập điều khoản trước và sau đàm phán; hệ thống quy ra tiền.
export default function Negotiation({ caseId }) {
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const { busy, error: saveError, submit } = useSubmit();
  const load = useCallback(() => {
    api(`/review/cases/${caseId}/negotiation`).then((r) => { setInfo(r); setForm(toForm(r)); }).catch((e) => setError(e.message));
  }, [caseId]);
  useEffect(load, [load]);
  const set = (key) => (value) => { setMsg(''); setForm({ ...form, [key]: value }); };
  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      const body = {
        value: num(form.value), rate: num(form.rate), before: clean(form.before), after: clean(form.after),
        ...Object.fromEntries(FIELDS.map((k) => [k, num(form[k])])), note: form.note,
      };
      await api(`/review/cases/${caseId}/negotiation`, { method: 'PUT', body });
      setMsg('Đã lưu kết quả đàm phán.');
      load();
    });
  };
  // Ô số dùng chung.
  const amountField = (key, label) => (
    <label>{label}<MoneyInput decimals={CURRENCY_DECIMALS[info.currency] ?? 2} disabled={!info.canEdit} value={form[key]} onChange={set(key)} /></label>
  );
  const field = (key, label) => (
    <label>{label}<input type="number" min="0" step="any" disabled={!info.canEdit} value={form[key]} onChange={(e) => set(key)(e.target.value)} /></label>
  );
  return (
    <section className="card">
      <h3>Lợi ích đàm phán</h3>
      <Alerts error={error || saveError} msg={msg} />
      {info && form && (
        <>
          {info.benefit && <BenefitSummary benefit={info.benefit} currency={info.currency} />}
          <details>
            <summary>{info.data ? 'Sửa số liệu' : 'Nhập số liệu'}</summary>
            <form className="form-grid" onSubmit={save}>
              {amountField('value', `Giá trị hợp đồng (${info.currency})`)}
              {field('rate', 'Chi phí vốn %/năm (tạm tính)')}
              <Schedule title="Thanh toán trước đàm phán" rows={form.before} onChange={set('before')} disabled={!info.canEdit} />
              <Schedule title="Thanh toán sau đàm phán" rows={form.after} onChange={set('after')} disabled={!info.canEdit} />
              {field('warrantyBefore', 'Bảo hành trước (tháng)')}
              {field('warrantyAfter', 'Bảo hành sau (tháng)')}
              {amountField('warrantyYearCost', 'Phí bảo trì một năm nếu phải mua')}
              {field('holdBefore', 'Giữ giá trước (tháng)')}
              {field('holdAfter', 'Giữ giá sau (tháng)')}
              {amountField('holdYearFee', 'Phí hằng năm được giữ giá')}
              {field('priceIncrease', 'Mức tăng giá dự kiến %/năm')}
              <label className="full">Ghi chú căn cứ số liệu<input maxLength={1000} disabled={!info.canEdit} value={form.note} onChange={(e) => set('note')(e.target.value)} /></label>
              {info.canEdit && <div className="full form-actions"><button type="submit" disabled={busy} data-why="Đang lưu.">Lưu</button></div>}
            </form>
          </details>
        </>
      )}
    </section>
  );
}
