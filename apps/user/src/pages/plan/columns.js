// Cột, số liệu của một dòng và bộ lọc của bảng lập ngân sách. Không phụ thuộc React.

const has = (v) => v !== null && v !== undefined && v !== '';
const pick = (typed, fallback) => (has(typed) ? Number(typed) : fallback || 0);

export const keyOf = (l) => `${l.costCode}|${l.expenseType}`;
export const groupOf = (l) => l.mainItem || l.group || '-';
export const itemAmount = (x) => (has(x.quantity) && has(x.price) ? Math.round(x.quantity * x.price) : Math.round(x.amount || 0));
const splitTotal = (l) => (l.sheet?.items?.length ? l.sheet.items.reduce((s, x) => s + itemAmount(x), 0) : null);

const ROMAN = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function roman(n) {
  let left = n;
  let out = '';
  for (const [value, sign] of ROMAN) while (left >= value) { out += sign; left -= value; }
  return out;
}

// Số đang hiện của một dòng: ô đã gõ được ưu tiên, còn lại lấy số máy chủ tính ở lần lưu gần nhất.
export function figures(l) {
  const calc = l.calc || {};
  const sheet = l.sheet || {};
  const toDate = l.toDate || 0;
  const payDate = calc.payment?.toDate || 0;
  const payForecast = pick(sheet.payForecast, calc.payment?.forecast);
  const manual = l.method === 'MANUAL' && has(l.manualEstimate);
  const total = manual ? Number(l.manualEstimate) : l.estimate || 0;
  const budget = calc.budget || { original: 0, adjustment: 0, total: 0 };
  return {
    payDate, payForecast, payTotal: payDate + payForecast,
    toDate, forecast: total - toDate, total,
    original: budget.original, adjustment: budget.adjustment, budget: budget.total,
    prior: calc.priorActual || 0,
    // Vừa xóa trắng ô đè thì hiện ngay số tự tính.
    amount: splitTotal(l) ?? pick(l.override, l.auto ?? l.amount),
    y1: pick(sheet.outlook?.[0], calc.outlook?.[0]), y2: pick(sheet.outlook?.[1], calc.outlook?.[1]), y3: pick(sheet.outlook?.[2], calc.outlook?.[2]),
    khoi: pick(sheet.khoiAmount, 0),
  };
}

const outlookAt = (l, i, value) => ({ sheet: { ...l.sheet, outlook: [0, 1, 2].map((n) => (n === i ? value : l.sheet?.outlook?.[n] ?? null)) } });
// Đổi giá trị gõ hoặc dán thành phần sửa của một dòng, theo cột.
export const PASTE = {
  payForecast: (l, n) => ({ sheet: { ...l.sheet, payForecast: n } }),
  forecast: (l, n) => (n === null ? { method: null, manualEstimate: null } : { method: 'MANUAL', manualEstimate: (l.toDate || 0) + n }),
  basis: (l, v) => ({ sheet: { ...l.sheet, basis: v } }),
  amount: (l, n) => (l.sheet?.items?.length ? {} : { override: n }),
  y1: (l, n) => outlookAt(l, 0, n),
  y2: (l, n) => outlookAt(l, 1, n),
  y3: (l, n) => outlookAt(l, 2, n),
  note: (l, v) => ({ note: v }),
};
export const TEXT_COLS = ['basis', 'note'];

// [mã cột, nhóm, loại, tiêu đề, lấy số, cột dán, mốc so lần trình]
const defs = (year, month) => {
  const last = year - 1;
  const short = [`${month}M.${last} (A)`, `${12 - month}M.${last} (F)`, `Y${last} (F)`];
  const full = month >= 12 ? `Y${last} (A)` : short[2];
  return [
    ['cat', 'info', 'info', 'Categories', (_f, l) => l.expenseType],
    ['p1', 'pay', 'num', short[0], (f) => f.payDate],
    ['p2', 'pay', 'input', short[1], (f) => f.payForecast, 'payForecast'],
    ['p3', 'pay', 'num', full, (f) => f.payTotal],
    ['e1', 'exp', 'num', short[0], (f) => f.toDate],
    ['e2', 'exp', 'input', short[1], (f) => f.forecast, 'forecast'],
    ['e3', 'exp', 'num', full, (f) => f.total],
    ['basis', 'basis', 'text', `Cơ sở ước tính ${12 - month}M.${last}`, (_f, l) => l.sheet?.basis, 'basis'],
    ['b1', 'budget', 'num', 'Original Budget', (f) => f.original],
    ['b2', 'budget', 'num', 'Budget adjustment', (f) => f.adjustment],
    ['b3', 'budget', 'num', 'Total budget', (f) => f.budget],
    ['b4', 'budget', 'pct', '% Budget', () => 0],
    ['y25', 'compare', 'num', `Y${year - 2}`, (f) => f.prior],
    ['y26', 'compare', 'num', `Y${last}`, (f) => f.total],
    ['f27', 'fad', 'input', `Y${year}`, (f) => f.amount, 'amount', 'amount'],
    ['o1', 'outlook', 'input', `Y${year + 1}`, (f) => f.y1, 'y1'],
    ['o2', 'outlook', 'input', `Y${year + 2}`, (f) => f.y2, 'y2'],
    ['o3', 'outlook', 'input', `Y${year + 3}`, (f) => f.y3, 'y3'],
    ['ff', 'fadtext', 'text', `Yếu tố cấu thành chi phí ${year}`, (_f, l) => l.note, 'note', 'note'],
    ['fc', 'fadtext', 'comment', 'FAD comments', () => null],
    ['k27', 'khoi', 'num', `Y${year}`, (f) => f.khoi],
    ['kf', 'khoi', 'text', `Yếu tố cấu thành chi phí ${year}`, (_f, l) => l.sheet?.khoiFactors],
    ['kc', 'khoi', 'comment', 'Khối comment', () => null],
  ];
};
// Đủ 12 tháng thực chi thì không còn phần ước.
const ONLY_ESTIMATE = ['p1', 'p2', 'e1', 'e2', 'basis'];
const ALL = defs(2000, 9).map((d) => d[0]);
export const VIEWS = {
  'Đầy đủ': ALL,
  'Số năm trước': ['p1', 'p2', 'p3', 'e1', 'e2', 'e3', 'basis', 'b1', 'b2', 'b3', 'b4'],
  'Lập ngân sách': ['e3', 'b3', 'b4', 'f27', 'o1', 'o2', 'o3', 'ff', 'fc', 'k27', 'kf'],
  'FAD và Khối': ['e3', 'f27', 'ff', 'fc', 'k27', 'kf', 'kc'],
};

export const bandTitle = (id, year) => ({
  info: 'Phân loại', pay: `PAYMENT - Y${year - 1}`, exp: `EXPENSE - Y${year - 1}`, basis: 'Cơ sở ước tính', budget: `BUDGET ${year - 1}`, compare: 'So sánh',
  fad: `NGÂN SÁCH ${year}`, outlook: `ĐỊNH HƯỚNG ${year + 1}-${year + 3} (ước tính)`, fadtext: 'FAD', khoi: `NGÂN SÁCH ${year} (Khối) · khóa, Khối nhập ở bước sau`,
}[id]);

export const allColumns = (year, month) => defs(year, month)
  .filter((d) => month < 12 || !ONLY_ESTIMATE.includes(d[0]))
  .map(([id, band, type, title, get, paste, changes]) => ({ id, band, type, title, get, paste, changes }));

export function columnsOf(shown, year, month) {
  const cols = allColumns(year, month).filter((c) => shown.has(c.id));
  const bands = [];
  for (const c of cols) {
    const last = bands[bands.length - 1];
    if (last?.id === c.band) last.span += 1;
    else bands.push({ id: c.band, span: 1, title: bandTitle(c.band, year) });
  }
  return { cols, bands };
}

export const changePct = (l) => {
  const f = figures(l);
  return f.total > 0 ? ((f.amount - f.total) / f.total) * 100 : f.amount > 0 ? Infinity : 0;
};

// Số bất thường, chỉ nhắc không chặn.
export function oddities(l, names) {
  const f = figures(l);
  const out = [];
  if (f.total > 0 && f.amount === 0) out.push('Năm trước có chi mà năm nay bằng 0');
  if (f.amount < 0 || f.total < 0) out.push('Số âm');
  if (l.name && names.get(l.name.trim().toLowerCase()) > 1) out.push('Tên khoản trùng với mã khác');
  return out;
}
export const nameCounts = (lines) => lines.reduce((m, l) => (l.name ? m.set(l.name.trim().toLowerCase(), (m.get(l.name.trim().toLowerCase()) || 0) + 1) : m), new Map());

// Bộ lọc dòng cần chú ý; số đếm dùng cho cả thẻ tóm tắt của người duyệt.
export const FILTERS = {
  big: ['Tăng, giảm nhiều', (l, ctx) => Math.abs(changePct(l)) > ctx.bigPct],
  fresh: ['Khoản mới', (l) => l.expenseType === 'NEW'],
  manual: ['Nhập tay đè công thức', (l) => has(l.override) && !l.sheet?.items?.length],
  edited: ['Bạn đã sửa', (l, ctx) => l.editedById === ctx.userId && l.changed?.length > 0],
  changed: ['Đổi so với lần trước', (l) => l.changed?.length > 0],
  odd: ['Số bất thường', (l, ctx) => oddities(l, ctx.names).length > 0],
  fix: ['Cần sửa', (l) => l.sheet?.fix && !l.sheet.fix.done],
  noproof: ['Chưa có chứng từ', (l, ctx) => l.needsNote && !ctx.files.get(l.costCode)?.length],
};
