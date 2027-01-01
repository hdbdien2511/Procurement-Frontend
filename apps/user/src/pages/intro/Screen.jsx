import { useEffect, useRef, useState } from 'react';
import ProcurementArt from '../ProcurementArt';

const TABS = ['Tổng quan', 'Ngân sách (QT-02)', 'Chi tiêu', 'Nhà cung cấp', 'Rà soát hồ sơ', 'Cấu hình', 'Hệ thống'];
const STAGES = ['Lập chi tiết', 'Duyệt cấp Khối', 'FAD tổng hợp', 'Phê duyệt cấp cao', 'Ban hành và khóa'];

function Cell({ value }) {
  if (Array.isArray(value)) return <span className={`tour-badge ${value[0]}`}>{value[1]}</span>;
  if (value?.bar) return <span className="tour-bar"><i style={{ '--w': `${value.bar}%` }} /><b>{value.bar}%</b></span>;
  return value;
}

// Con trỏ chuột mô phỏng: đi tới phần tử mang data-at bằng số câu đang đọc.
function Cursor({ root, step }) {
  const [pos, setPos] = useState(null);
  useEffect(() => {
    const el = root.current?.querySelector(`[data-at~="${step}"]`);
    if (!el) return;
    let x = el.offsetWidth * (el.tagName === 'TR' ? 0.32 : 0.6);
    let y = el.offsetHeight * 0.6;
    for (let n = el; n && n !== root.current; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    setPos({ x, y });
  }, [root, step]);
  if (!pos) return null;
  return (
    <span className="tour-cursor" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
      <i key={step} />
      <svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 3l14 8-6 1.5L10 19z" fill="#0A2463" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg>
    </span>
  );
}

function Cover({ scene, step }) {
  return (
    <div className="tour-cover">
      <div>
        <h3>{scene.title}</h3>
        {scene.points
          ? <ul>{scene.points.map((p, i) => <li key={p} style={{ '--i': i }}>{p}</li>)}</ul>
          : <p className={step > 0 ? 'in' : ''}>Ngân sách · Đề nghị chi · Nhà cung cấp · Rà soát hồ sơ · Hợp đồng</p>}
      </div>
      <ProcurementArt />
    </div>
  );
}

// Một màn hình cỡ cố định 960×540, khung ngoài thu phóng cho vừa chỗ.
export default function Screen({ scene, step }) {
  const root = useRef(null);
  if (scene.cover) return <div className="tour-screen"><Cover scene={scene} step={step} /></div>;
  const { table, note } = scene;
  return (
    <div className="tour-screen" ref={root}>
      <div className="tour-top">
        <b>HSC eProcurement</b>
        {TABS.map((t) => <span key={t} className={t === scene.tab ? 'on' : ''}>{t}</span>)}
      </div>
      <div className="tour-body">
        <div className="tour-head">
          <h3>{scene.title}</h3>
          <small>Dữ liệu minh họa</small>
          {scene.button && (
            <span className={`tour-btn ${step === scene.press ? 'press' : ''}`} data-at={scene.press}>{scene.button}</span>
          )}
        </div>
        {scene.stage !== undefined && (
          <ol className="tour-flow">
            {STAGES.map((s, i) => <li key={s} className={i < scene.stage ? 'done' : i === scene.stage ? 'now' : ''}>{s}</li>)}
          </ol>
        )}
        {scene.kpis && (
          <div className="tour-kpis">
            {scene.kpis.map(([label, value], i) => <div key={label} style={{ '--i': i }}><small>{label}</small><strong>{value}</strong></div>)}
          </div>
        )}
        {scene.form && (
          <div className="tour-form">
            {scene.form.map(([label, value], i) => (
              <div key={label} style={{ '--i': i }} data-at={i === 2 ? 0 : undefined}><small>{label}</small><span className={i === 3 && step >= 2 ? 'bad' : ''}>{value}</span></div>
            ))}
          </div>
        )}
        {table && (
          <table>
            <thead><tr>{table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {table.rows.map((row, r) => {
                const at = Object.keys(table.mark || {}).filter((k) => table.mark[k] === r);
                return (
                  <tr key={r} style={{ '--i': r }} data-at={at.join(' ') || undefined} className={at.includes(String(step)) ? 'hi' : ''}>
                    {row.map((v, c) => <td key={c}><Cell value={v} /></td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {note && step >= note.at && <p className={`tour-note ${note.tone}`} data-at={note.at}>{note.text}</p>}
      </div>
      <Cursor root={root} step={step} />
    </div>
  );
}
