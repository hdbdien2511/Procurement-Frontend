// Hàm thuần của bảng lập ngân sách: tìm không dấu, đọc số, đọc vùng ô dán từ Excel.

const plain = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

export const findText = (search, ...values) => !search.trim() || plain(values.join(' ')).includes(plain(search.trim()));

// Số gõ hoặc dán theo đơn vị đang hiện, trả về VND. Trống là null, không đọc được là undefined.
export function parseNumber(text, size) {
  const raw = String(text ?? '').replace(/\s/g, '');
  if (raw === '' || raw === '-') return null;
  // 1,234,567.5 là kiểu Anh; còn lại đọc theo kiểu Việt: 1.234.567,5.
  const english = /^\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(raw) || /^\d{1,3}(,\d{3})+\.\d+$/.test(raw);
  const n = Number(english ? raw.replace(/,/g, '') : raw.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * size) : undefined;
}

// Chỉ coi là dán vùng ô khi có từ hai ô trở lên; một ô thì để trình duyệt dán bình thường.
export function pasteGrid(text) {
  const rows = String(text || '').replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((r) => r.split('\t'));
  return rows.length > 1 || rows[0].length > 1 ? rows : null;
}
