import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import logo from './assets/hsc-logo.png';
import Bell from './Bell';
import { Icon } from './icons';
import LangSwitch from './LangSwitch';
import QuickSearch from './QuickSearch';

// Một menu thả xuống mở tại một thời điểm; đóng khi rời chuột, bấm ngoài, Esc hoặc đổi trang.
function useMenu() {
  const [open, setOpen] = useState(null);
  const ref = useRef(null);
  const { pathname } = useLocation();
  // Bấm chuột vào chính tên tab thì giữ danh sách đang mở khi trang đổi; rời chuột mới đóng.
  const keep = useRef(false);
  useEffect(() => {
    if (keep.current) keep.current = false;
    else setOpen(null);
  }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    // Chỉ menu đang mở (nút và danh sách) được tính là "bên trong", phần còn lại của thanh trên là bên ngoài.
    const current = () => ref.current.querySelector('[data-open]');
    const outside = (e) => { if (!current()?.contains(e.target)) setOpen(null); };
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      current()?.querySelector('.top-tab, button').focus();
      setOpen(null);
    };
    document.addEventListener('mousedown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  // Chuột: rê vào là mở, rời ra thì đóng sau một nhịp để kịp đưa chuột xuống menu. Cảm ứng và bàn phím dùng bấm.
  const timer = useRef(null);
  const byMouse = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  const hover = (name) => ({
    onPointerEnter: (e) => {
      byMouse.current = e.pointerType === 'mouse';
      if (!byMouse.current) return;
      clearTimeout(timer.current);
      setOpen(name);
    },
    onPointerLeave: (e) => {
      if (e.pointerType !== 'mouse') return;
      timer.current = setTimeout(() => setOpen((now) => (now === name ? null : now)), 180);
    },
  });
  // Cảm ứng không rê được: chạm vào tab không có trang tổng quan thì mở menu thay vì đi luôn.
  const press = (name, home, to) => (e) => {
    if (e.detail && byMouse.current) {
      // Mở ở tab mới (Ctrl, Shift) thì trang này không đổi.
      keep.current = to !== pathname && !(e.ctrlKey || e.metaKey || e.shiftKey);
      setOpen(name);
      return;
    }
    if (home || !e.detail) return;
    e.preventDefault();
    setOpen((now) => (now === name ? null : name));
  };
  return [open, (name) => setOpen(open === name ? null : name), ref, () => setOpen(null), hover, press];
}

// tabs: [{ name, badge, groups: [[tiêu đề, [[đường dẫn, nhãn, icon]]]] }]
export default function TopNav({ screens, tabs, active, crumb, todo, news, onRead, theme, onTheme, onReport, user, roles, account, pending, version, onLogout }) {
  const [open, toggle, ref, close, hover, press] = useMenu();

  const links = (list) => list.map(([path, label, icon]) => (
    <Link key={path} to={path} onClick={close} className={path === active ? 'on' : ''} aria-current={path === active ? 'page' : undefined}>
      <Icon name={icon} size={16} /><span>{label}</span>
    </Link>
  ));
  const group = ([title, list]) => (
    <div key={title} className="menu-group">
      <h4>{title}</h4>
      {links(list)}
    </div>
  );
  const isOn = (groups) => groups.some(([, list]) => list.some(([path]) => path === active));

  return (
    <header className="topbar" ref={ref}>
      <Link className="brand" to="/" aria-label="HSC eProcurement">
        <img src={logo} alt="HSC" />
        <span>eProcurement</span>
      </Link>
      <span className="bar-crumbs">{crumb}</span>

      <nav className="top-tabs" aria-label="Điều hướng chính">
        {tabs.map(({ name, groups, badge, home }) => {
          const count = badge > 0 && <b className="tab-badge">{badge}</b>;
          const list = groups.flatMap(([, items]) => items);
          if (list.length === 1) {
            return <Link key={name} to={list[0][0]} className={`top-tab ${isOn(groups) ? 'on' : ''}`}>{name}{count}</Link>;
          }
          const cls = `top-tab ${isOn(groups) ? 'on' : ''}`;
          return (
            <div key={name} className="menu-wrap" data-open={open === name || undefined} {...hover(name)}>
              {/* Tab là liên kết nên mở được trong tab mới; bấm vào là tới trang tổng quan hoặc màn đầu của nhóm. */}
              <Link to={home || list[0][0]} className={cls} aria-haspopup="true" aria-expanded={open === name} onClick={press(name, home, home || list[0][0])}
                onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); toggle(name); } }}>{name}{count}</Link>
              {open === name && <div className="menu">{groups.length > 1 ? groups.map(group) : links(list)}</div>}
            </div>
          );
        })}
      </nav>

      <div className="menu-wrap nav-burger" data-open={open === '*' || undefined}>
        <button type="button" className="icon-btn" aria-expanded={open === '*'} aria-label="Mở menu" title="Mở menu" onClick={() => toggle('*')}>
          <Icon name="list" />
        </button>
        {open === '*' && <div className="menu">{tabs.flatMap((t) => t.groups).map(group)}</div>}
      </div>

      <span className="spacer" />
      <QuickSearch screens={screens} />
      <button type="button" className="icon-btn" onClick={onReport} aria-label="Báo lỗi" title="Báo lỗi"><Icon name="bug" /></button>
      <button type="button" className="icon-btn" onClick={onTheme} aria-label={theme === 'dark' ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'} title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}>
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      </button>
      <LangSwitch />
      <Bell items={todo} news={news} onRead={onRead} />
      <div className="menu-wrap" data-open={open === 'user' || undefined}>
        <button type="button" className="user" aria-expanded={open === 'user'} title="Tài khoản của tôi" onClick={() => toggle('user')}>
          <span className="avatar">{user.fullName.trim().charAt(0)}</span>
          <span className="who-text">
            {user.fullName.replace(/\s*\(.*\)$/, '')}
            <small>{roles}</small>
          </span>
          {pending > 0 && <span className="count">{pending}</span>}
        </button>
        {open === 'user' && (
          <div className="menu right">
            <div className="menu-head"><b>{user.fullName}</b><small>{roles}</small></div>
            {links(account)}
            <button type="button" onClick={() => { close(); onLogout(); }}><Icon name="logout" size={16} /><span>Đăng xuất</span></button>
            {version}
          </div>
        )}
      </div>
    </header>
  );
}
