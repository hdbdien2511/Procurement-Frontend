import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Icon } from '../icons';
import { parseMainItemRows } from '../mainItemTemplate';
import RowMenu from '../RowMenu';
import { Alerts, DataTable, Modal, Req } from '../ui';
import { readXlsx } from '../xlsx';
import CostCodePicker from './CostCodePicker';

const NONE = '-';
const RESULT = {
  create: 'Thêm Main Item',
  exists: 'Đã có, bỏ qua',
  assign: 'Gán mã',
  move: 'Chuyển mã',
  same: 'Giữ nguyên',
  error: 'Lỗi',
};
const when = (v) => new Date(v).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// Gán nhiều mã một lần: chọn Main Item đích, lọc theo nơi đang đứng rồi đánh dấu mã.
function BulkAssign({ items, costCodes, onClose, onSaved }) {
  const [target, setTarget] = useState('');
  const [source, setSource] = useState('');
  const [codes, setCodes] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const mainItem = target === NONE ? null : target;
  const owners = new Map(costCodes.filter((c) => c.budgetLevel && c.budgetLevel !== mainItem).map((c) => [c.code, c.budgetLevel]));
  const moving = target ? codes.filter((code) => owners.has(code)) : [];
  // Mã đã đánh dấu luôn hiện, kể cả khi đổi bộ lọc.
  const shown = costCodes.filter((c) => codes.includes(c.code) || (c.active
    && (!source || (source === NONE ? !c.budgetLevel : c.budgetLevel === source))));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api('/catalog/main-items/assign', { method: 'PUT', body: { codes, mainItem } });
      onSaved(`Đã chuyển ${r.moved} mã.`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Gán mã hàng loạt" wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Chuyển đến<Req /></span>
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Chọn Main Item</option>
            <option value={NONE}>Chưa gán Main Item</option>
            {items.filter((x) => x.active).map((x) => <option key={x.id} value={x.name}>{x.name}</option>)}
          </select>
        </label>
        <label>Lọc mã đang thuộc
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">Tất cả mã</option>
            <option value={NONE}>Chưa gán Main Item</option>
            {items.map((x) => <option key={x.id} value={x.name}>{x.name}</option>)}
          </select>
        </label>
        <div className="full">
          <CostCodePicker codes={shown} value={codes} owners={owners} onChange={setCodes} takeAll />
        </div>
        {moving.length > 0 && <div className="full alert warn">{`Có ${moving.length} mã đang thuộc Main Item khác, lưu thì chuyển đi.`}</div>}
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={!target || !codes.length || busy} data-why="Chọn Main Item đích và ít nhất một mã.">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}

function ImportItems({ onClose, onSaved }) {
  const [rows, setRows] = useState([]);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (items, dryRun) => {
    setBusy(true);
    setError('');
    try {
      const r = await api('/catalog/main-items/import', { method: 'POST', body: { rows: items, dryRun } });
      if (dryRun) setResults(r.results);
      else onSaved('Đã nạp Main Item.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const pick = async (file) => {
    setResults(null);
    setRows([]);
    setError('');
    if (!file) return;
    try {
      const items = parseMainItemRows(await readXlsx(await file.arrayBuffer()));
      if (!items.length) throw new Error('File chưa có dòng nào.');
      setRows(items);
      await send(items, true);
    } catch (e) {
      setError(e.message);
    }
  };

  const count = (...list) => results.filter((r) => list.includes(r.status)).length;
  const ready = results ? count('create', 'assign', 'move') : 0;

  return (
    <Modal title="Nạp Main Item từ Excel" wide onClose={onClose}>
      <div className="form-grid">
        <label className="full">File Excel (.xlsx)
          <input type="file" accept=".xlsx" disabled={busy} onChange={(e) => void pick(e.target.files[0])} />
        </label>
        <small className="full">Cần các cột: Main Item, L8 Code (hoặc Mã chi phí). Dòng không có mã chỉ thêm Main Item.</small>
        <div className="full"><Alerts error={error} /></div>
        {results && (
          <div className="full">
            <p>{`Sẽ nạp ${ready} dòng, bỏ qua ${count('same', 'exists')}, lỗi ${count('error')}.`}</p>
            <div className="table-scroll tall">
              <table>
                <thead><tr><th>Dòng</th><th>Main Item</th><th>Mã chi phí</th><th>Đang thuộc</th><th>Kết quả</th></tr></thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.row} className={r.status === 'error' ? 'bad' : ''}>
                      <td>{r.row}</td><td>{r.mainItem}</td><td>{r.costCode || '-'}</td><td>{r.from || '-'}</td><td>{r.message || RESULT[r.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="button" disabled={busy || !ready} data-why="Chưa có dòng hợp lệ để nạp." onClick={() => void send(rows, false)}>{busy ? 'Đang xử lý...' : `Nạp ${ready} dòng`}</button>
        </div>
      </div>
    </Modal>
  );
}

function MoveLog({ onClose }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { api('/catalog/main-items/moves').then(setRows).catch((e) => setError(e.message)); }, []);
  const columns = [
    { key: 'movedAt', label: 'Thời điểm', render: (r) => when(r.movedAt) },
    { key: 'movedBy', label: 'Người chuyển', value: (r) => r.movedBy || '-' },
    { key: 'costCode', label: 'Mã chi phí' },
    { key: 'from', label: 'Từ', value: (r) => r.from || '-', wrap: true },
    { key: 'to', label: 'Sang', value: (r) => r.to || '-', wrap: true },
  ];
  return (
    <Modal title="Nhật ký chuyển mã" wide onClose={onClose}>
      <Alerts error={error} />
      <DataTable columns={columns} rows={rows} exportName="nhat-ky-chuyen-main-item" />
    </Modal>
  );
}

// Cấu hình Main Item trong Danh mục. costCodes lấy từ danh mục, onChanged tải lại danh mục.
export default function MainItems({ costCodes, onChanged }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => { setForm(null); setOpen(''); setError(''); }, []);

  const load = useCallback(() => {
    api('/catalog/main-items').then((r) => setItems(r.items)).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const saved = (text) => {
    close();
    setMsg(text);
    load();
    onChanged();
  };
  const run = async (fn) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await fn();
      saved('Đã lưu.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const show = (name) => { setError(''); setMsg(''); setOpen(name); };
  const edit = (next) => { setError(''); setMsg(''); setForm(next); };

  const save = (e) => {
    e.preventDefault();
    void run(() => (form.id
      ? api(`/catalog/main-items/${form.id}`, { method: 'PUT', body: { name: form.name, active: form.active } })
      : api('/catalog/main-items', { method: 'POST', body: { name: form.name } })));
  };
  const move = (index, step) => {
    const ids = items.map((x) => x.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    void run(() => api('/catalog/main-items/order', { method: 'PUT', body: { ids } }));
  };

  const rows = items.map((x, i) => ({ ...x, position: i + 1 }));
  const columns = [
    { key: 'position', label: 'Thứ tự', num: true },
    { key: 'name', label: 'Main Item', wrap: true },
    { key: 'codeCount', label: 'Số mã', num: true },
    {
      key: 'active',
      label: 'Trạng thái',
      value: (r) => (r.active ? 'Đang dùng' : 'Ngừng dùng'),
      render: (r) => <span className={`badge ${r.active ? 'ACTIVE' : ''}`}>{r.active ? 'Đang dùng' : 'Ngừng dùng'}</span>,
    },
  ];
  const unassigned = costCodes.filter((c) => c.active && !c.budgetLevel).length;

  return (
    <>
      <Alerts error={form || open ? '' : error} msg={msg} />
      {unassigned > 0 && <div className="alert warn">{`Còn ${unassigned} mã chưa gán Main Item.`}</div>}
      <DataTable
        columns={columns}
        rows={rows}
        exportName="danh-muc-main-item"
        filters={(
          <>
            <button type="button" onClick={() => edit({ name: '', active: true })}>+ Thêm Main Item</button>
            <button type="button" className="outline" onClick={() => show('assign')}>Gán mã hàng loạt</button>
            <button type="button" className="outline" onClick={() => show('import')}><Icon name="upload" size={16} /> Nạp từ Excel</button>
            <button type="button" className="outline" onClick={() => show('log')}><Icon name="history" size={16} /> Nhật ký chuyển mã</button>
          </>
        )}
        actions={(r) => (
          <>
            <button type="button" className="icon-btn" aria-label="Chuyển lên" title="Chuyển lên" disabled={busy || r.position === 1} data-why="Đang ở đầu danh sách." onClick={() => move(r.position - 1, -1)}><Icon name="up" size={16} /></button>
            <button type="button" className="icon-btn" aria-label="Chuyển xuống" title="Chuyển xuống" disabled={busy || r.position === items.length} data-why="Đang ở cuối danh sách." onClick={() => move(r.position - 1, 1)}><Icon name="down" size={16} /></button>
            <button type="button" className="outline" onClick={() => edit({ id: r.id, name: r.name, active: r.active })}>Sửa</button>
            <RowMenu
              label={`Thao tác khác với ${r.name}`}
              items={[{ label: r.active ? 'Ngừng dùng' : 'Dùng lại', run: () => void run(() => api(`/catalog/main-items/${r.id}`, { method: 'PUT', body: { name: r.name, active: !r.active } })) }]}
            />
          </>
        )}
      />
      {open === 'assign' && <BulkAssign items={items} costCodes={costCodes} onClose={close} onSaved={saved} />}
      {open === 'import' && <ImportItems onClose={close} onSaved={saved} />}
      {open === 'log' && <MoveLog onClose={close} />}
      {form && (
        <Modal title={form.id ? 'Đổi tên Main Item' : 'Thêm Main Item'} onClose={close}>
          <form className="form-grid" onSubmit={save}>
            <label className="full"><span>Tên<Req /></span><input required maxLength={200} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={!form.name.trim() || busy} data-why="Nhập tên Main Item.">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
