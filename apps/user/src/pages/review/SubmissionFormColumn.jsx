import { amountInWords, CURRENCY_DECIMALS, readAmount, showAmount } from '../../amount';
import { STATUS_LABEL } from '../../status';
import { Req } from '../../ui';

const CURRENCIES = ['VND', 'USD', 'HKD'];

export const daysLeft = (date) => Math.round((new Date(`${date}T00:00:00`) - new Date(new Date().toDateString())) / 86400000);

export default function SubmissionFormColumn({ form, setForm, docTypes, contractKinds, suppliers, budgetCodes, sources, source, linked, onSource, onDocType }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const isContract = form.docType === 'HOP_DONG' || form.docType === 'PHU_LUC';
  const name = form.supplierName.trim().toLowerCase();
  const matched = suppliers.find((s) => s.legalName.toLowerCase() === name);
  const left = form.neededBy ? daysLeft(form.neededBy) : null;
  return (
    <div>
      <section className="card">
        <h3>1. Thông tin hồ sơ</h3>
        <div className="form-grid">
          <label><span>Loại hồ sơ<Req /></span>
            <select value={form.docType} onChange={(e) => onDocType(e.target.value)}>
              <option value="">-- chọn loại --</option>
              {docTypes.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
            </select>
          </label>
          {isContract && (
            <label>Loại hợp đồng
              <select value={form.contractKind} onChange={set('contractKind')}>
                <option value="">Chưa rõ (kiểm mọi quy tắc)</option>
                {contractKinds.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
              </select>
            </label>
          )}
          {isContract && (
            <label>Tờ trình liên quan
              <select value={source} onChange={(e) => void onSource(e.target.value)}>
                <option value="">Chưa có trên hệ thống</option>
                {sources.map((c) => <option key={c.id} value={c.id}>{`${c.code} - ${c.title} (${STATUS_LABEL[c.status]})`}</option>)}
              </select>
            </label>
          )}
          {linked && linked.status !== 'DA_KY_DUYET' && linked.status !== 'HOAN_TAT' && (
            <div className="full alert warn">Tờ trình chưa được ký duyệt. Hợp đồng vẫn rà soát song song được, nhưng chỉ ký sau khi tờ trình được duyệt.</div>
          )}
          <label className="full"><span>Tiêu đề hồ sơ (5 đến 250 ký tự)<Req /></span>
            <input maxLength={250} value={form.title} onChange={set('title')} />
            <small className="count-hint">{`${form.title.length}/250`}</small>
          </label>
          <label><span>Mức độ khẩn cấp<Req /></span>
            <select value={form.urgent ? '1' : '0'} onChange={(e) => setForm({ ...form, urgent: e.target.value === '1' })}>
              <option value="0">Thường</option>
              <option value="1">Khẩn</option>
            </select>
          </label>
          <label><span>Cần ký trước ngày<Req /></span>
            <input type="date" value={form.neededBy} onChange={set('neededBy')} />
            {left !== null && <small className={left < 0 ? 'neg' : ''}>{left < 0 ? `Đã qua ${-left} ngày` : `Còn ${left} ngày`}</small>}
          </label>
          {form.urgent && <label className="full"><span>Lý do khẩn<Req /></span><input maxLength={500} value={form.urgentReason} onChange={set('urgentReason')} /></label>}
        </div>
      </section>

      <section className="card">
        <h3>2. Giá trị và đối tác / nhà cung cấp</h3>
        <div className="form-grid">
          <label><span>Giá trị hồ sơ<Req /></span>
            <input inputMode="decimal" className="money" value={showAmount(form.amount)} onChange={(e) => {
              const next = readAmount(e.target.value, CURRENCY_DECIMALS[form.currency]);
              if (next !== null) setForm({ ...form, amount: next });
            }} />
          </label>
          <label>Tiền tệ
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value, amount: CURRENCY_DECIMALS[e.target.value] ? form.amount : form.amount.split('.')[0] })}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          {form.amount !== '' && <div className="full words">Bằng chữ: <b>{amountInWords(form.amount, form.currency)}</b></div>}
          <label className="full"><span>Nhà cung cấp / Đối tác<Req /></span>
            <input list="supplier-options" maxLength={200} value={form.supplierName} onChange={set('supplierName')} />
            <datalist id="supplier-options">{suppliers.map((s) => <option key={s.id} value={s.legalName}>{s.taxCode}</option>)}</datalist>
            {matched && <small><span className="badge ACTIVE">Đã đối chiếu danh mục</span>{` MST ${matched.taxCode}`}</small>}
            {!matched && name && suppliers.length > 0 && <small><span className="badge PENDING">Chưa có trong danh mục</span></small>}
          </label>
          <label>Mã yêu cầu mua sắm (PR)<input maxLength={50} value={form.prCode} onChange={set('prCode')} /></label>
          <label><span>Mã ngân sách / chi phí (L8)<Req /></span><input list="budget-code-options" maxLength={50} value={form.budgetCode} onChange={set('budgetCode')} />
            <datalist id="budget-code-options">{budgetCodes.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</datalist>
          </label>
        </div>
      </section>
    </div>
  );
}
