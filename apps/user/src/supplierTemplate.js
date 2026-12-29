// Đọc mẫu danh sách NCC (sheet đầu). Điểm và xếp loại không nạp: phải chấm qua đợt đánh giá.
const HEADERS = {
  category: 'nhóm', serviceType: 'loại hình', codeL9: 'code_l9', serviceDetail: 'chi tiết dịch vụ',
  supplierName: 'tên nhà cung cấp', division: 'department', frequency: 'tần suất mua hàng',
  cooperation: 'thời gian hợp tác', note: 'giải thích cụ thể từ khối/phòng ban',
};
const REQUIRED = ['supplierName', 'division', 'serviceDetail'];
const norm = (v) => String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

export function parseSupplierRows(rows) {
  const head = rows.findIndex((r) => r.some((c) => norm(c).toLowerCase() === HEADERS.supplierName));
  if (head < 0) throw new Error('Không thấy cột "TÊN NHÀ CUNG CẤP". Dùng đúng file mẫu NCC.');
  const names = rows[head].map((c) => norm(c).toLowerCase());
  const at = Object.fromEntries(Object.entries(HEADERS).map(([key, label]) => [key, names.indexOf(label)]));
  const missing = REQUIRED.filter((k) => at[k] < 0);
  if (missing.length) throw new Error(`File thiếu cột: ${missing.map((k) => HEADERS[k]).join(', ')}.`);
  return rows.slice(head + 1).map((cells, i) => {
    const item = Object.fromEntries(Object.entries(at).map(([key, col]) => [key, col < 0 ? '' : norm(cells[col])]));
    // Cột giải thích trong file mẫu có công thức ghép "xếp loại*tên NCC", không phải nội dung.
    if (item.note.includes('*') && item.note.endsWith(item.supplierName)) item.note = '';
    return { row: head + i + 2, ...item };
  }).filter((x) => x.supplierName || x.serviceDetail);
}
