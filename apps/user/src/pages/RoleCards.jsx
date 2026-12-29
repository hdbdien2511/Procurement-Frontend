// Mô tả theo quyền mặc định. Danh sách quyền bên dưới mỗi thẻ lấy từ cấu hình đang chạy.
const ABOUT = {
  REQUESTER: 'Người của Phòng ban cần mua: lập phiếu dự toán, xin điều chỉnh ngân sách, cập nhật nhà cung cấp của Phòng mình, gửi hồ sơ rà soát.',
  BUDGET_OWNER: 'Trưởng Phòng ban giữ ngân sách: duyệt phiếu dự toán và đề nghị điều chỉnh của Phòng mình, theo dõi còn lại bao nhiêu.',
  BMS_OFFICER: 'Chuyên viên mua sắm: thêm hồ sơ nhà cung cấp, mở đợt đánh giá, mời người chấm.',
  BMS_MANAGER: 'Quản lý mua sắm: duyệt nhà cung cấp và kết quả đánh giá, quản lý nhóm nhà cung cấp.',
  FAD_BUDGET: 'Đầu mối ngân sách của Tài chính: nạp và lập ngân sách mọi Phòng ban, duyệt, áp dụng chính thức, quản lý danh mục và tỷ giá.',
  FAD_CHECKER_1: 'Kiểm soát viên Tài chính: rà soát phần tài chính của hồ sơ gửi lên.',
  FAD_CHECKER_2: 'Kiểm soát cấp hai của Tài chính.',
  FAD_ACCOUNTANT: 'Kế toán: duyệt nhà cung cấp, chấm phần chứng từ và công nợ khi đánh giá, rà soát phần tài chính.',
  FAD_TREASURY: 'Thủ quỹ, phụ trách chi tiền.',
  LEGAL_REVIEWER: 'Pháp chế: rà soát phần pháp lý của hồ sơ.',
  REVIEW_LEAD: 'Điều phối cổng rà soát: phân công người xử lý, gộp và mở lại hồ sơ, sửa mẫu thư.',
  DOMAIN_EXPERT: 'Chuyên gia được mời thẩm định theo chuyên môn.',
  APPROVER: 'Người có thẩm quyền: duyệt ngân sách, điều chỉnh, nhà cung cấp và đánh giá; xem mọi Phòng ban.',
  EXECUTIVE: 'Lãnh đạo: duyệt các hồ sơ được trình lên và xem số liệu mọi Phòng ban.',
  SUPPLIER_USER: 'Tài khoản của nhà cung cấp bên ngoài.',
  INTERNAL_AUDITOR: 'Kiểm toán nội bộ: chỉ xem, gồm cả nhật ký truy vết và sổ biến động. Không lập, không duyệt.',
};

function Grouped({ codes, catalog }) {
  const list = catalog.filter((p) => codes.includes(p.code));
  return (
    <dl className="perm-list">
      {[...new Set(list.map((p) => p.module))].map((module) => (
        <div key={module}>
          <dt>{module}</dt>
          {list.filter((p) => p.module === module).map((p) => <dd key={p.code}>{p.label}</dd>)}
        </div>
      ))}
    </dl>
  );
}

// Không truyền onToggle thì chỉ xem.
export default function RoleCards({ roles, selected, catalog, roleName, onToggle }) {
  const total = [...new Set(roles.filter((r) => selected.includes(r.code)).flatMap((r) => r.permissions || []))];
  return (
    <>
      <div className="role-cards">
        {roles.map((r) => {
          const on = selected.includes(r.code);
          const count = (r.permissions || []).length;
          return (
            <div key={r.code} className={`role-card ${on ? 'on' : ''}`}>
              <label>
                <input type="checkbox" checked={on} disabled={!onToggle} onChange={() => onToggle?.(r.code)} />
                <b>{roleName(r.code)}</b>
              </label>
              <small>{ABOUT[r.code] || r.name}</small>
              <span className="badge">{r.writeAll ? 'Lập, sửa mọi Phòng ban' : r.readAll ? 'Xem mọi Phòng ban' : 'Trong Phòng ban được gán'}</span>
              {count ? (
                <details>
                  <summary>{`Xem ${count} quyền`}</summary>
                  <Grouped codes={r.permissions} catalog={catalog} />
                </details>
              ) : <span className="badge PENDING">Chưa có quyền nào</span>}
            </div>
          );
        })}
      </div>
      <div className="role-total">
        <b>Người này sẽ làm được</b>
        {total.length ? <Grouped codes={total} catalog={catalog} /> : <small>Chưa chọn vai trò nào có quyền.</small>}
      </div>
    </>
  );
}
