// Mẫu nạp ngân sách. Thêm trường mới: thêm một mục vào COLUMNS.
// Cột không khai ở đây vẫn được lưu kèm dòng ngân sách (attributes).
export const COLUMNS = [
  { key: 'owner', header: 'Budget Control', required: true, note: 'Mã Phòng ban; thêm đuôi _New cho ngân sách mới (NEW)', example: 'ITD hoặc ITD_New' },
  { key: 'budgetLevel', header: 'Budget_level', note: 'Nhóm ngân sách', example: '01. Phần mềm' },
  { key: 'costCode', header: 'L8_Code', required: true, note: 'Mã chi phí', example: 'SW_1.1' },
  { key: 'costName', header: 'L8_name', note: 'Tên mã chi phí', example: 'Bản quyền phần mềm' },
  { key: 'date', header: 'Date', required: true, note: 'Tháng ngân sách (ngày đầu tháng)', example: '01/01/2027' },
  { key: 'amount', header: 'Budget_Amount', required: true, note: 'Số tiền của tháng', example: '5869787.05' },
  { key: 'costCenter', header: 'Department_Code', required: true, note: 'Mã Cost Center', example: 'CC001' },
  { key: 'projectCode', header: 'Project_Code', optional: true, note: 'Mã dự án (L10), bỏ trống nếu không có', example: '' },
  { key: 'currency', header: 'Currency', optional: true, note: 'Mã loại tiền, bỏ trống là VND', example: 'VND' },
];

export const MONTHS = Array.from({ length: 12 }, (_, i) => `T${i + 1}`);

const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const fullYear = (y) => (y < 100 ? 2000 + y : y);
const round2 = (n) => Math.round(n * 100) / 100;

// Trả về {year, month} (month 1-12) hoặc null.
export function parseMonth(value) {
  let year;
  let month;
  if (typeof value === 'number') {
    const d = new Date(EXCEL_EPOCH + Math.floor(value) * 86400000);
    year = d.getUTCFullYear();
    month = d.getUTCMonth() + 1;
  } else {
    const s = String(value).trim().toLowerCase();
    let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})(-\d{1,2})?$/))) [year, month] = [Number(m[1]), Number(m[2])];
    else if ((m = s.match(/^(\d{1,2})[/-](\d{4})$/))) [month, year] = [Number(m[1]), Number(m[2])];
    else if ((m = s.match(/^(?:\d{1,2}[ /-])?([a-z]{3})[a-z]*[ /-](\d{2}|\d{4})$/))) [month, year] = [MONTH_NAMES.indexOf(m[1]) + 1, fullYear(Number(m[2]))];
    else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/))) {
      // Ngày đầu tháng viết kiểu d/m hay m/d đều ra cùng tháng; còn lại hiểu theo d/m.
      const [a, b] = [Number(m[1]), Number(m[2])];
      month = a === 1 ? b : b === 1 ? a : b;
      year = fullYear(Number(m[3]));
    }
  }
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12 ? { year, month } : null;
}

// Số không âm; nhận cả dấu phân nhóm kiểu 1,234.5 và 1.234,5. Trống hoặc "-" là 0.
export function parseAmount(value) {
  if (typeof value === 'number') return value >= 0 ? round2(value) : null;
  let s = String(value).replace(/\s/g, '');
  if (s === '' || s === '-') return 0;
  const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  if (last >= 0) {
    const sep = s[last];
    const mixed = s.includes(sep === ',' ? '.' : ',');
    const decimal = mixed || (s.indexOf(sep) === last && s.length - last - 1 !== 3);
    const head = (decimal ? s.slice(0, last) : s);
    if (!/^\d{1,3}([.,]\d{3})*$|^\d+$/.test(head)) return null;
    s = head.replace(/[.,]/g, '') + (decimal ? `.${s.slice(last + 1)}` : '');
  }
  return /^\d+(\.\d+)?$/.test(s) ? round2(Number(s)) : null;
}

// Vùng copy từ Excel (tab) hoặc CSV (; hoặc ,), có xử lý ô đặt trong ngoặc kép.
export function parseText(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const first = clean.split(/\r?\n/, 1)[0];
  const sep = ['\t', ';', ','].find((s) => first.includes(s)) || '\t';
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (clean[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { rows[rows.length - 1].push(cell); cell = ''; } else if (ch === '\n') {
      rows[rows.length - 1].push(cell);
      rows.push([]);
      cell = '';
    } else if (ch !== '\r') cell += ch;
  }
  rows[rows.length - 1].push(cell);
  return rows;
}

const headerKey = (h) => String(h).trim().toLowerCase().replace(/[\s_]+/g, '');

// rows: dòng đầu là tiêu đề. Gộp các dòng theo tháng thành một dòng ngân sách cả năm.
export function buildLines(rows) {
  const data = rows.map((cells, i) => ({ cells, excelRow: i + 1 })).filter((r) => r.cells.some((c) => String(c).trim() !== ''));
  if (data.length < 2) throw new Error('Cần dòng tiêu đề và ít nhất một dòng dữ liệu.');
  const headers = data[0].cells.map((h) => String(h).trim());
  const known = new Map(COLUMNS.map((c) => [headerKey(c.header), c.key]));
  const keys = headers.map((h) => known.get(headerKey(h)) || null);
  const lacking = COLUMNS.filter((c) => c.required && !keys.includes(c.key)).map((c) => c.header);
  if (lacking.length) throw new Error(`Thiếu cột: ${lacking.join(', ')}.`);
  const extra = headers.filter((h, i) => h && !keys[i]);

  const lines = new Map();
  const errors = [];
  for (const { cells, excelRow } of data.slice(1)) {
    const row = {};
    const attributes = {};
    headers.forEach((h, i) => {
      const v = cells[i] ?? '';
      if (keys[i]) row[keys[i]] = typeof v === 'string' ? v.trim() : v;
      else if (h && String(v).trim() !== '') attributes[h] = String(v).trim();
    });
    const upper = (v) => String(v ?? '').trim().toUpperCase();
    const owner = upper(row.owner);
    const division = owner.replace(/_NEW$/, '');
    const costCode = upper(row.costCode);
    const costCenter = upper(row.costCenter);
    const date = parseMonth(row.date ?? '');
    const amount = parseAmount(row.amount ?? '');
    const problems = [];
    if (!division || !costCode || !costCenter) problems.push('thiếu Budget Control, L8_Code hoặc Department_Code');
    if (!date) problems.push(`Date không hợp lệ: ${row.date || '(trống)'}`);
    if (amount === null) problems.push(`Budget_Amount không hợp lệ: ${row.amount}`);
    if (problems.length) {
      errors.push({ row: excelRow, message: problems.join('; ') });
      continue;
    }
    const project = upper(row.projectCode);
    const line = {
      year: date.year,
      division,
      expenseType: owner === division ? 'BAU' : 'NEW',
      budgetLevel: String(row.budgetLevel ?? ''),
      costCode,
      costName: String(row.costName ?? ''),
      costCenter,
      projectCode: project && project !== 'BAU' ? project : '',
      currency: upper(row.currency) || 'VND',
    };
    const key = [line.year, division, line.expenseType, costCode, costCenter, line.projectCode, line.currency].join('|');
    if (!lines.has(key)) lines.set(key, { ...line, months: Array(12).fill(null), attributes: {} });
    const target = lines.get(key);
    if (target.months[date.month - 1] !== null) {
      errors.push({ row: excelRow, message: `Trùng tháng ${date.month} của ${costCode} / ${costCenter}` });
      continue;
    }
    target.months[date.month - 1] = amount;
    for (const [name, v] of Object.entries(attributes)) {
      const old = target.attributes[name];
      if (!old) target.attributes[name] = v.slice(0, 500);
      else if (!old.split('; ').includes(v)) target.attributes[name] = `${old}; ${v}`.slice(0, 500);
    }
  }

  const all = [...lines.values()].map((l) => ({ ...l, months: l.months.map((m) => m ?? 0) }));
  const filled = all.filter((l) => l.months.some((m) => m > 0));
  if (!filled.length && !errors.length) throw new Error('Chưa dòng nào có Budget_Amount.');
  return { lines: filled, errors, extra, sourceRows: data.length - 1, skipped: all.length - filled.length };
}

export const lineTotal = (months) => round2(months.reduce((s, m) => s + (parseAmount(m) || 0), 0));
