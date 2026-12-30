import { useState } from 'react';
import { api } from '../api';
import { parseSupplierRows } from '../supplierTemplate';
import { Alerts } from '../ui';
import { readXlsx } from '../xlsx';

const RESULT = {
  new: 'Thêm, tạo NCC Nháp',
  added: 'Thêm',
  duplicate: 'Đã có, bỏ qua',
  error: 'Lỗi',
};

export default function SupplierImport({ onDone }) {
  const [rows, setRows] = useState([]);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (items, dryRun) => {
    setBusy(true);
    setError('');
    try {
      const r = await api('/supplier-divisions/import', { method: 'POST', body: { rows: items, dryRun } });
      if (dryRun) setResults(r.results);
      else onDone(r.results);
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
      const items = parseSupplierRows(await readXlsx(await file.arrayBuffer()));
      if (!items.length) throw new Error('File chưa có dòng NCC nào.');
      setRows(items);
      await send(items, true);
    } catch (e) {
      setError(e.message);
    }
  };

  const count = (status) => results.filter((r) => r.status === status).length;
  const ready = results ? count('new') + count('added') : 0;

  return (
    <div className="form-grid">
      <label className="full">File danh sách NCC (.xlsx)
        <input type="file" accept=".xlsx" disabled={busy} onChange={(e) => void pick(e.target.files[0])} />
      </label>
      <small className="full">Cần các cột: TÊN NHÀ CUNG CẤP, DEPARTMENT, CHI TIẾT DỊCH VỤ. Điểm và xếp loại trong file không được nạp.</small>
      <div className="full"><Alerts error={error} /></div>
      {results && (
        <div className="full">
          <p>Sẽ thêm <b>{ready}</b> dòng ({count('new')} NCC mới), bỏ qua {count('duplicate')}, lỗi {count('error')}.</p>
          <div className="table-scroll tall">
            <table>
              <thead><tr><th>Dòng</th><th>Nhà cung cấp</th><th>Phòng ban</th><th>Kết quả</th></tr></thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.row} className={r.status === 'error' ? 'bad' : ''}>
                    <td>{r.row}</td><td>{r.supplierName}</td><td>{r.division}</td><td>{r.message || RESULT[r.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="full form-actions">
        <button type="button" disabled={busy || !ready} data-why="Chưa có dòng hợp lệ để nạp." onClick={() => void send(rows, false)}>{busy ? 'Đang xử lý...' : `Nạp ${ready} dòng`}</button>
      </div>
    </div>
  );
}
