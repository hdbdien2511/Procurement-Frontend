const ITEMS = [
  ['Laptop làm việc', '20 x 25.000.000', '500.000.000', 'M9 10h22v15H9z M5 29h30'],
  ['Màn hình 27 inch', '20 x 6.000.000', '120.000.000', 'M8 9h24v17H8z M20 26v5 M14 31h12'],
  ['Bộ lưu điện', '4 x 12.500.000', '50.000.000', 'M12 10h16v21H12z M17 7h6 M21 15l-4 7h6l-4 6'],
];
const APPROVALS = ['Người đề xuất', 'Trưởng bộ phận', 'FAD kiểm soát', 'Tổng Giám đốc'];
const QUOTES = [
  ['An Phát', 150, '670 tr'],
  ['Minh Long', 168, '702 tr'],
  ['Đại Việt', 178, '718 tr'],
];

const INK = '#10213f';
const SUB = '#5d6b82';
const LINE = '#e4eaf3';
const BLUE = '#0b4f9f';
const GREEN = '#0f8a5a';

function T({ x, y, size = 13, color = INK, bold, end, children }) {
  return (
    <text x={x} y={y} fontSize={size} fill={color} fontWeight={bold ? 700 : 400} textAnchor={end ? 'end' : 'start'}>
      {children}
    </text>
  );
}

function Panel({ x, y, w, h }) {
  return (
    <g>
      <rect x={x} y={y + 10} width={w} height={h} rx="14" fill="#020f24" opacity=".28" />
      <rect x={x} y={y} width={w} height={h} rx="14" fill="#fff" />
    </g>
  );
}

function Tick({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="10" fill={GREEN} />
      <path d="M-4.5 0l3 3 6-6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

export default function ProcurementArt() {
  return (
    <svg className="hero-art" viewBox="0 0 760 540" role="img" aria-label="Minh họa mua sắm: đơn đặt hàng, các cấp phê duyệt, so sánh báo giá và lịch giao hàng">
      <Panel x={8} y={12} w={470} h={412} />
      <T x={32} y={52} size={20} bold>Đơn đặt hàng</T>
      <T x={32} y={74} color={SUB}>PO-2026-0148, nhà cung cấp An Phát</T>
      <rect x="358" y="34" width="96" height="28" rx="14" fill="#dcf5ea" />
      <Tick x={376} y={48} />
      <T x={392} y={53} color={GREEN} bold>Đã duyệt</T>
      <path d="M32 94h422" stroke={LINE} />
      {ITEMS.map(([name, qty, amount, icon], i) => (
        <g key={name} transform={`translate(32 ${108 + i * 64})`}>
          <rect width="44" height="44" rx="10" fill="#eaf2fd" />
          <path d={icon} transform="translate(2 2)" fill="none" stroke={BLUE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <T x={58} y={19} size={14} bold>{name}</T>
          <T x={58} y={37} size={12} color={SUB}>{qty}</T>
          <T x={422} y={28} size={14} end>{amount}</T>
          <path d="M0 54h422" stroke={LINE} />
        </g>
      ))}
      <T x={32} y={326} color={SUB}>Tổng cộng (VND)</T>
      <T x={454} y={328} size={24} bold color={BLUE} end>670.000.000</T>
      <rect x="32" y="346" width="422" height="58" rx="10" fill="#f3f7fd" />
      <T x={46} y={369} size={12} color={SUB}>Ngân sách còn lại sau đơn này</T>
      <T x={440} y={369} size={12} bold end>1.330.000.000</T>
      <rect x="46" y="382" width="394" height="8" rx="4" fill="#dbe6f6" />
      <rect x="46" y="382" width="132" height="8" rx="4" fill={BLUE} />

      <Panel x={500} y={44} w={252} h={216} />
      <T x={522} y={76} size={15} bold>Phê duyệt</T>
      <path d="M532 106v114" stroke="#bfe5d3" strokeWidth="2" />
      {APPROVALS.map((name, i) => (
        <g key={name}>
          <Tick x={532} y={106 + i * 38} />
          <T x={552} y={111 + i * 38}>{name}</T>
        </g>
      ))}

      <Panel x={500} y={282} w={252} h={170} />
      <T x={522} y={314} size={15} bold>So sánh báo giá</T>
      {QUOTES.map(([name, width, price], i) => (
        <g key={name} transform={`translate(522 ${330 + i * 38})`}>
          <T x={0} y={11} size={12} color={i ? SUB : INK} bold={!i}>{name}</T>
          <T x={208} y={11} size={12} color={i ? SUB : GREEN} bold={!i} end>{price}</T>
          <rect y="18" width="208" height="7" rx="3.5" fill="#eef2f8" />
          <rect y="18" width={width} height="7" rx="3.5" fill={i ? '#aebdd4' : GREEN} />
        </g>
      ))}

      <Panel x={40} y={446} w={406} h={80} />
      <g transform="translate(62 462)" strokeLinejoin="round">
        <path d="M24 0l24 12-24 12L0 12z" fill="#f4cf96" />
        <path d="M0 12l24 12v26L0 38z" fill="#d99c4e" />
        <path d="M48 12L24 24v26l24-12z" fill="#bd8238" />
        <path d="M12 6l24 12v10l-6 3V21L6 9z" fill="#fbe7c6" />
      </g>
      <T x={128} y={482} size={14} bold>Đang giao hàng, 3 kiện</T>
      <T x={128} y={503} size={12} color={SUB}>Dự kiến nghiệm thu ngày 18/12</T>
      <rect x="342" y="472" width="84" height="28" rx="14" fill="#fff1d6" />
      <T x={360} y={491} size={12} bold color="#8a5800">Đang đến</T>
    </svg>
  );
}
