import ProcurementArt from '../ProcurementArt';
import { VIEWS } from './views';

const TABS = ['Tổng quan', 'Ngân sách', 'Chi tiêu', 'Nhà cung cấp', 'Rà soát hồ sơ', 'Hệ thống'];
// Ảnh chụp thật (nếu có) thay cho màn dựng lại, khớp theo tên tệp.
const SHOTS = Object.fromEntries(
  Object.entries(import.meta.glob('../../assets/intro/*.{png,jpg,webp}', { eager: true, query: '?url', import: 'default' }))
    .map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]),
);

function Mock({ view, mark }) {
  return (
    <>
      <div className="ap-top">
        <b>HSC eProcurement</b>
        {TABS.map((t) => <span key={t} className={t === view.tab ? 'on' : ''}>{t}</span>)}
      </div>
      <div className="ap-body">
        <div className="ap-head">
          <h4>{view.title}</h4>
          {view.unit && <small>{view.unit}</small>}
          {view.action && <span className="ap-btn">{view.action}</span>}
        </div>
        {view.fields && (
          <div className="ap-fields">
            {view.fields.map(([label, value]) => <p key={label}><small>{label}</small><b>{value}</b></p>)}
          </div>
        )}
        {view.rows && (
          <table>
            <thead><tr>{view.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {view.rows.map((row, r) => (
                <tr key={row.join()} className={r === mark ? 'hi' : ''}>
                  {row.map((v, c) => <td key={c}>{Array.isArray(v) ? <span className={`ap-tag ${v[0]}`}>{v[1]}</span> : v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {view.alert && <p className="ap-alert">{view.alert}</p>}
      </div>
    </>
  );
}

function Cover({ scene, step }) {
  return (
    <div className="fx fx-cover">
      <div>
        <small>HSC · Công ty Cổ phần Chứng khoán TP.HCM</small>
        <h3>{scene.title}</h3>
        <i />
        <ul className={step >= 0 ? 'in' : ''}>{scene.points.map((p, i) => <li key={p} style={{ '--i': i }}>{p}</li>)}</ul>
      </div>
      <ProcurementArt />
    </div>
  );
}

// Một cảnh trên khung 960×540, khung ngoài thu phóng cho vừa chỗ.
export default function Screen({ scene, step }) {
  if (scene.kind === 'cover') return <Cover scene={scene} step={step} />;
  const names = [...new Set(scene.views)];
  const current = scene.views[step];
  return (
    <div className="fx fx-part">
      <div className="fx-side">
        <span className="fx-no">{scene.no}</span>
        <h3>{scene.title}</h3>
        <i />
        <ul>{scene.points.map((p, i) => <li key={p} className={i <= step ? 'in' : ''}>{p}</li>)}</ul>
      </div>
      <div className="fx-window">
        {names.map((name) => {
          const on = name === current;
          // Màn đang ẩn giữ dòng làm nổi của lần hiện gần nhất để không nhấp nháy khi mờ đi.
          const mark = scene.marks[on ? step : scene.views.lastIndexOf(name)];
          return (
            <div key={name} className={`ap ${on ? 'on' : ''}`}>
              {SHOTS[name] ? <img src={SHOTS[name]} alt="" /> : <Mock view={VIEWS[name]} mark={mark} />}
            </div>
          );
        })}
      </div>
      <small className="fx-note">{SHOTS[current] ? 'HSC eProcurement' : 'Màn hình minh họa · dữ liệu giả'}</small>
    </div>
  );
}
