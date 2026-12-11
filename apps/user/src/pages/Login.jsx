import { useEffect, useState } from 'react';
import { api } from '../api';
import logo from '../assets/hsc-logo.png';
import { useAuth } from '../auth';
import { Icon } from '../icons';

const FEATURES = [
  ['wallet', 'Ngân sách', 'Lập, duyệt và kiểm soát hạn mức'],
  ['building', 'Nhà cung cấp', 'Hồ sơ và thẩm định tập trung'],
  ['flow', 'Phê duyệt', 'Luồng cấu hình theo thẩm quyền'],
];

export default function Login() {
  const { login, loginSso } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [ssoMock, setSsoMock] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
        <span className="pill">eProcurement HSC</span>
        <h1>Mua sắm số hóa, <em>minh bạch</em> từng bước</h1>
        <p>Công ty Cổ phần Chứng khoán TP.HCM</p>
        <ul>
          {FEATURES.map(([icon, name, note]) => (
            <li key={name}>
              <span className="chip blue"><Icon name={icon} size={24} /></span>
              <strong>{name}</strong>
              <small>{note}</small>
            </li>
          ))}
        </ul>
      </section>
      <form className="card login" onSubmit={submit}>
        <img src={logo} alt="HSC" />
        <h2>Đăng nhập</h2>
        <label>
          Tên đăng nhập
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username" />
        </label>
        <label>
          Mật khẩu
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button type="submit" disabled={busy || !username || !password}>
          {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
        {ssoMock && (
          <>
            <button type="button" className="outline" disabled={busy || !username} onClick={() => void run(() => loginSso(username.trim()))}>
              Đăng nhập SSO (mô phỏng)
            </button>
            <p className="muted">SSO mô phỏng chỉ cần tên đăng nhập. Chỉ dùng cho môi trường thử với dữ liệu giả.</p>
          </>
        )}
      </form>
    </div>
  );
}
