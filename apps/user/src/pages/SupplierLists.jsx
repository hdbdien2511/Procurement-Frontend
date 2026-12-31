import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import SupplierImport from './SupplierImport';
import { Alerts, DataTable, Modal, PageHead, Req, downloadCsv } from '../ui';
import { ask } from '../dialog';

const EMPTY = {
  division: '', supplierId: '', category: '', serviceType: '', codeL9: '', serviceDetail: '',
  frequency: '', cooperation: '', note: '',
};
const STANDARD_KEYS = ['quality', 'price', 'experience', 'reputation', 'service', 'security'];

// Cột theo đúng thứ tự biểu mẫu đánh giá NCC đang dùng.
const TEMPLATE = [
  'Nhóm', 'Loại hình', 'CODE_L9', 'Chi tiết dịch vụ', 'Tên nhà cung cấp', 'Phòng ban', 'Tần suất mua hàng',
  'Thời gian hợp tác', 'Giải thích từ Phòng ban', 'Xếp loại', 'Tổng điểm', 'Điểm cấp 1', 'Chất lượng', 'Giá thành',
  'Kinh nghiệm NCC', 'Mức độ uy tín NCC', 'Dịch vụ trước/sau bán hàng', 'Bảo mật và an toàn thông tin',
  ...[1, 2, 3, 4].flatMap((i) => [`Tiêu chí ${i}`, `Tỷ trọng ${i}`, `Điểm đánh giá ${i}`]),
  'Điểm cấp 2', 'Tuân thủ chứng từ thanh toán', 'Thời gian công nợ đối với HSC', 'FAD Note', 'Năm',
];

const templateRow = (r) => {
  const scoreOf = (key) => r.averages?.find((a) => a.key === key)?.score;
  const extra = (r.averages || []).filter((a) => !a.standard);
  return [
    r.category, r.serviceType, r.codeL9, r.serviceDetail, r.supplierName, r.division, r.frequency, r.cooperation,
    r.note, r.rank, r.score, r.level1, ...STANDARD_KEYS.map(scoreOf),
    ...[0, 1, 2, 3].flatMap((i) => [extra[i]?.name, extra[i] ? `${extra[i].weight}%` : null, extra[i]?.score]),
    r.level2, r.fadDocument, r.fadCredit, r.fadNote, r.year,
  ];
};

function EntryForm({ entry, options, onDone }) {
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, entry?.[k] ?? ''])));
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const field = (key, label, list) => <label>{label}<input list={list} value={form[key]} onChange={set(key)} /></label>;

  const submit = async () => {
    setError('');
    const { division, supplierId, ...detail } = form;
    try {
      await api(entry ? `/supplier-divisions/${entry.id}` : '/supplier-divisions', {
        method: entry ? 'PUT' : 'POST',
        body: entry ? detail : { ...detail, division, supplierId: Number(supplierId) },
      });
      onDone();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="form-grid">
      {entry ? (
        <p className="full"><b>{entry.supplierName}</b> · {entry.division}</p>
      ) : (
        <>
          <label><span>Phòng ban<Req /></span>
            <select required value={form.division} onChange={set('division')}>
              <option value="">-- chọn Phòng ban --</option>
              {(options?.divisions || []).map((d) => <option key={d.code} value={d.code}>{d.code} - {d.name}</option>)}
            </select>
          </label>
          <label><span>Nhà cung cấp<Req /></span>
            <select required value={form.supplierId} onChange={set('supplierId')}>
              <option value="">-- chọn NCC --</option>
              {(options?.suppliers || []).map((s) => <option key={s.id} value={s.id}>{s.legalName} ({s.taxCode || 'chưa có MST'})</option>)}
            </select>
          </label>
        </>
      )}
      <label><span>Chi tiết dịch vụ<Req /></span><input required value={form.serviceDetail} onChange={set('serviceDetail')} /></label>
      {field('serviceType', 'Loại hình')}
      {field('category', 'Nhóm (ví dụ: Chỉ định)')}
      {field('codeL9', 'CODE_L9')}
      {field('frequency', 'Tần suất mua hàng', 'frequencies')}
      {field('cooperation', 'Thời gian hợp tác', 'cooperations')}
      <datalist id="frequencies">{['Hàng tháng', 'Hàng quý', 'Hàng năm', 'Khi phát sinh'].map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="cooperations">{['< 1 năm', '1-3 năm', '3-5 năm', '> 5 năm'].map((v) => <option key={v} value={v} />)}</datalist>
      <label className="full">Giải thích cụ thể từ Phòng ban<textarea rows={2} value={form.note} onChange={set('note')} /></label>
      <div className="full"><Alerts error={error} /><small>NCC chưa có trong danh sách chọn thì cần tạo hồ sơ ở màn hình Nhà cung cấp.</small></div>
      <div className="full form-actions">
        <button
          type="button"
          disabled={!form.serviceDetail.trim() || (!entry && (!form.division || !form.supplierId))}
          data-why="Chọn Phòng ban, nhà cung cấp và nhập chi tiết dịch vụ."
          onClick={() => void submit()}
        >Lưu</button>
      </div>
    </div>
  );
}

export default function SupplierLists() {
  const { can } = useAuth();
  const manage = can('supplier_list.manage');
  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState(null);
  const [division, setDivision] = useState('');
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [importing, setImporting] = useState(false);
  const close = useCallback(() => { setOpen(null); setImporting(false); }, []);

  const load = useCallback(() => {
    api('/supplier-divisions').then(setRows).catch((e) => setError(e.message));
    if (manage) api('/supplier-divisions/options').then(setOptions).catch((e) => setError(e.message));
  }, [manage]);
  useEffect(load, [load]);

  const remove = async (r) => {
    if (!await ask(`Bỏ "${r.supplierName}" khỏi danh sách của ${r.division}?`)) return;
    setError('');
    setMsg('');
    try {
      await api(`/supplier-divisions/${r.id}`, { method: 'DELETE' });
      setMsg('Đã bỏ khỏi danh sách.');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const list = rows.filter((r) => !division || r.division === division);
  const columns = [
    { key: 'division', label: 'Phòng ban' },
    { key: 'supplierName', label: 'Nhà cung cấp' },
    { key: 'serviceDetail', label: 'Chi tiết dịch vụ' },
    { key: 'serviceType', label: 'Loại hình', value: (r) => r.serviceType || '' },
    { key: 'category', label: 'Nhóm', value: (r) => r.category || '' },
    { key: 'frequency', label: 'Tần suất', value: (r) => r.frequency || '' },
    { key: 'cooperation', label: 'Hợp tác', value: (r) => r.cooperation || '' },
    { key: 'score', label: 'Điểm', num: true, render: (r) => (r.score === null ? '-' : `${r.score.toFixed(1)} (${r.year})`) },
    { key: 'rank', label: 'Xếp loại', value: (r) => r.rank || '', render: (r) => r.rank || '-' },
  ];

  return (
    <>
      <PageHead title="Nhà cung cấp theo Phòng ban" note="Mỗi Phòng ban quản lý danh sách NCC của mình">
        <button type="button" className="outline" disabled={!list.length} data-why="Chưa có dữ liệu để xuất." onClick={() => downloadCsv('ncc-theo-phong-ban', TEMPLATE, list.map(templateRow))}>
          Xuất theo biểu mẫu
        </button>
        {manage && <button type="button" className="outline" onClick={() => { setMsg(''); setImporting(true); }}>Nạp từ Excel</button>}
        {manage && options?.divisions.length > 0 && <button onClick={() => setOpen('new')}>+ Thêm NCC vào Phòng ban</button>}
      </PageHead>
      <Alerts error={error} msg={msg} />
      <DataTable
        columns={columns}
        rows={list}
        empty="Chưa có nhà cung cấp nào trong danh sách."
        filters={(
          <select aria-label="Phòng ban" value={division} onChange={(e) => setDivision(e.target.value)}>
            <option value="">Mọi Phòng ban</option>
            {[...new Set(rows.map((r) => r.divisionGroup || 'Khác'))].sort().map((group) => (
              <optgroup key={group} label={group}>
                {[...new Set(rows.filter((r) => (r.divisionGroup || 'Khác') === group).map((r) => r.division))].map((d) => <option key={d}>{d}</option>)}
              </optgroup>
            ))}
          </select>
        )}
        actions={(r) => r.canEdit && (
          <>
            <button type="button" className="outline" onClick={() => setOpen(r)}>Sửa</button>
            <button type="button" className="danger" onClick={() => void remove(r)}>Bỏ</button>
          </>
        )}
      />
      {importing && (
        <Modal title="Nạp danh sách NCC từ Excel" wide onClose={close}>
          <SupplierImport onDone={(results) => {
            close();
            setMsg(`Đã nạp ${results.filter((r) => r.status === 'new' || r.status === 'added').length} dòng. NCC mới ở trạng thái Nháp, cần bổ sung hồ sơ ở màn Nhà cung cấp.`);
            load();
          }} />
        </Modal>
      )}
      {open && (
        <Modal title={open === 'new' ? 'Thêm NCC vào Phòng ban' : 'Sửa thông tin NCC của Phòng ban'} wide onClose={close}>
          <EntryForm entry={open === 'new' ? null : open} options={options} onDone={() => { setOpen(null); setMsg('Đã lưu.'); load(); }} />
        </Modal>
      )}
    </>
  );
}
