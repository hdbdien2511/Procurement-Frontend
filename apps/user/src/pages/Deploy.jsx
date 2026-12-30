import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Badge } from '../status';
import { Alerts, Modal, PageHead, Req, Skeleton } from '../ui';

const when = (d) => (d ? new Date(d).toLocaleString('vi-VN') : '-');
const REPO = { backend: 'Backend', frontend: 'Giao diện' };

function Changes({ changes, migrations }) {
  return (
    <>
      {Object.entries(REPO).map(([key, label]) => (
        <div key={key}>
          <h4>{label} ({changes[key].length} thay đổi)</h4>
          {changes[key].length
            ? <ul className="file-list">{changes[key].map((c) => <li key={c}>{c}</li>)}</ul>
            : <small>Không đổi.</small>}
        </div>
      ))}
      <h4>Thay đổi cơ sở dữ liệu</h4>
      <small>{migrations.length ? migrations.join(', ') : 'Không có.'}</small>
    </>
  );
}

export default function Deploy() {
  const [data, setData] = useState(null);
  const [action, setAction] = useState(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const close = useCallback(() => { setAction(null); setPassword(''); setError(''); }, []);

  // Trong lúc triển khai API khởi động lại, lỗi đọc tạm thời được bỏ qua.
  const load = useCallback(() => api('/deploy').then(setData).catch((e) => setData((old) => { if (!old) setError(e.message); return old; })), []);
  const running = data?.history?.[0]?.status === 'RUNNING';
  const waiting = !!data?.pending || running;
  useEffect(() => {
    void load();
    const timer = setInterval(load, waiting ? 5000 : 60000);
    return () => clearInterval(timer);
  }, [load, waiting]);

  const send = async (body, ok) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await api('/deploy', { method: 'POST', body });
      setMsg(ok);
      close();
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;
  if (!data.configured) {
    return (
      <>
        <PageHead title="Phiên bản và triển khai" />
        <div className="alert warn">Máy chủ chưa cài trình triển khai. Cài theo mục 15 trong README của Procurement-Infra rồi mở lại trang này.</div>
      </>
    );
  }

  const stale = Date.now() - new Date(data.checkedAt) > 15 * 60000;
  const isProd = data.env === 'prod';
  const newest = data.releases[0]?.version;
  const askDeploy = (version) => setAction({ action: 'deploy', version });

  return (
    <>
      <PageHead title="Phiên bản và triển khai" note={`Môi trường ${isProd ? 'Prod' : 'Dev'} · kiểm tra lần cuối ${when(data.checkedAt)}`}>
        {newest && newest !== data.current && (
          <button disabled={busy || waiting} data-why="Đang có lệnh chờ xử lý, vui lòng đợi." onClick={() => askDeploy(newest)}>Cập nhật lên {newest}</button>
        )}
        <button className="outline" disabled={busy || waiting} data-why="Đang có lệnh chờ xử lý, vui lòng đợi." onClick={() => void send({ action: 'check' }, 'Đã yêu cầu kiểm tra bản mới.')}>Kiểm tra bản mới</button>
        {!isProd && (
          <button className="outline" disabled={busy || waiting} data-why="Đang có lệnh chờ xử lý, vui lòng đợi." onClick={() => setAction({ action: 'auto', enabled: !data.auto })}>
            {data.auto ? 'Tắt tự động cập nhật' : 'Bật tự động cập nhật'}
          </button>
        )}
      </PageHead>
      <Alerts error={action ? '' : error || data.error} msg={msg} />
      {stale && !running && <div className="alert warn">Trình triển khai không phản hồi quá 15 phút. Kiểm tra dịch vụ procurement-deploy trên máy chủ.</div>}
      {data.pending && <div className="alert warn">Yêu cầu đang chờ trình triển khai nhận.</div>}
      {running && <div className="alert warn">Đang triển khai {data.history[0].version}: {data.history[0].step}. Hệ thống có thể gián đoạn ít phút.</div>}

      <div className="card">
        <dl className="info-grid">
          <div><dt>Phiên bản đang chạy</dt><dd><b>{data.current || 'Chưa triển khai qua trang này'}</b></dd></div>
          <div><dt>Tự động cập nhật</dt><dd>{data.auto ? 'Đang bật' : 'Tắt'}</dd></div>
        </dl>
      </div>

      <div className="card">
        <h3>Phiên bản (10 bản gần nhất)</h3>
        {!data.releases.length && <p className="muted">Chưa có tag phiên bản nào ở cả hai kho mã.</p>}
        {data.releases.map((r) => (
          <details key={r.version} className="version-item">
            <summary>
              <b>{r.version}</b> <span className="muted">{when(r.date)}</span>
              {r.version === data.current
                ? <Badge status="ACTIVE" />
                /* Nằm trong summary: chặn mặc định để bấm nút không đóng mở phần chi tiết. */
                : <button type="button" className="outline version-run" disabled={busy || waiting} data-why="Đang có lệnh chờ xử lý, vui lòng đợi." onClick={(e) => { e.preventDefault(); askDeploy(r.version); }}>Cập nhật</button>}
            </summary>
            <Changes changes={r.changes} migrations={r.migrations} />
          </details>
        ))}
      </div>

      <div className="card">
        <h3>Lịch sử triển khai (10 lần gần nhất)</h3>
        {!data.history.length && <p className="muted">Chưa có lần triển khai nào.</p>}
        {data.history.map((x) => (
          <details key={x.startedAt + x.version} className="version-item">
            <summary>
              <b>{x.version}</b> <Badge status={x.status} />
              <span className="muted">{when(x.startedAt)} · {x.trigger === 'auto' ? 'Tự động' : x.requestedBy}</span>
            </summary>
            <dl className="info-grid">
              <div><dt>Bản trước</dt><dd>{x.previous || '-'}</dd></div>
              <div><dt>Kết thúc</dt><dd>{when(x.finishedAt)}</dd></div>
            </dl>
            {x.error && <div className="alert error">{x.error}</div>}
            <Changes changes={x.changes} migrations={x.migrations} />
            <h4>Nhật ký</h4>
            <pre className="code">{x.log.join('\n')}</pre>
          </details>
        ))}
      </div>

      {action && (
        <Modal title={action.action === 'deploy' ? `Triển khai ${action.version}` : `${action.enabled ? 'Bật' : 'Tắt'} tự động cập nhật`} onClose={close}>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void send({ ...action, password }, 'Đã gửi yêu cầu.'); }}>
            <p className="full">
              {action.action === 'deploy'
                ? 'Hệ thống sẽ sao lưu cơ sở dữ liệu, cập nhật mã và khởi động lại. Người dùng có thể bị gián đoạn. Nếu chọn bản cũ hơn, thay đổi cơ sở dữ liệu không được hoàn tác.'
                : action.enabled ? 'Mỗi khi có tag phiên bản mới, hệ thống tự triển khai mà không hỏi lại.' : 'Phiên bản mới chỉ được triển khai khi bạn bấm.'}
            </p>
            <label className="full"><span>Mật khẩu của bạn<Req /></span><input required autoFocus type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <div className="full"><Alerts error={error} /></div>
            <div className="full form-actions">
              <button type="button" className="outline" onClick={close}>Hủy</button>
              <button type="submit" disabled={busy || !password} data-why="Nhập mật khẩu để xác nhận.">{action.action === 'deploy' ? 'Triển khai' : 'Xác nhận'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
