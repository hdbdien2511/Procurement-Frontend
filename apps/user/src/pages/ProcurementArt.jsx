const ROWS = [0, 1, 2, 3];

function Carton({ x, y, w, h }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx="4" fill="#e3ac63" />
      <rect width={w} height="12" rx="4" fill="#f0c488" />
      <rect x={w / 2 - 8} width="16" height={h * 0.45} fill="#b87f3a" />
      <path d={`M10 ${h - 12}h22M10 ${h - 20}h14`} stroke="#8a5a24" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function Wheel({ x }) {
  return (
    <g transform={`translate(${x} 372)`}>
      <circle r="28" fill="#0b1f3f" />
      <circle r="11" fill="#b9d3f5" />
    </g>
  );
}

export default function ProcurementArt() {
  return (
    <svg className="hero-art" viewBox="0 0 720 420" role="img" aria-label="Đơn đặt hàng đã duyệt, các kiện hàng và xe giao hàng">
      <circle cx="360" cy="215" r="195" fill="#fff" opacity=".07" />
      <path d="M20 400h680" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />

      <g transform="rotate(-3 300 200)">
        <rect x="185" y="30" width="250" height="340" rx="14" fill="#fff" />
        <rect x="270" y="16" width="80" height="30" rx="8" fill="#8ec0f5" />
        <text x="210" y="82" fontSize="19" fontWeight="700" fill="#14213d">ĐƠN ĐẶT HÀNG</text>
        <path d="M210 98h110" stroke="#c9d8ee" strokeWidth="6" strokeLinecap="round" />
        {ROWS.map((i) => (
          <g key={i} transform={`translate(210 ${124 + i * 40})`}>
            <rect width="22" height="22" rx="6" fill="#e6f0ff" />
            <path d="M5 11l4 4 8-8" fill="none" stroke="#0b4f9f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d={`M34 11h${96 - i * 12}`} stroke="#c9d8ee" strokeWidth="8" strokeLinecap="round" />
            <path d="M162 11h34" stroke="#8aa9d6" strokeWidth="8" strokeLinecap="round" />
          </g>
        ))}
        <path d="M210 292h200" stroke="#e3ebf6" strokeWidth="2" />
        <path d="M210 316h60" stroke="#8aa9d6" strokeWidth="8" strokeLinecap="round" />
        <path d="M330 316h76" stroke="#0b4f9f" strokeWidth="12" strokeLinecap="round" />
      </g>

      <g transform="translate(418 76) rotate(-12)">
        <circle r="58" fill="#1f9d6b" />
        <circle r="47" fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="5 5" />
        <path d="M-17 -12l11 11 23-23" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <text y="28" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">ĐÃ DUYỆT</text>
      </g>

      <Carton x={48} y={302} w={112} h={96} />
      <Carton x={164} y={326} w={92} h={72} />
      <Carton x={72} y={228} w={82} h={72} />

      <g>
        <rect x="372" y="242" width="188" height="122" rx="10" fill="#d6e7ff" />
        <path d="M564 272h56c10 0 17 4 23 13l27 40c4 5 5 10 5 16v23H564z" fill="#8ec0f5" />
        <path d="M580 286h38l25 37h-63z" fill="#0b2f60" />
        <rect x="372" y="352" width="303" height="20" rx="6" fill="#2f7de1" />
        <g transform="translate(466 300)" fill="none" stroke="#0b4f9f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-34 -22h12l9 34h34l9-24h-46" />
          <circle cx="-9" cy="27" r="4" />
          <circle cx="18" cy="27" r="4" />
        </g>
        <Wheel x={430} />
        <Wheel x={622} />
      </g>
    </svg>
  );
}
