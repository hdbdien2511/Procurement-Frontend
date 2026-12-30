import { Icon } from '../../icons';

export default function UsersHeader({ total, onExport, onAdd }) {
  return (
    <>
      <nav className="crumbs" aria-label="Đường dẫn"><span>Hệ thống</span><span>/</span><span>Người dùng và phân quyền</span></nav>
      <div className="page-head">
        <div>
          <h2>Người dùng và phân quyền <span className="count-pill">{`${total} tài khoản`}</span></h2>
          <small>Quản lý tài khoản, vai trò và phạm vi dữ liệu trong phân hệ ngân sách & mua sắm</small>
        </div>
        <div className="head-actions">
          <button type="button" className="outline" onClick={onExport}><Icon name="download" size={16} /> Xuất Excel / CSV</button>
          {onAdd && <button type="button" onClick={onAdd}><Icon name="plus" size={16} /> Thêm người dùng</button>}
        </div>
      </div>
    </>
  );
}
