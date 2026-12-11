import { useEffect, useState } from 'react';
import { api } from '../api';
import logo from '../assets/hsc-logo.png';
import { useAuth } from '../auth';
import heroPhoto from '../assets/login-hero.jpg';

const SERVICES = ['Công nghệ thông tin', 'Tư vấn và kiểm toán', 'Dữ liệu thị trường', 'Văn phòng và vận hành'];
const REMEMBER_KEY = 'eproc.username';

export default function Login() {
  const { login, loginSso } = useAuth();
  const [username, setUsername] = useState(() => localStorage.getItem(REMEMBER_KEY) || '');
  const [remember, setRemember] = useState(() => Boolean(localStorage.getItem(REMEMBER_KEY)));
  const [password, setPassword] = useState('');
  const [ssoMock, setSsoMock] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);

  useEffect(() => {
    api('/auth/config')
      .then((c) => setSsoMock(c.ssoMock))
      .catch(() => setSsoMock(false));
  }, []);

  const run = async (action) => {
    setError('');
    setBusy(true);
    try {
      await action();
      if (remember) localStorage.setItem(REMEMBER_KEY, username.trim());
      else localStorage.removeItem(REMEMBER_KEY);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    void run(() => login(username.trim(), password));
  };

  return (
    <div className="login-page">
      <section className="hero">
        <img className="hero-photo" src={heroPhoto} alt="Nhóm nhân sự rà soát hồ sơ trong phòng họp nhìn ra khu tài chính" />
        <div className="hero-copy">
          <h1>Mua sắm dịch vụ <br />minh bạch, đúng thẩm quyền</h1>
          <p>Từ đề xuất, so sánh báo giá, phê duyệt đến hợp đồng và thanh toán.</p>
          <ul aria-label="Nhóm dịch vụ">
            {SERVICES.map((name) => <li key={name}>{name}</li>)}
          </ul>
        </div>
      </section>
      <main className="login-side">
        <form className="login-form" onSubmit={submit}>
          <img src={logo} alt="HSC" />
          <h2>Đăng nhập eProcurement</h2>
          <p className="lead">Dùng tài khoản được cấp cho bạn tại HSC.</p>
          <label>
            Tên đăng nhập
            <input value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus={!username} autoComplete="username" />
          </label>
          <label>
            Mật khẩu
            <span className="password">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))}
                required
                autoFocus={Boolean(localStorage.getItem(REMEMBER_KEY))}
                autoComplete="current-password"
              />
              <button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Ẩn' : 'Hiện'}</button>
            </span>
          </label>
          <label className="remember">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Ghi nhớ tên đăng nhập trên máy này
          </label>
          {caps && <p className="caps" role="status">Phím Caps Lock đang bật.</p>}
          {error && <div className="alert error" role="alert">{error}</div>}
          <button type="submit" disabled={busy}>{busy ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
          {ssoMock && (
            <>
              <div className="or">hoặc</div>
              <button
                type="button"
                className="outline"
                disabled={busy}
                onClick={() => (username.trim() ? void run(() => loginSso(username.trim())) : setError('Nhập tên đăng nhập trước khi đăng nhập SSO.'))}
              >
                Đăng nhập bằng SSO (mô phỏng)
              </button>
              <p className="hint">SSO mô phỏng chỉ cần tên đăng nhập, dùng cho môi trường thử với dữ liệu giả.</p>
            </>
          )}
          <p className="help">Quên mật khẩu? Liên hệ quản trị hệ thống để được cấp lại.</p>
          <p className="legal">© 2026 Công ty Cổ phần Chứng khoán TP.HCM. Chỉ dành cho người dùng được cấp quyền.</p>
        </form>
      </main>
    </div>
  );
}
