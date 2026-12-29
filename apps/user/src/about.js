// Mô tả bằng lời thường cho người dùng. Thêm trang hoặc vai trò mới thì thêm mô tả ở đây.
export const ROLE_ABOUT = {
  REQUESTER: 'TPNV: lập và đề xuất ngân sách của Phòng, trình GĐNV; xin điều chỉnh ngân sách, cập nhật nhà cung cấp, gửi hồ sơ rà soát.',
  BUDGET_OWNER: 'GĐNV: review ngân sách do TPNV trình, phối hợp FAD lập ngân sách, theo dõi số còn lại.',
  GROUP_DIRECTOR: 'GĐĐH Khối: ký duyệt ngân sách các Phòng trong Khối trên văn bản; xem phiếu và số liệu.',
  BMS_OFFICER: 'Chuyên viên mua sắm: thêm hồ sơ nhà cung cấp, mở đợt đánh giá, mời người chấm.',
  BMS_MANAGER: 'Quản lý mua sắm: duyệt nhà cung cấp và kết quả đánh giá, quản lý nhóm nhà cung cấp.',
  FAD_BUDGET: 'FAD: phối hợp GĐNV lập ngân sách, review mọi Phòng ban, xác nhận bản đã ký và giữ chỗ ngân sách, áp dụng bản đã được CEO và ĐHĐCĐ duyệt; quản lý danh mục và tỷ giá.',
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
  SUPER_ADMIN: 'Tài khoản, mật khẩu, triển khai, giám sát. Không xem số liệu nghiệp vụ.',
  ADMIN: 'Gán vai trò, Phòng ban, luồng duyệt, danh mục. Xem số liệu, không lập hay duyệt.',
};

export const SCREEN_ABOUT = {
  '/dashboard': 'Xem nhanh cả công ty đã dùng bao nhiêu ngân sách.',
  '/import': 'Đưa ngân sách từ file Excel theo mẫu vào hệ thống.',
  '/plans': 'Danh sách phiếu dự toán của từng Phòng ban theo năm.',
  '/consolidation': 'Cộng dự toán mọi Phòng ban, biết đơn vị nào chưa nộp.',
  '/control': 'Mỗi dòng ngân sách còn lại bao nhiêu.',
  '/adjustments': 'Xin bổ sung, chuyển tiền giữa hai dòng, hoặc giảm ngân sách.',
  '/ledger': 'Lịch sử từng lần tăng, giảm, tạm giữ, thực chi.',
  '/suppliers': 'Hồ sơ nhà cung cấp: thêm mới, gửi duyệt và tra cứu.',
  '/supplier-lists': 'Mỗi Phòng ban đang dùng những nhà cung cấp nào, cho dịch vụ gì.',
  '/criteria': 'Các tiêu chí dùng để chấm điểm nhà cung cấp.',
  '/evaluations': 'Chấm điểm và xếp hạng nhà cung cấp theo đợt.',
  '/review': 'Gửi hồ sơ nhờ Tài chính, Pháp chế rà soát và theo dõi kết quả.',
  '/review/queue': 'Các hồ sơ đang chờ người rà soát nhận và xử lý.',
  '/review/templates': 'Nội dung mẫu của thư trả kết quả rà soát.',
  '/review/mail': 'Thử luồng thư đến và thư đi mà không gửi thư thật.',
  '/quan-tri/org': 'Khai báo Khối và Phòng ban.',
  '/catalog': 'Mã chi phí, Cost Center, dự án và tỷ giá dùng khi lập ngân sách.',
  '/quan-tri/users': 'Tài khoản đăng nhập và vai trò của từng người.',
  '/quan-tri/roles': 'Mỗi vai trò được làm gì và được duyệt tối đa bao nhiêu.',
  '/quan-tri/workflows': 'Hồ sơ đi qua những bước duyệt nào, ai duyệt.',
  '/quan-tri/delegations': 'Nhờ người khác duyệt thay trong một khoảng thời gian.',
  '/quan-tri/announcements': 'Thông báo hiện ở đầu trang cho mọi người.',
  '/quan-tri/mail': 'Cài đặt kết nối tới máy chủ thư.',
  '/quan-tri/deploy': 'Cập nhật hoặc quay lại phiên bản của hệ thống.',
  '/quan-tri/monitoring': 'Tình trạng máy chủ, cơ sở dữ liệu và sao lưu.',
  '/quan-tri/audit': 'Ai đã làm gì, lúc nào.',
  '/feedback': 'Theo dõi các lỗi đã báo và kết quả xử lý.',
  '/my-access': 'Thông tin, mật khẩu, vai trò và chức năng bạn được dùng.',
};

export const ROLE_GROUPS = [
  ['Đơn vị sử dụng', ['REQUESTER', 'BUDGET_OWNER', 'GROUP_DIRECTOR']],
  ['Mua sắm', ['BMS_OFFICER', 'BMS_MANAGER']],
  ['Tài chính', ['FAD_BUDGET', 'FAD_CHECKER_1', 'FAD_CHECKER_2', 'FAD_ACCOUNTANT', 'FAD_TREASURY']],
  ['Pháp chế và rà soát', ['LEGAL_REVIEWER', 'REVIEW_LEAD', 'DOMAIN_EXPERT']],
  ['Phê duyệt và giám sát', ['APPROVER', 'EXECUTIVE', 'INTERNAL_AUDITOR']],
  ['Quản trị hệ thống', ['SUPER_ADMIN', 'ADMIN']],
  ['Bên ngoài công ty', ['SUPPLIER_USER']],
];

// Trả về [[tên nhóm, vai trò[]]], bỏ nhóm rỗng. Vai trò tự tạo vào nhóm "Vai trò khác".
export function groupRoles(roles) {
  const known = ROLE_GROUPS.flatMap(([, codes]) => codes);
  return [
    ...ROLE_GROUPS.map(([name, codes]) => [name, codes.map((c) => roles.find((r) => r.code === c)).filter(Boolean)]),
    ['Vai trò khác', roles.filter((r) => !known.includes(r.code))],
  ].filter(([, list]) => list.length);
}
