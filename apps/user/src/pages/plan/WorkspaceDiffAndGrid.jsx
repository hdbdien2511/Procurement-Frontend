import { money } from '../../api';
import Versions from '../Versions';
import CompareGrid from './CompareGrid';
import { dayTime } from './flow';

const TABS = [['compare', 'Bản so sánh'], ['grid', 'Bảng chi tiết (L8_Code)'], ['history', 'Lịch sử phiên bản']];

// Cột giữa của Mẫu 03. children là nội dung tab Bảng chi tiết (xem hoặc nhập số).
export default function WorkspaceDiffAndGrid({ d, division, shown, onTab, children }) {
  return (
    <div className="ws-col ws-main">
      <h3 className="ws-title">Bàn làm việc và so sánh</h3>
      <div className="tabs">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" className={shown === key ? 'on' : ''} aria-pressed={shown === key} onClick={() => onTab(key)}>{label}</button>
        ))}
      </div>

      {/* Ẩn thay vì gỡ để không mất số đang nhập khi đổi tab. */}
      <div hidden={shown !== 'compare'}>
        <CompareGrid d={d} division={division} />
        {d.versions.length > 0 && <Versions versions={d.versions} lines={d.lines} />}
      </div>
      <div hidden={shown !== 'grid'}>{children}</div>
      <div hidden={shown !== 'history'}>
        <section className="card">
          {!d.versions.length && <p className="muted">Chưa có phiên bản cũ. Phiên bản được lưu khi phiếu bị trả lại hoặc bị điều chỉnh số.</p>}
          <ul className="version-list">
            {d.versions.map((v) => (
              <li key={v.version}>
                <b>{`v${v.version} - ${v.createdBy}`}</b>
                <small>{dayTime(v.createdAt)}</small>
                <small>{`${money(v.total)} VND`}</small>
                {v.reason && <p>{v.reason}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
