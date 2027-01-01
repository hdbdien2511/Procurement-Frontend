// Khai hiệu lực, bảo lãnh và các đợt thanh toán của một hợp đồng.
import { CURRENCY_DECIMALS } from '../../amount';
import MoneyInput from '../../MoneyInput';
import { useState } from 'react';
import { api } from '../../api';
import { useSubmit } from '../../review';
import { Alerts, Modal, Req } from '../../ui';
import { FORM, PARTY, codeList } from './fields';

const EMPTY = {
  number: '', title: '', parentId: '', supplierName: '', division: '', ownerName: '', amount: '', currency: 'VND', signedDate: '',
  startDate: '', endDate: '', autoRenew: false, noticeDays: 0, guaranteeAmount: '', guaranteeExpiry: '', warrantyEnd: '', state: 'ACTIVE', note: '',
  signerHsc: '', signerPartner: '', partyType: '', form: '', content: '', l8Codes: '', l10Codes: '', reviewedOutside: false, correctionReason: '',
};
const STEP = { kind: 'THANH_TOAN', title: '', dueDate: '', amount: '', acceptedOn: '', paidOn: '', paidAmount: '' };
const numberOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

export default function ContractForm({ contract, contracts, divisions, onClose, onDone }) {
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, contract[k] ?? v])),
    l8Codes: (contract.l8Codes || []).join(', '),
    l10Codes: (contract.l10Codes || []).join(', '),
  }));
  const [steps, setSteps] = useState(() => (contract.milestones || []).map((m) => Object.fromEntries(Object.entries(STEP).map(([k, v]) => [k, m[k] ?? v]))));
  const { busy, error, submit } = useSubmit();
  const set = (patch) => setForm({ ...form, ...patch });
  const setStep = (i, patch) => setSteps(steps.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const ready = form.number.trim() && form.title.trim() && form.supplierName.trim() && form.amount !== ''
    && steps.every((s) => s.title.trim() && s.dueDate && s.amount !== '');
  const parents = contracts.filter((c) => c.id && c.id !== contract.id && !c.parentId);

  const save = (e) => {
    e.preventDefault();
    void submit(async () => {
      const saved = await api(contract.id ? `/contracts/${contract.id}` : '/contracts', {
        method: contract.id ? 'PUT' : 'POST',
        body: {
          ...form,
          l8Codes: codeList(form.l8Codes),
          l10Codes: codeList(form.l10Codes),
          caseId: contract.caseId ?? null,
          parentId: numberOrNull(form.parentId),
          amount: Number(form.amount),
          noticeDays: Number(form.noticeDays) || 0,
          guaranteeAmount: numberOrNull(form.guaranteeAmount),
          milestones: steps.map((s) => ({ ...s, amount: Number(s.amount), paidAmount: numberOrNull(s.paidAmount) })),
        },
      });
      onDone(saved.pending);
    });
  };

  const money = (value, onChange) => <MoneyInput decimals={CURRENCY_DECIMALS[form.currency] ?? 2} value={value ?? ''} onChange={onChange} />;

  const input = (key, label, type = 'text', required = false) => (
    <label><span>{label}{required && <Req />}</span>
      {type === 'money' ? money(form[key], (next) => set({ [key]: next }))
        : <input type={type} min={type === 'number' ? 0 : undefined} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />}
    </label>
  );
  const cell = (i, key, label, type = 'text') => (
    <label>{label}
      {type === 'money' ? money(steps[i][key], (next) => setStep(i, { [key]: next }))
        : <input type={type} value={steps[i][key]} onChange={(e) => setStep(i, { [key]: e.target.value })} />}
    </label>
  );

  return (
    <Modal title={contract.id ? `Cập nhật hợp đồng ${contract.number}` : 'Khai báo hợp đồng'} wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        {input('number', 'Số hợp đồng', 'text', true)}
        {input('title', 'Tên hợp đồng', 'text', true)}
        {input('supplierName', 'Nhà cung cấp', 'text', true)}
        <label>Loại đối tác
          <select value={form.partyType} onChange={(e) => set({ partyType: e.target.value })}>
            <option value="">-- chọn --</option>
            {Object.entries(PARTY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Hình thức
          <select value={form.form} onChange={(e) => set({ form: e.target.value })}>
            <option value="">-- chọn --</option>
            {Object.entries(FORM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {input('signerHsc', 'Người đại diện ký HSC')}
        {input('signerPartner', 'Người đại diện ký đối tác')}
        <label className="full">Nội dung hàng hóa, dịch vụ<textarea rows={2} maxLength={2000} value={form.content} onChange={(e) => set({ content: e.target.value })} /></label>
        {input('l8Codes', 'Mã L8, cách nhau bằng dấu phẩy')}
        {input('l10Codes', 'Mã L10, cách nhau bằng dấu phẩy')}
        <label>Đã rà soát ngoài hệ thống
          <select value={form.reviewedOutside ? '1' : ''} onChange={(e) => set({ reviewedOutside: e.target.value === '1' })}>
            <option value="">Không</option>
            <option value="1">Có</option>
          </select>
        </label>
        <label>Khối, Phòng ban
          <select value={form.division} onChange={(e) => set({ division: e.target.value })}>
            <option value="">-- chọn --</option>
            {divisions.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
          </select>
        </label>
        {input('ownerName', 'Người phụ trách')}
        <label>Phụ lục của hợp đồng
          <select value={form.parentId} onChange={(e) => set({ parentId: e.target.value })}>
            <option value="">Không, đây là hợp đồng gốc</option>
            {parents.map((c) => <option key={c.id} value={c.id}>{`${c.number} - ${c.title}`}</option>)}
          </select>
        </label>
        {input('amount', 'Giá trị', 'money', true)}
        <label>Tiền tệ
          <select value={form.currency} onChange={(e) => set({ currency: e.target.value })}>
            {['VND', 'USD', 'HKD'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        {input('signedDate', 'Ngày ký', 'date')}
        {input('startDate', 'Ngày hiệu lực', 'date')}
        {input('endDate', 'Ngày hết hiệu lực', 'date')}
        <label>Tự gia hạn
          <select value={form.autoRenew ? '1' : ''} onChange={(e) => set({ autoRenew: e.target.value === '1' })}>
            <option value="">Không</option>
            <option value="1">Có</option>
          </select>
        </label>
        {contract.renewalClause && <p className="full muted">{contract.renewalClause}</p>}
        {input('noticeDays', 'Số ngày phải báo trước khi không gia hạn', 'number')}
        {input('guaranteeAmount', 'Giá trị bảo lãnh', 'money')}
        {input('guaranteeExpiry', 'Bảo lãnh hết hạn', 'date')}
        {input('warrantyEnd', 'Bảo hành đến', 'date')}
        <label>Tình trạng
          <select value={form.state} onChange={(e) => set({ state: e.target.value })}>
            <option value="ACTIVE">Hiệu lực</option>
            <option value="CLOSED">Đã thanh lý</option>
            <option value="TERMINATED">Chấm dứt sớm</option>
          </select>
        </label>
        <label className="full">Ghi chú<textarea rows={2} maxLength={2000} value={form.note} onChange={(e) => set({ note: e.target.value })} /></label>

        {(contract.id || contract.caseId) && (
          <label className="full">Lý do đính chính
            <input maxLength={500} value={form.correctionReason} onChange={(e) => set({ correctionReason: e.target.value })} />
            <small className="muted">Bắt buộc khi sửa giá trị, loại tiền, nhà cung cấp hoặc mã L8 đã có. Các thay đổi này chờ FAD duyệt mới có hiệu lực.</small>
          </label>
        )}

        <div className="full"><h4>Các đợt thanh toán</h4></div>
        {steps.map((s, i) => (
          <div key={i} className="full card form-grid">
            <label>Loại
              <select value={s.kind} onChange={(e) => setStep(i, { kind: e.target.value })}>
                <option value="TAM_UNG">Tạm ứng</option>
                <option value="THANH_TOAN">Thanh toán</option>
                <option value="GIU_LAI">Giữ lại</option>
              </select>
            </label>
            {cell(i, 'title', 'Nội dung đợt')}
            {cell(i, 'dueDate', 'Đến hạn', 'date')}
            {cell(i, 'amount', 'Số tiền', 'money')}
            {cell(i, 'acceptedOn', 'Ngày nghiệm thu', 'date')}
            {cell(i, 'paidOn', 'Ngày trả', 'date')}
            {cell(i, 'paidAmount', 'Số tiền đã trả', 'money')}
            <div className="row-actions"><button type="button" className="outline" onClick={() => setSteps(steps.filter((_, n) => n !== i))}>Bỏ đợt này</button></div>
          </div>
        ))}
        <div className="full"><button type="button" className="outline" onClick={() => setSteps([...steps, { ...STEP }])}>Thêm đợt thanh toán</button></div>

        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy || !ready} data-why="Nhập số, tên, nhà cung cấp, giá trị; mỗi đợt cần nội dung, ngày đến hạn và số tiền.">{busy ? 'Đang lưu...' : 'Lưu hợp đồng'}</button>
        </div>
      </form>
    </Modal>
  );
}
