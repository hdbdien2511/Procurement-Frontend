import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Icon } from '../icons';
import { notify } from '../notify';
import { STATUS_LABEL, Badge } from '../status';
import { Alerts, DataTable, Modal, PageHead, Skeleton } from '../ui';
import { isMine, isStuck, promptFor, stageProgress } from './roadmapModel';

const FILTERS = [
  ['all', 'Tất cả', () => true],
  ['doing', 'Đang làm', (t) => t.status === 'DOING'],
  ['mine', 'Chờ tôi', isMine],
  ['blocked', 'Bị chặn', (t) => t.status === 'BLOCKED'],
];
const code = (status) => `RM_${status}`;
const when = (d) => new Date(d).toLocaleString('vi-VN');

// Bản chạy qua HTTP không có navigator.clipboard nên cần cách chép dự phòng.
async function copyText(text) {
  if (window.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* thử cách dự phòng */ }
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.className = 'copy-area';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

export default function Roadmap() {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');
  const [alarm, setAlarm] = useState(false);
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const closeAlarm = useCallback(() => setAlarm(false), []);
  const closeManual = useCallback(() => setManual(''), []);

  const load = useCallback(() => api('/roadmap').then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)), []);
  useEffect(() => {
    void load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);

  const mark = async (task, done) => {
    setBusy(true);
    try {
      await api('/roadmap/marks', { method: 'POST', body: { code: task.code, done } });
      notify(done ? 'Đã ghi nhận. Agent sẽ kiểm lại trước khi đổi trạng thái.' : 'Đã bỏ đánh dấu.', 'ok');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      await api('/roadmap/file', { method: 'POST', body: { content: await file.text() } });
      notify('Đã tải tệp roadmap.', 'ok');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const uploadButton = (
    <label className="btn file-btn">
      <Icon name="upload" size={16} /> Tải tệp roadmap.md
      <input type="file" accept=".md,text/markdown" disabled={busy} onChange={(e) => void upload(e)} />
    </label>
  );

  const copy = async (task) => {
    const text = promptFor(task, STATUS_LABEL[code(task.status)]);
    if (await copyText(text)) notify('Đã chép prompt.', 'ok');
    else setManual(text);
  };
  const promptButton = (t) => (
    <button type="button" className="outline" onClick={() => void copy(t)}><Icon name="clip" size={16} /> Chép prompt</button>
  );

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;
  if (!data.configured || !data.found) {
    return (
      <>
        <PageHead title="Roadmap">{uploadButton}</PageHead>
        <Alerts error={error} />
        <div className="alert warn">
          {data.configured
            ? 'Tệp roadmap.md đang dùng không có bảng việc. Tải lên bản mới có mục "Bảng việc theo dõi".'
            : 'Chưa có tệp roadmap.md. Bấm "Tải tệp roadmap.md" rồi chọn tệp trong thư mục docs/03-san-pham của dự án.'}
        </div>
      </>
    );
  }

  const { tasks } = data;
  const stuck = tasks.filter(isStuck);
  const mine = tasks.filter((t) => t.need && t.status !== 'DONE');
  const open = tasks.filter((t) => t.status !== 'DONE' && t.agent);
  const rows = tasks.filter(FILTERS.find(([key]) => key === filter)[2]);

  return (
    <>
      <PageHead title="Roadmap" note={`Theo tệp roadmap.md, sửa lần cuối ${when(data.updatedAt)}`}>
        <button type="button" className="icon-btn bell" onClick={() => setAlarm(true)} aria-label={`Chuông báo: ${stuck.length} việc đang kẹt`} title={`Chuông báo: ${stuck.length} việc đang kẹt`}>
          <Icon name="bell" />{stuck.length > 0 && <b>{stuck.length}</b>}
        </button>
        <button type="button" className="outline" onClick={() => void load()}>Tải lại</button>
        {uploadButton}
      </PageHead>
      <Alerts error={error} />

      <div className="card">
        <h3>Tiến độ theo giai đoạn</h3>
        {stageProgress(tasks).map((s) => (
          <div key={s.name} className="stage-row">
            <span>{s.name}</span>
            <progress value={s.done} max={s.total} aria-label={s.name} />
            <b>{`${s.done}/${s.total} việc`}</b>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Việc cần tôi làm</h3>
        {!mine.length && <p className="muted">Không có việc nào đang chờ bạn.</p>}
        {mine.map((t) => (
          <div key={t.code} className="todo-row">
            <div>
              <b>{`${t.code} · ${t.title}`}</b>
              <p>{t.need}</p>
              {t.mark && <small className="muted">{`${t.mark.doneBy} báo đã làm lúc ${when(t.mark.doneAt)}, chờ agent xác nhận.`}</small>}
            </div>
            {t.mark
              ? <button type="button" className="outline" disabled={busy} data-why="Đang xử lý." onClick={() => void mark(t, false)}>Bỏ đánh dấu</button>
              : <button type="button" disabled={busy} data-why="Đang xử lý." onClick={() => void mark(t, true)}><Icon name="check" size={16} /> Đã làm</button>}
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Agent đang làm gì</h3>
        {!open.length && <p className="muted">Không có việc nào đang mở.</p>}
        {open.length > 0 && (
          <table className="list-table">
            <thead><tr><th>Agent</th><th>Việc</th><th className="c-status">Trạng thái</th></tr></thead>
            <tbody>
              {[...open].sort((a, b) => a.agent.localeCompare(b.agent, 'vi')).map((t) => (
                <tr key={t.code}><td>{t.agent}</td><td>{`${t.code} · ${t.title}`}</td><td><Badge status={code(t.status)} /></td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <DataTable
        rowKey="code"
        rows={rows}
        empty="Không có việc nào khớp bộ lọc."
        filters={(
          <div className="pills" role="group" aria-label="Lọc theo trạng thái">
            {FILTERS.map(([key, label, match]) => (
              <button key={key} type="button" className={`pill ${filter === key ? 'on' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label} <b>{tasks.filter(match).length}</b>
              </button>
            ))}
          </div>
        )}
        columns={[
          { key: 'code', label: 'Mã' },
          { key: 'title', label: 'Việc', wrap: true, render: (t) => <>{t.title}<br /><small className="muted">{t.stage}</small></> },
          { key: 'agent', label: 'Agent' },
          { key: 'status', label: 'Trạng thái', value: (t) => STATUS_LABEL[code(t.status)], render: (t) => <Badge status={code(t.status)} /> },
          { key: 'missing', label: 'Còn thiếu', wrap: true, value: (t) => t.missing || '-' },
          { key: 'evidence', label: 'Bằng chứng', wrap: true, value: (t) => t.evidence || '-' },
        ]}
        actions={promptButton}
      />

      {alarm && (
        <Modal title="Việc đang kẹt" drawer onClose={closeAlarm}>
          {!stuck.length && <p>Không có việc nào đang kẹt.</p>}
          {stuck.map((t) => (
            <div key={t.code} className="card">
              <h4>{`${t.code} · ${t.title}`}</h4>
              <Badge status={code(t.status)} />
              <dl className="info-grid">
                <div><dt>Agent</dt><dd>{t.agent || '-'}</dd></div>
                <div><dt>Giai đoạn</dt><dd>{t.stage || '-'}</dd></div>
                <div><dt>Còn thiếu</dt><dd>{t.missing || 'Chưa ghi tiêu chí.'}</dd></div>
                <div><dt>Cần bạn làm</dt><dd>{t.need || '-'}</dd></div>
                <div><dt>Bằng chứng</dt><dd>{t.evidence || '-'}</dd></div>
              </dl>
              {promptButton(t)}
            </div>
          ))}
        </Modal>
      )}

      {manual && (
        <Modal title="Chép prompt" onClose={closeManual}>
          <p>Trình duyệt không cho chép tự động. Chọn toàn bộ rồi nhấn Ctrl+C.</p>
          <textarea readOnly rows={14} value={manual} onFocus={(e) => e.target.select()} autoFocus aria-label="Prompt" />
        </Modal>
      )}
    </>
  );
}
