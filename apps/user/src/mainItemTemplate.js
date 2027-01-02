// Đọc file Excel gán mã vào Main Item (sheet đầu). Dùng được cả file "Bảng lập ngân sách theo Danh mục".
const HEADERS = {
  mainItem: ['main item', 'main items', 'budget_level', 'nhóm ngân sách'],
  costCode: ['l8 code', 'l8_code', 'mã chi phí', 'cost code'],
};
const norm = (v) => String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
const find = (row, names) => row.findIndex((c) => names.includes(norm(c).toLowerCase()));

export function parseMainItemRows(rows) {
  const head = rows.findIndex((r) => find(r, HEADERS.mainItem) >= 0);
  if (head < 0) throw new Error('Không thấy cột "Main Item" trong file.');
  const item = find(rows[head], HEADERS.mainItem);
  const code = find(rows[head], HEADERS.costCode);
  if (code < 0) throw new Error('Không thấy cột "L8 Code" hoặc "Mã chi phí" trong file.');
  return rows.slice(head + 1)
    .map((cells, i) => ({ row: head + i + 2, mainItem: norm(cells[item]), costCode: norm(cells[code]) }))
    .filter((x) => x.mainItem || x.costCode);
}
