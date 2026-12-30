import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Alerts, PageHead, Req } from '../ui';

const API = '/review/mail-settings';
const MODE_LABEL = { off: 'Tắt', mock: 'Giả lập', ews: 'Exchange EWS', imap_smtp: 'IMAP + SMTP' };

const time = (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-');

const toForm = (d) => ({
  mode: d.mode,
  mailAddress: d.mailAddress || '',
  username: d.username || '',
  domain: d.domain || '',
  password: '',
  ews: { url: d.ews?.url || '', auth: d.ews?.auth || 'ntlm' },
  imap: { host: d.imap?.host || '', port: d.imap?.port ?? 993, security: d.imap?.security || 'tls' },
  smtp: { host: d.smtp?.host || '', port: d.smtp?.port ?? 587, security: d.smtp?.security || 'starttls' },
  caCert: d.caCert || '',
  pollSeconds: d.pollSeconds ?? 60,
  maxMessageMb: d.maxMessageMb ?? 70,
});

const toBody = (f) => ({
  ...f,
  mailAddress: f.mailAddress.trim(),
  username: f.username.trim(),
  domain: f.domain.trim(),
  ews: { ...f.ews, url: f.ews.url.trim() },
  imap: { ...f.imap, host: f.imap.host.trim(), port: Number(f.imap.port) },
  smtp: { ...f.smtp, host: f.smtp.host.trim(), port: Number(f.smtp.port) },
  caCert: f.caCert.trim(),
  pollSeconds: Number(f.pollSeconds),
  maxMessageMb: Number(f.maxMessageMb),
});

// Đổi máy chủ hoặc tài khoản thì không được dùng lại mật khẩu đã lưu.
const target = (f) => {
  const b = toBody(f);
  return JSON.stringify([b.ews.url, b.imap, b.smtp, b.caCert, b.username, b.domain]);
};

function Status({ data }) {
  const s = data.status || {};
  const items = [
    ['Chế độ đang lưu', MODE_LABEL[data.mode] || data.mode],
    ['Lần nhận gần nhất', time(s.lastPollAt)],
    ['Kết quả', s.lastPollOk == null
      ? <span className="badge">Chưa chạy</span>
      : <span className={`badge ${s.lastPollOk ? 'ACTIVE' : 'REJECTED'}`}>{s.lastPollOk ? 'Thành công' : 'Lỗi'}</span>],
    ['Lỗi gần nhất', s.lastError || '-'],
    ['Thư nhận gần nhất', typeof s.lastReceived === 'number' ? `${s.lastReceived} thư` : time(s.lastReceived)],
    ['Gửi thư gần nhất', time(s.lastSentAt)],
    ['Thư chờ gửi', s.queued ?? '-'],
    ['Thư gửi lỗi', s.failed ?? '-'],
  ];
  return (
    <div className="card">
      <h3>Trạng thái</h3>
      <dl className="info-grid">
        {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {data.updatedAt && <small>Cấu hình cập nhật lúc {time(data.updatedAt)}{data.updatedByName ? ` bởi ${data.updatedByName}` : ''}.</small>}
    </div>
  );
}

function ServerFields({ title, value, onChange, hostHint, portHint }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <>
      <h4 className="full">{title}</h4>
      <label><span>Máy chủ<Req /></span>
        <input required value={value.host} onChange={set('host')} />
        <small>{hostHint}</small>
      </label>
      <label><span>Cổng<Req /></span>
        <input required type="number" min={1} max={65535} value={value.port} onChange={set('port')} />
        <small>{portHint}</small>
      </label>
      <label>Bảo mật
        <select value={value.security} onChange={set('security')}>
          <option value="tls">TLS</option>
          <option value="starttls">STARTTLS</option>
        </select>
      </label>
    </>
  );
}

export default function MailSettings() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState('');
  const [test, setTest] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const d = await api(API);
    setData(d);
    setForm(toForm(d));
  }, []);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  const run = async (name, fn) => {
    setBusy(name);
    setError('');
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };

  if (!form) {
    return (
      <>
        <PageHead title="Kết nối email" note={error ? '' : 'Đang tải...'} />
        <Alerts error={error} />
      </>
    );
  }

  const change = (next) => { setForm(next); setTest(null); setMsg(''); };
  const set = (k) => (e) => change({ ...form, [k]: e.target.value });
  const saved = toForm(data);
  const dirty = JSON.stringify(toBody(form)) !== JSON.stringify(toBody(saved));
  const isEws = form.mode === 'ews';
  const isImap = form.mode === 'imap_smtp';
  const real = isEws || isImap;
  const mustReenter = real && data.hasPassword && !form.password && target(form) !== target(saved);

  const save = (e) => {
    e.preventDefault();
    void run('save', async () => {
      await api(API, { method: 'PUT', body: toBody(form) });
      await load();
      setMsg('Đã lưu.');
    });
  };

  const check = () => {
    setTest(null);
    void run('test', async () => setTest(await api(`${API}/test`, { method: 'POST', body: toBody(form) })));
  };

  const sendTest = (e) => {
    e.preventDefault();
    void run('send', async () => {
      const r = await api(`${API}/test-send`, { method: 'POST', body: { to: to.trim() } });
      if (r.ok) setMsg(r.message || 'Đã gửi thư thử.');
      else setError(r.message || 'Gửi thư thử không thành công.');
      setData(await api(API));
    });
  };

  const poll = () => void run('poll', async () => {
    const r = await api(`${API}/poll`, { method: 'POST' });
    if (r.ok) setMsg(r.message || `Đã nhận ${r.received} thư.`);
    else setError(r.message || 'Nhận thư không thành công.');
    setData(await api(API));
  });

  return (
    <>
      <PageHead title="Kết nối email" note="Gửi và nhận thư của cổng rà soát hồ sơ qua Exchange Server 2016." />
      <Alerts error={error} msg={msg} />
      {!data.secretKeyReady && (
        <div className="alert warn" role="alert">Máy chủ chưa có khóa MAIL_SECRET_KEY (tối thiểu 32 ký tự) nên không lưu được mật khẩu. Liên hệ người quản trị hạ tầng.</div>
      )}
      <Status data={data} />

      <form className="card" onSubmit={save}>
        <h3>Cấu hình</h3>
        <fieldset className="form-grid" disabled={!!busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <label>Chế độ
            <select value={form.mode} onChange={set('mode')}>
              <option value="off">Tắt</option>
              {(data.mockAllowed || form.mode === 'mock') && <option value="mock" disabled={!data.mockAllowed}>Giả lập</option>}
              <option value="ews">Exchange EWS</option>
              <option value="imap_smtp">IMAP + SMTP</option>
            </select>
            <small>Chọn giao thức theo hướng dẫn của IT.</small>
          </label>

          {real && (
            <>
              <label><span>Địa chỉ hộp thư<Req /></span>
                <input required type="email" value={form.mailAddress} onChange={set('mailAddress')} />
                <small>Hộp thư dùng để nhận hồ sơ và gửi thông báo.</small>
              </label>
              <label><span>Tên đăng nhập<Req /></span>
                <input required autoComplete="off" value={form.username} onChange={set('username')} />
                <small>Tài khoản được phép truy cập hộp thư.</small>
              </label>
              <label>Domain
                <input value={form.domain} onChange={set('domain')} />
                <small>Domain AD, để trống nếu tên đăng nhập đã có domain.</small>
              </label>
              <label>Mật khẩu
                <input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder={data.hasPassword ? 'Đã lưu' : ''} />
                <small>Để trống để giữ mật khẩu đã lưu. Đổi máy chủ hoặc tài khoản thì phải nhập lại.</small>
              </label>
              {mustReenter && <div className="alert warn full">Máy chủ hoặc tài khoản đã đổi: hãy nhập lại mật khẩu.</div>}
            </>
          )}

          {isEws && (
            <>
              <label className="full"><span>Địa chỉ EWS<Req /></span>
                <input required type="url" pattern="https://.*" value={form.ews.url} onChange={(e) => change({ ...form, ews: { ...form.ews, url: e.target.value } })} />
                <small>Dạng https://&lt;máy chủ&gt;/EWS/Exchange.asmx</small>
              </label>
              <label>Xác thực
                <select value={form.ews.auth} onChange={(e) => change({ ...form, ews: { ...form.ews, auth: e.target.value } })}>
                  <option value="ntlm">NTLM</option>
                  <option value="basic">Basic</option>
                </select>
                <small>Exchange nội bộ thường dùng NTLM.</small>
              </label>
            </>
          )}

          {isImap && (
            <>
              <ServerFields title="Nhận thư (IMAP)" value={form.imap} onChange={(imap) => change({ ...form, imap })} hostHint="Tên máy chủ IMAP do IT cấp." portHint="Thường là 993 với TLS." />
              <ServerFields title="Gửi thư (SMTP)" value={form.smtp} onChange={(smtp) => change({ ...form, smtp })} hostHint="Tên máy chủ SMTP do IT cấp." portHint="Thường là 587 với STARTTLS." />
            </>
          )}

          {real && (
            <>
              <label className="full">Chứng chỉ CA nội bộ (PEM, không bắt buộc)
                <textarea rows={5} spellCheck={false} value={form.caCert} onChange={set('caCert')} placeholder="-----BEGIN CERTIFICATE-----" />
                <small>Dán khi máy chủ dùng chứng chỉ do CA nội bộ cấp. Chứng chỉ TLS luôn được kiểm tra.</small>
              </label>
              <label>Chu kỳ nhận thư (giây)
                <input required type="number" min={30} max={3600} value={form.pollSeconds} onChange={set('pollSeconds')} />
                <small>Từ 30 đến 3600.</small>
              </label>
              <label>Dung lượng thư tối đa (MB)
                <input required type="number" min={1} max={100} value={form.maxMessageMb} onChange={set('maxMessageMb')} />
                <small>Từ 1 đến 100.</small>
              </label>
            </>
          )}
        </fieldset>

        {test && (
          <div aria-live="polite">
            <div className={`alert ${test.ok ? 'ok' : 'error'}`}>{test.ok ? 'Kết nối thành công.' : 'Kết nối không thành công.'}</div>
            {(test.steps || []).map((s) => (
              <div key={s.name} className="file-row">
                <span><b>{s.name}</b>{s.message && <small>{s.message}</small>}</span>
                <span className={`badge ${s.ok ? 'ACTIVE' : 'REJECTED'}`}>{s.ok ? 'Đạt' : 'Lỗi'}</span>
              </div>
            ))}
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="outline" disabled={!!busy || !real} data-why="Chọn máy chủ thư thật để kiểm tra kết nối." onClick={check}>{busy === 'test' ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}</button>
          <button type="submit" disabled={!!busy || !dirty} data-why="Chưa có thay đổi để lưu.">{busy === 'save' ? 'Đang lưu...' : 'Lưu'}</button>
        </div>
      </form>

      <form className="card" onSubmit={sendTest}>
        <h3>Gửi và nhận thử</h3>
        <small>{dirty ? 'Lưu thay đổi trước khi gửi thử hoặc nhận thư.' : 'Dùng cấu hình đã lưu.'}</small>
        <div className="row">
          <label>Người nhận thư thử
            <input required type="email" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button type="submit" disabled={!!busy || dirty || data.mode === 'off' || !to.trim()} data-why="Lưu cấu hình, bật thư và nhập địa chỉ nhận trước.">{busy === 'send' ? 'Đang gửi...' : 'Gửi thư thử'}</button>
          <button type="button" className="outline" disabled={!!busy || dirty || data.mode === 'off'} data-why="Lưu cấu hình và bật thư trước khi nhận." onClick={poll}>{busy === 'poll' ? 'Đang nhận...' : 'Nhận thư ngay'}</button>
        </div>
      </form>
    </>
  );
}
