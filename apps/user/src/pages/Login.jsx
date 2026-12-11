import { useEffect, useState } from 'react';
import { api } from '../api';
import logo from '../assets/hsc-logo.png';
import { useAuth } from '../auth';
import ProcurementArt from './ProcurementArt';

const STEPS = ['Ngân sách', 'Nhà cung cấp', 'Mua sắm', 'Phê duyệt', 'Hợp đồng', 'Đặt hàng', 'Nghiệm thu', 'Thanh toán'];

export default function Login() {
  const { login, loginSso } = useAuth();
  const [username, setUsername] = useState('');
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
        <header>
          <h1>Mua sắm tại HSC,<br />từ đề xuất đến thanh toán</h1>
          <p>Theo dõi ngân sách, báo giá, phê duyệt và giao nhận trên cùng một hệ thống.</p>
        </header>
        <ProcurementArt />
        <ol aria-label="Quy trình mua sắm">
          {STEPS.map((name) => <li key={name}>{name}</li>)}
        </ol>
      </section>
      <main className="login-side">
        <form className="login-form" onSubmit={submit}>
          <img src={logo} alt="HSC" />
          <h2>Đăng nhập eProcurement</h2>
          <p className="lead">Dùng tài khoản được cấp cho bạn tại HSC.</p>
          <label>
            Tên đăng nhập
            <input value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus autoComplete="username" />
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
                autoComplete="current-password"
              />
              <button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Ẩn' : 'Hiện'}</button>
            </span>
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
        </form>
      </main>
    </div>
  );
}
