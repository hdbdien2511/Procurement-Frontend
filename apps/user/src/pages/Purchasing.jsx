import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { amountInWords, readAmount, showAmount } from '../amount';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { askText } from '../dialog';
import { notify } from '../notify';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';

const ROUTES = {
  DIRECT: ['Không cần tờ trình', 'Đặt hàng, nhận hàng rồi đề nghị thanh toán.'],
  PROPOSAL: ['Tờ trình và 03 báo giá', 'Lấy đủ 03 báo giá (hoặc xin Ban Mua sắm duyệt chỉ định) rồi gửi tờ trình.'],
  CONTRACT: ['Theo hợp đồng hoặc chi định kỳ', 'Nghiệm thu kỳ rồi đề nghị thanh toán, không cần tờ trình.'],
};

const showDate = (d) => (d ? d.split('-').reverse().join('/') : '-');

// Xem trước đường đi; máy chủ tính lại khi lưu.
const routeOf = (line, amount, contractId, settings) => {
  if (contractId || settings.recurringCodes.includes(line.costCode)) return 'CONTRACT';
  return amount >= settings.threshold ? 'PROPOSAL' : 'DIRECT';
};

function RequestModal({ line, options, onClose, onDone }) {
  const [form, setForm] = useState({ title: '', description: '', amount: '', neededDate: '', contractId: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const contracts = options.contracts.filter((c) => c.division === line.division);
  const amount = Number(form.amount);
  const over = amount > line.remaining;
  const route = amount > 0 ? routeOf(line, amount, form.contractId, options.settings) : null;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api('/purchase-requests', {
        method: 'POST',
        body: {
          lineId: line.lineId,
          title: form.title,
          description: form.description || null,
          amount,
          neededDate: form.neededDate || null,
          contractId: form.contractId ? Number(form.contractId) : null,
        },
      });
      onDone(`Đã lập yêu cầu ${r.code} và giữ chỗ ngân sách.`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Đề nghị chi" onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <p className="full">{line.division} · {line.costCode} {line.costName} · Còn lại {money(line.remaining)} VND</p>
        <label className="full"><span>Nội dung đề nghị<Req /></span><input required minLength={3} maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label>
          <span>Giá trị dự kiến, đã gồm VAT (VND)<Req /></span>
          <input required inputMode="numeric" value={showAmount(form.amount)} onChange={(e) => { const v = readAmount(e.target.value, 0); if (v !== null) set({ amount: v }); }} />
          <small>{amountInWords(form.amount, 'VND')}</small>
        </label>
        <label><span>Ngày cần</span><input type="date" value={form.neededDate} onChange={(e) => set({ neededDate: e.target.value })} /></label>
        {contracts.length > 0 && (
          <label className="full">
            <span>Chi theo hợp đồng đã ký</span>
            <select value={form.contractId} onChange={(e) => set({ contractId: e.target.value })}>
              <option value="">Không, đây là khoản mua mới</option>
              {contracts.map((c) => <option key={c.id} value={c.id}>{c.number} · {c.supplierName} · {c.title}</option>)}
            </select>
          </label>
        )}
        <label className="full"><span>Mô tả, số lượng</span><textarea rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} /></label>
        {route && !over && <div className="full alert ok"><b>{ROUTES[route][0]}</b>. <span>{ROUTES[route][1]}</span></div>}
        {over && <div className="full"><Alerts error="Số dư ngân sách không đủ. Lập đề nghị điều chuyển hoặc bổ sung trước." /></div>}
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Đóng</button>
          <button type="submit" disabled={busy || over} data-why={over ? 'Số dư ngân sách không đủ.' : 'Đang xử lý, vui lòng chờ.'}>Lập yêu cầu và giữ chỗ</button>
        </div>
      </form>
    </Modal>
  );
}

function SettingsModal({ settings, onClose, onDone }) {
  const [threshold, setThreshold] = useState(String(settings.threshold));
  const [codes, setCodes] = useState(settings.recurringCodes.join('\n'));
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    try {
      await api('/purchase-requests/settings', {
        method: 'PUT',
        body: { threshold: Number(threshold), recurringCodes: codes.split(/[\s,;]+/).filter(Boolean) },
      });
      onDone('Đã lưu ngưỡng và mã chi định kỳ.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal title="Ngưỡng và mã chi định kỳ" onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label className="full">
          <span>Từ mức này phải có tờ trình và 03 báo giá (VND, đã gồm VAT)<Req /></span>
          <input required inputMode="numeric" value={showAmount(threshold)} onChange={(e) => { const v = readAmount(e.target.value, 0); if (v !== null) setThreshold(v); }} />
        </label>
        <label className="full">
          <span>Mã chi phí định kỳ không cần tờ trình, mỗi dòng một mã</span>
          <textarea rows={6} value={codes} onChange={(e) => setCodes(e.target.value)} />
        </label>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Đóng</button>
          <button type="submit">Lưu cấu hình</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Purchasing() {
  const { user, can } = useAuth();
  const [options, setOptions] = useState({ lines: [], contracts: [], settings: null });
  const [requests, setRequests] = useState([]);
  const [line, setLine] = useState(null);
  const [configuring, setConfiguring] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [params, setParams] = useSearchParams();
  const member = user.divisions.length > 0;

  const load = useCallback(() => {
    Promise.all([api('/purchase-requests/options'), api('/purchase-requests')])
      .then(([o, r]) => { setOptions(o); setRequests(r); })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  // Mở sẵn hộp đề nghị khi đi từ màn Số dư ngân sách.
  useEffect(() => {
    const wanted = Number(params.get('line'));
    if (!wanted || !options.settings) return;
    const found = options.lines.find((l) => l.lineId === wanted);
    if (found) setLine(found);
    else notify('Dòng ngân sách này không thuộc Phòng ban của bạn hoặc chưa đang hiệu lực.');
    setParams({}, { replace: true });
  }, [params, options, setParams]);

  const done = (text) => {
    setLine(null);
    setConfiguring(false);
    setError('');
    setMsg(text);
    load();
  };

  const cancel = async (r) => {
    const reason = await askText(`Lý do hủy yêu cầu ${r.code} (tối thiểu 10 ký tự)`);
    if (reason === null) return;
    try {
      await api(`/purchase-requests/${r.id}/cancel`, { method: 'POST', body: { reason } });
      done(`Đã hủy ${r.code} và trả lại ngân sách đang giữ.`);
    } catch (e) {
      setError(e.message);
    }
  };

  const lineColumns = [
    { key: 'year', label: 'Năm' },
    { key: 'division', label: 'Phòng ban' },
    { key: 'costCode', label: 'Mã chi phí (L8)' },
    { key: 'costName', label: 'Tên mã', wrap: true },
    { key: 'costCenter', label: 'Cost Center' },
    { key: 'remaining', label: 'Còn lại', num: true, render: (l) => money(l.remaining) },
  ];
  const requestColumns = [
    { key: 'code', label: 'Mã yêu cầu' },
    { key: 'title', label: 'Nội dung', wrap: true },
    { key: 'division', label: 'Phòng ban' },
    { key: 'costCode', label: 'Mã chi phí (L8)' },
    { key: 'amount', label: 'Giá trị (VND)', num: true, render: (r) => money(r.amount) },
    { key: 'route', label: 'Đường đi', value: (r) => ROUTES[r.route][0], wrap: true },
    { key: 'neededDate', label: 'Ngày cần', render: (r) => showDate(r.neededDate) },
    { key: 'createdName', label: 'Người lập', value: (r) => r.createdName || '-' },
    { key: 'status', label: 'Trạng thái', value: (r) => (r.status === 'OPEN' ? 'Đang giữ chỗ' : 'Đã hủy'), render: (r) => <span className={`badge ${r.status}`}>{r.status === 'OPEN' ? 'Đang giữ chỗ' : 'Đã hủy'}</span> },
  ];

  return (
    <>
      <PageHead title="Đề nghị chi" note={options.settings && `Từ ${money(options.settings.threshold)} VND (đã gồm VAT) cần tờ trình và 03 báo giá.`}>
        {can('catalog.manage') && options.settings && <button type="button" className="outline" onClick={() => setConfiguring(true)}>Ngưỡng và mã định kỳ</button>}
      </PageHead>
      <Alerts error={error} msg={msg} />
      {member && (
        <>
          <h3>Ngân sách Phòng ban</h3>
          <DataTable
            columns={lineColumns}
            rows={options.lines}
            rowKey="lineId"
            exportName="de-nghi-chi-ngan-sach"
            empty="Phòng ban chưa có ngân sách đang hiệu lực."
            actions={(l) => <button type="button" disabled={l.remaining <= 0} data-why="Dòng này đã hết số dư." onClick={() => setLine(l)}>Đề nghị chi</button>}
          />
        </>
      )}
      <h3>Yêu cầu đã lập</h3>
      <DataTable
        columns={requestColumns}
        rows={requests}
        exportName="yeu-cau-mua"
        empty="Chưa có yêu cầu nào."
        actions={(r) => r.canCancel && <button type="button" className="outline" onClick={() => cancel(r)}>Hủy yêu cầu</button>}
      />
      {line && options.settings && <RequestModal line={line} options={options} onClose={() => setLine(null)} onDone={done} />}
      {configuring && <SettingsModal settings={options.settings} onClose={() => setConfiguring(false)} onDone={done} />}
    </>
  );
}
