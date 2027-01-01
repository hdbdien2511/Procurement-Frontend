const C = Math.cos(Math.PI / 6);
const px = (x, y) => (x - y) * C;
const py = (x, y, z = 0) => (x + y) / 2 - z;
const pts = (list) => list.map(([x, y, z]) => `${px(x, y)},${py(x, y, z)}`).join(' ');
// Vẽ hình 2D lên mặt phẳng nằm ngang ở độ cao z, tâm tại (x, y).
const floor = (x, y, z) => `matrix(${C} .5 ${-C} .5 ${px(x, y)} ${py(x, y, z)})`;

const NODES = [
  { name: 'Công nghệ', label: [150, 0], x: -215, y: -215, path: [[0, 0], [-215, 0], [-215, -215]] },
  { name: 'Dữ liệu', x: 215, y: -215, path: [[0, 0], [0, -215], [215, -215]] },
  { name: 'Mua sắm', x: -215, y: 215, path: [[0, 0], [0, 215], [-215, 215]] },
  { name: 'Phê duyệt', x: 215, y: 215, path: [[0, 0], [215, 0], [215, 215]] },
];

export function Box({ x, y, z = 0, w, d, h, tone = 'base' }) {
  const x1 = x - w / 2;
  const x2 = x + w / 2;
  const y1 = y - d / 2;
  const y2 = y + d / 2;
  const top = z + h;
  return (
    <g className={`iso ${tone}`}>
      <polygon className="l" points={pts([[x1, y2, z], [x2, y2, z], [x2, y2, top], [x1, y2, top]])} />
      <polygon className="r" points={pts([[x2, y1, z], [x2, y2, z], [x2, y2, top], [x2, y1, top]])} />
      <polygon className="t" points={pts([[x1, y1, top], [x2, y1, top], [x2, y2, top], [x1, y2, top]])} />
    </g>
  );
}

function Server({ x, y }) {
  return [0, 1, 2].map((i) => {
    const z = 24 + i * 30;
    return (
      <g key={i}>
        <Box x={x} y={y} z={z} w={72} d={72} h={22} tone="metal" />
        <circle cx={px(x - 22, y + 36)} cy={py(x - 22, y + 36, z + 11)} r="3.5" fill="#4fe3c1" />
        <circle cx={px(x - 8, y + 36)} cy={py(x - 8, y + 36, z + 11)} r="3.5" fill="#6fb6ff" />
      </g>
    );
  });
}

function Chart({ x, y }) {
  return (
    <g>
      <Box x={x - 32} y={y} z={24} w={22} d={22} h={34} tone="blue" />
      <Box x={x} y={y} z={24} w={22} d={22} h={60} tone="blue" />
      <Box x={x + 32} y={y} z={24} w={22} d={22} h={92} tone="cyan" />
    </g>
  );
}

function Cart({ x, y }) {
  return (
    <g>
      <Box x={x + 4} y={y} z={24} w={48} d={48} h={38} tone="amber" />
      <g transform={`translate(${px(x, y)} ${py(x, y, 112)})`}>
        <circle r="30" fill="#fff" />
        <path d="M-15 -12h6l5 18h17l5-13h-23" fill="none" stroke="#0b4f9f" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="-2" cy="13" r="2.8" fill="#0b4f9f" />
        <circle cx="11" cy="13" r="2.8" fill="#0b4f9f" />
      </g>
    </g>
  );
}

function Approval({ x, y }) {
  return (
    <g>
      <Box x={x} y={y} z={24} w={70} d={70} h={14} tone="metal" />
      <g transform={`translate(${px(x, y)} ${py(x, y, 88)})`}>
        <path d="M0 -42L34 -29V0C34 22 20 36 0 44C-20 36 -34 22 -34 0V-29Z" fill="#23b07a" />
        <path d="M0 -42L34 -29V0C34 22 20 36 0 44Z" fill="#1b9366" />
        <path d="M-15 1l11 11 21-23" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
}

const ICONS = [Server, Chart, Cart, Approval];

export default function ProcurementArt() {
  return (
    <svg className="hero-art" viewBox="-470 -360 940 690" role="img" aria-label="Hợp đồng dịch vụ kết nối với công nghệ, dữ liệu, mua sắm và phê duyệt">
      <defs>
        <radialGradient id="halo">
          <stop offset="0" stopColor="#3f8cf0" stopOpacity=".5" />
          <stop offset="1" stopColor="#3f8cf0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse rx="430" ry="280" fill="url(#halo)" />
      <g transform={floor(0, 0, 0)} fill="none" stroke="#7fb8ff" strokeOpacity=".18">
        <circle r="215" />
        <circle r="330" strokeDasharray="3 10" />
      </g>
      {NODES.map((n) => {
        const points = pts(n.path.map(([x, y]) => [x, y, 0]));
        return (
          <g key={n.name} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={points} stroke="#6fb6ff" strokeOpacity=".35" strokeWidth="2" />
            <polyline className="flow" points={points} stroke="#8fe9ff" strokeWidth="4" />
          </g>
        );
      })}

      <Node node={NODES[0]} Icon={ICONS[0]} />
      <Node node={NODES[1]} Icon={ICONS[1]} />
      <Node node={NODES[2]} Icon={ICONS[2]} />

      <Box x={0} y={0} z={0} w={216} d={216} h={22} />
      <Box x={0} y={0} z={22} w={166} d={166} h={14} tone="blue" />
      <g transform={floor(0, 0, 37)}>
        <rect x="-48" y="-60" width="108" height="136" rx="8" fill="#021634" opacity=".35" />
      </g>
      <g className="float">
        <g transform={floor(0, 0, 92)}>
          <rect x="-60" y="-75" width="120" height="150" rx="10" fill="#fff" />
          <rect x="-44" y="-58" width="62" height="11" rx="5.5" fill="#0b4f9f" />
          {[-32, -12, 8].map((v) => (
            <g key={v}>
              <rect x="-44" y={v} width="12" height="12" rx="3" fill="#2fbf84" />
              <rect x="-24" y={v + 3} width="66" height="6" rx="3" fill="#c3d4ec" />
            </g>
          ))}
          <path d="M-42 50c10-18 16 10 26-4s12 10 24-2" fill="none" stroke="#0b4f9f" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="32" cy="48" r="15" fill="#ffc15a" />
        </g>
      </g>

      <Node node={NODES[3]} Icon={ICONS[3]} />
    </svg>
  );
}

function Node({ node, Icon }) {
  const { x, y, name, label = [0, 90] } = node;
  return (
    <g>
      <Box x={x} y={y} w={124} d={124} h={24} />
      <Icon x={x} y={y} />
      <g transform={`translate(${px(x, y) + label[0]} ${py(x, y) + label[1]})`}>
        <rect x="-64" y="-17" width="128" height="34" rx="17" fill="#0d2247" stroke="#2f5aa0" />
        <text y="6" textAnchor="middle" fontSize="17" fontWeight="700" fill="#cfe0ff">{name}</text>
      </g>
    </g>
  );
}
