// Tệp thực chi theo tháng: Tháng, Phòng ban, L8_Code, Số tiền.
import { parseAmount, parseMonth } from './budgetTemplate';

export const ACTUAL_HEADERS = ['Month', 'Department', 'L8_Code', 'Amount'];

const key = (h) => String(h).trim().toLowerCase().replace(/[\s_]+/g, '');

// Tháng là số 1-12 hoặc một ngày của năm đang nạp. Sai thì null, máy chủ báo lỗi theo dòng.
function monthOf(value, year) {
  const n = Number(value);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
  const parsed = parseMonth(value);
  return parsed && parsed.year === year ? parsed.month : null;
}

// Bút toán đảo ghi số âm: "-100" hoặc "(100)".
function signedAmount(value) {
  if (typeof value === 'number') return Math.round(value * 100) / 100;
  const s = String(value).trim();
  const negative = /^-.+|^\(.+\)$/.test(s);
  const amount = parseAmount(negative ? s.replace(/^-|^\(|\)$/g, '') : s);
  return amount === null ? null : negative ? -amount : amount;
}

export function buildActuals(rows, year) {
  const data = rows.map((cells, i) => ({ cells, row: i + 1 })).filter((r) => r.cells.some((c) => String(c ?? '').trim() !== ''));
  if (data.length < 2) throw new Error('Cần dòng tiêu đề và ít nhất một dòng dữ liệu.');
  const headers = data[0].cells.map(key);
  const at = ACTUAL_HEADERS.map((h) => headers.indexOf(key(h)));
  const lacking = ACTUAL_HEADERS.filter((_, i) => at[i] < 0);
  if (lacking.length) throw new Error(`Thiếu cột: ${lacking.join(', ')}.`);
  return data.slice(1).map(({ cells, row }) => {
    const [month, division, costCode, amount] = at.map((i) => cells[i] ?? '');
    return {
      row,
      month: monthOf(month, year),
      division: String(division).trim().toUpperCase(),
      costCode: String(costCode).trim().toUpperCase(),
      amount: signedAmount(amount),
    };
  });
}

// Tệp ngân sách năm trước: ngân sách gốc, điều chỉnh và thực chi năm liền trước đó.
export const REFERENCE_HEADERS = ['Department', 'L8_Code', 'Original_Budget', 'Adjustment', 'Prior_Actual'];

export function buildReference(rows) {
  const data = rows.map((cells, i) => ({ cells, row: i + 1 })).filter((r) => r.cells.some((c) => String(c ?? '').trim() !== ''));
  if (data.length < 2) throw new Error('Cần dòng tiêu đề và ít nhất một dòng dữ liệu.');
  const headers = data[0].cells.map(key);
  const at = REFERENCE_HEADERS.map((h) => headers.indexOf(key(h)));
  const lacking = REFERENCE_HEADERS.filter((_, i) => at[i] < 0);
  if (lacking.length) throw new Error(`Thiếu cột: ${lacking.join(', ')}.`);
  const value = (v) => (String(v).trim() === '' ? 0 : signedAmount(v));
  return data.slice(1).map(({ cells, row }) => {
    const [division, costCode, original, adjustment, priorActual] = at.map((i) => cells[i] ?? '');
    return {
      row,
      division: String(division).trim().toUpperCase(),
      costCode: String(costCode).trim().toUpperCase(),
      original: value(original),
      adjustment: value(adjustment),
      priorActual: value(priorActual),
    };
  });
}
