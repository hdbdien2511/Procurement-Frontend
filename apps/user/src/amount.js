// Ô số tiền kiểu vi-VN (1.250.000,50) và đọc số thành chữ. Giá trị lưu ở dạng chuỗi '1250000.5'.
export const CURRENCY_DECIMALS = { VND: 0, USD: 2, HKD: 2 };

export function showAmount(raw) {
  if (raw === '') return '';
  const [whole, decimals] = String(raw).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimals === undefined ? grouped : `${grouped},${decimals}`;
}

// Trả về chuỗi giá trị mới, hoặc null nếu ký tự vừa gõ không hợp lệ.
export function readAmount(text, decimals) {
  const raw = text.replace(/[.\s]/g, '').replace(',', '.');
  const pattern = decimals ? new RegExp(`^\\d{0,15}(\\.\\d{0,${decimals}})?$`) : /^\d{0,15}$/;
  return pattern.test(raw) ? raw.replace(/^0+(?=\d)/, '') : null;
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
