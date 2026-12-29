import { useState } from 'react';
import { Badge } from '../status';

const VIEW_KEY = 'feedbackActivityView';
const VIEWS = [['steps', 'Theo bước'], ['timeline', 'Dòng thời gian'], ['table', 'Bảng']];
const STAGE = {
  NEW: 'Tiếp nhận',
  IN_PROGRESS: 'Đang xử lý',
  NEED_INFO: 'Chờ bổ sung',
  RESOLVED: 'Đã xử lý',
  REJECTED: 'Từ chối',
  CLOSED: 'Đóng',
};

const when = (d) => new Date(d).toLocaleString('vi-VN');
const actor = (e) => e.actorName || 'Quản trị hệ thống';

// Một lần cập nhật sinh nhiều sự kiện cùng người, cùng thời điểm: gộp thành một mục.
function toEntries(events) {
  const entries = [];
  let status = 'NEW';
  for (const e of events) {
    if (e.kind === 'STATUS') status = e.toStatus;
    const last = entries[entries.length - 1];
    if (last && last.createdAt === e.createdAt && last.actorName === actor(e)) {
      last.events.push(e);
      last.status = status;
    } else {
      entries.push({ id: e.id, createdAt: e.createdAt, actorName: actor(e), status, events: [e] });
    }
  }
  return entries;
}

// Các mục liên tiếp cùng trạng thái là một bước. Mở lại thì tạo bước mới.
function toStages(entries) {
  const stages = [];
  for (const entry of entries) {
    const last = stages[stages.length - 1];
    if (last && last.status === entry.status) last.entries.push(entry);
    else stages.push({ id: entry.id, status: entry.status, entries: [entry] });
  }
  return stages;
}

function Action({ e }) {
  if (e.kind === 'CREATED') return <span>gửi báo lỗi</span>;
  if (e.kind === 'ASSIGN') return <span>{`giao xử lý: ${e.body}`}</span>;
  if (e.kind === 'STATUS') {
    return <span><span>chuyển trạng thái:</span> <Badge status={e.fromStatus} /> → <Badge status={e.toStatus} /></span>;
  }
  return <span>{e.internal ? 'ghi chú nội bộ' : 'trao đổi'}</span>;
}

function Entry({ entry }) {
  const internal = entry.events.some((e) => e.internal);
  return (
    <div className={`act-entry${internal ? ' internal' : ''}`}>
      <div className="act-head">
        <b>{entry.actorName}</b>
        <time>{when(entry.createdAt)}</time>
      </div>
      {entry.events.map((e) => (
        <div key={e.id} className="act-line">
          <Action e={e} />
          {e.kind === 'COMMENT' && <div className="act-note pre">{e.body}</div>}
        </div>
      ))}
    </div>
  );
}

export default function FeedbackActivity({ events }) {
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || 'steps');
  const pick = (v) => {
    localStorage.setItem(VIEW_KEY, v);
    setView(v);
  };
  const entries = toEntries(events);

  return (
    <section>
      <div className="act-bar">
        <h4>Hoạt động xử lý</h4>
        <div className="tabs" role="group" aria-label="Cách hiển thị">
          {VIEWS.map(([v, label]) => (
            <button type="button" key={v} className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => pick(v)}>{label}</button>
          ))}
        </div>
      </div>

      {view === 'table' ? (
        <div className="table-scroll act-table">
          <table>
            <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th><th>Nội dung</th></tr></thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td>{when(e.createdAt)}</td>
                  <td>{actor(e)}</td>
                  <td><Action e={e} /></td>
                  <td className="pre">{e.kind === 'COMMENT' ? e.body : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : view === 'timeline' ? (
        <ol className="act-rail">
          {entries.map((entry) => <li key={entry.id}><Entry entry={entry} /></li>)}
        </ol>
      ) : (
        <ol className="act-rail numbered">
          {toStages(entries).map((stage, i) => (
            <li key={stage.id}>
              <b className="act-num">{i + 1}</b>
              <h5>{STAGE[stage.status]}</h5>
              {stage.entries.map((entry) => <Entry key={entry.id} entry={entry} />)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
