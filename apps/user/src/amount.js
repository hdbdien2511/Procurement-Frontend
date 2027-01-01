// Ô số tiền kiểu vi-VN (1.250.000,50) và đọc số thành chữ. Giá trị lưu ở dạng chuỗi '1250000.5'.
export const CURRENCY_DECIMALS = { VND: 0, USD: 2, HKD: 2 };

export function showAmount(raw) {
  if (raw === '') return '';
  const [whole, decimals] = String(raw).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimals === undefined ? grouped : `${grouped},${decimals}`;
}

// Đọc số người dùng gõ hoặc dán, nhận cả kiểu vi (1.250,75) lẫn en (1,250.75 hoặc 1250.75).
// Trả về chuỗi giá trị ('1250.75'), '' khi ô trống, null khi không đọc được chắc chắn.
// Chỉ có một dấu và đúng 3 chữ số phía sau (1.250, 1,250) thì hiểu là dấu phân cách hàng nghìn.
export function parseAmount(text, decimals) {
  // Bỏ số 0 đứng trước (ô đang là 0 rồi gõ tiếp: 01.500.000).
  const s = String(text).replace(/\s/g, '').replace(/^0+(?=\d)/, '');
  if (s === '') return '';
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const grouped = (part, sep) => new RegExp(`^[1-9]\\d{0,2}(\\${sep}\\d{3})+$`).test(part);
  const used = ['.', ','].filter((c) => s.includes(c));
  let whole = s;
  let fraction = '';
  if (used.length === 2) {
    const at = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    whole = s.slice(0, at);
    fraction = s.slice(at + 1);
    if (!grouped(whole, s[at] === '.' ? ',' : '.')) return null;
  } else if (used.length === 1 && !grouped(s, used[0])) {
    const parts = s.split(used[0]);
    if (parts.length > 2) return null;
    [whole, fraction] = parts;
  }
  whole = whole.replace(/[.,]/g, '').replace(/^0+(?=\d)/, '') || '0';
  if (whole.length > 15) return null;
  if (fraction.length > decimals && /[^0]/.test(fraction)) return null;
  fraction = fraction.slice(0, decimals).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

// Đọc nhóm ba chữ số; full = có hàng cao hơn đứng trước nên phải đọc cả "không trăm".
function triple(n, full) {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;
  const words = [];
  if (hundreds || full) words.push(DIGITS[hundreds], 'trăm');
  if (tens > 1) words.push(DIGITS[tens], 'mươi');
  else if (tens === 1) words.push('mười');
  else if (ones && words.length) words.push('linh');
  if (ones) {
    if (ones === 1 && tens > 1) words.push('mốt');
    else if (ones === 5 && tens) words.push('lăm');
    else words.push(DIGITS[ones]);
  }
  return words.join(' ');
}

function number(n, full = false) {
  if (n >= 1e9) {
    const rest = n % 1e9;
    return [`${number(Math.floor(n / 1e9), full)} tỷ`, rest ? number(rest, true) : ''].filter(Boolean).join(' ');
  }
  const groups = [[Math.floor(n / 1e6), ' triệu'], [Math.floor(n / 1e3) % 1000, ' nghìn'], [n % 1000, '']];
  const out = [];
  for (const [value, unit] of groups) {
    if (value) out.push(`${triple(value, full || out.length > 0)}${unit}`);
  }
  return out.join(' ');
}

const UNITS = { VND: ['đồng', ''], USD: ['đô la Mỹ', 'xu'], HKD: ['đô la Hồng Kông', 'xu'] };

export function amountInWords(raw, currency) {
  if (raw === '' || Number.isNaN(Number(raw))) return '';
  const [unit, sub] = UNITS[currency] || [currency, ''];
  const [whole, decimals = ''] = String(raw).split('.');
  const cents = Number(decimals.padEnd(2, '0').slice(0, 2));
  const text = `${number(Number(whole)) || 'không'} ${unit}${sub && cents ? ` và ${triple(cents, false)} ${sub}` : ''}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
