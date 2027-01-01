// Nhập hợp đồng cũ từ Excel: tải tệp mẫu, xem trước kết quả từng hợp đồng rồi mới nạp.
import { useState } from 'react';
import { api } from '../../api';
import { parseText } from '../../budgetTemplate';
import { useSubmit } from '../../review';
import { Alerts, Modal, downloadCsv } from '../../ui';
import { readXlsx } from '../../xlsx';

// Phải khớp tiêu đề cột mà Backend đọc.
const HEADERS = [
  'Số hợp đồng', 'Tên hợp đồng', 'Nhà cung cấp', 'Giá trị', 'Tiền tệ', 'Khối, Phòng ban', 'Người phụ trách', 'Số hợp đồng gốc',
  'Ngày ký', 'Ngày hiệu lực', 'Ngày hết hiệu lực', 'Tự gia hạn', 'Số ngày báo trước', 'Giá trị bảo lãnh', 'Bảo lãnh hết hạn',
  'Bảo hành đến', 'Tình trạng', 'Ghi chú', 'Loại đợt', 'Nội dung đợt', 'Đến hạn', 'Số tiền đợt', 'Ngày nghiệm thu', 'Ngày trả', 'Số tiền đã trả',
  'Người đại diện ký HSC', 'Người đại diện ký đối tác', 'Loại đối tác', 'Hình thức', 'Nội dung hàng hóa, dịch vụ', 'Mã L8', 'Mã L10',
  'Đã rà soát ngoài hệ thống',
];
const RESULT = { new: ['APPROVED', 'Sẽ nạp'], duplicate: ['DRAFT', 'Bỏ qua'], error: ['REJECTED', 'Lỗi'] };

export default function ContractImport({ onClose, onDone }) {
  const [rows, setRows] = useState([]);
  const [results, setResults] = useState(null);
  const { busy, error, submit } = useSubmit();

  const pick = (file) => {
    setRows([]);
    setResults(null);
    if (!file) return;
    void submit(async () => {
      const read = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseText(await file.text());
      const r = await api('/contracts/import', { method: 'POST', body: { rows: read, dryRun: true } });
      setRows(read);
      setResults(r.results);
    });
  };
  const count = (status) => (results || []).filter((r) => r.status === status).length;
  const ready = count('new');
  const load = () => void submit(async () => {
    const r = await api('/contracts/import', { method: 'POST', body: { rows, dryRun: false } });
    onDone(r.results.filter((x) => x.status === 'new').length);
  });

  return (
    <Modal title="Nhập hợp đồng từ Excel" wide onClose={onClose}>
      <div className="form-grid">
        <div className="full">
          <button type="button" className="outline" onClick={() => downloadCsv('mau-nhap-hop-dong', HEADERS, [])}>Tải tệp mẫu</button>
        </div>
        <label className="full">Tệp hợp đồng (.xlsx hoặc .csv)
          <input type="file" accept=".xlsx,.csv" disabled={busy} onChange={(e) => pick(e.target.files[0])} />
        </label>
        <small className="full">Bắt buộc: Số hợp đồng, Tên hợp đồng, Nhà cung cấp, Giá trị. Ngày ghi dd/mm/yyyy. Mỗi đợt thanh toán thêm một dòng cùng số hợp đồng. Số hợp đồng đã có thì bỏ qua, không ghi đè.</small>
        <div className="full"><Alerts error={error} /></div>
        {results && (
          <div className="full">
            <p>Sẽ nạp <b>{ready}</b> hợp đồng, bỏ qua {count('duplicate')}, lỗi {count('error')}.</p>
            <div className="table-scroll tall">
              <table>
                <thead><tr><th>Dòng</th><th>Số hợp đồng</th><th>Tên hợp đồng</th><th className="num">Số đợt</th><th>Kết quả</th></tr></thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.rows[0]}>
                      <td>{r.rows.join(', ')}</td><td>{r.number || '-'}</td><td>{r.title || '-'}</td><td className="num">{r.steps}</td>
                      <td><span className={`badge ${RESULT[r.status][0]}`}>{RESULT[r.status][1]}</span>{r.message && <><br /><small>{r.message}</small></>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Hủy</button>
          <button type="button" disabled={busy || !ready} data-why="Chọn tệp có ít nhất một hợp đồng hợp lệ." onClick={load}>{busy ? 'Đang xử lý...' : `Nạp ${ready} hợp đồng`}</button>
        </div>
      </div>
    </Modal>
  );
}
