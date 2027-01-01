// Mô tả bằng lời thường cho người dùng. Thêm trang hoặc vai trò mới thì thêm mô tả ở đây.
export const ROLE_ABOUT = {
  BMS_COMMITTEE: 'Biểu quyết danh sách nhà cung cấp năm và bổ sung.',
  FAD_SUPPLIER: 'Duyệt nhà cung cấp về tài chính, chấm phần chứng từ và công nợ.',
  PURCHASE_REQUESTER: 'Cập nhật danh sách nhà cung cấp của Phòng.',
  CONTRACT_CONFIRMER: 'Xác nhận bản ký hợp đồng, phụ lục.',
  CONTRACT_REQUESTER: 'Gửi hợp đồng, phụ lục để rà soát, đính bản đã ký.',
  SUBMISSION_CONFIRMER: 'Xác nhận bản ký tờ trình và giữ chỗ ngân sách.',
  SUBMISSION_REQUESTER: 'Gửi tờ trình để rà soát, đính bản đã ký.',
  REQUESTER: 'Lập và đề xuất ngân sách của Phòng, xin điều chỉnh ngân sách.',
  BUDGET_OWNER: 'Rà soát ngân sách của Phòng, duyệt điều chỉnh, theo dõi số còn lại.',
  GROUP_DIRECTOR: 'Ký duyệt ngân sách các Phòng trong Khối trên văn bản; xem phiếu và số liệu.',
  BMS_OFFICER: 'Thêm hồ sơ nhà cung cấp, mở đợt đánh giá, mời người chấm.',
  BMS_MANAGER: 'Duyệt nhà cung cấp và kết quả đánh giá, quản lý nhóm nhà cung cấp.',
  CEO: 'Ghi nhận quyết định của CEO trên gói trình ngân sách; xem phiếu và số liệu toàn công ty.',
  BOARD: 'Ghi nhận quyết định của HĐQT trên gói trình ngân sách; xem phiếu và số liệu toàn công ty.',
  AGM: 'Ghi nhận quyết định của ĐHĐCĐ trên gói trình ngân sách; xem phiếu và số liệu toàn công ty.',
  FAD_BUDGET: 'Rà soát, nạp, áp dụng ngân sách mọi Phòng ban, đính bản ký, duyệt điều chỉnh; quản lý danh mục và tỷ giá.',
  FAD_CHECKER_1: 'Rà soát phần tài chính của tờ trình.',
  FAD_CHECKER_2: 'Kiểm soát cấp hai của Tài chính.',
  FAD_ACCOUNTANT: 'Rà soát phần tài chính của hợp đồng, phụ lục.',
  FAD_TREASURY: 'Thủ quỹ, phụ trách chi tiền.',
  LEGAL_REVIEWER: 'Rà soát phần pháp lý của hợp đồng, phụ lục.',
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
  '/budget-cycles': 'Đặt hạn, ngưỡng giải trình cho từng năm và nạp thực chi làm số so sánh.',
  '/consolidation': 'Cộng dự toán mọi Phòng ban, biết đơn vị nào chưa nộp.',
  '/control': 'Mỗi dòng ngân sách còn lại bao nhiêu.',
  '/purchasing': 'Đề nghị chi từ ngân sách của Phòng ban và theo dõi số đang giữ chỗ.',
  '/adjustments': 'Xin bổ sung, chuyển tiền giữa hai dòng, hoặc giảm ngân sách.',
  '/ledger': 'Lịch sử từng lần tăng, giảm, tạm giữ, thực chi.',
  '/suppliers': 'Hồ sơ nhà cung cấp: thêm mới, gửi duyệt và tra cứu.',
  '/supplier-annual': 'Phòng ban trình danh sách nhà cung cấp, rà soát rồi Ban mua sắm biểu quyết.',
  '/supplier-lists': 'Mỗi Phòng ban đang dùng những nhà cung cấp nào, cho dịch vụ gì.',
  '/criteria': 'Các tiêu chí dùng để chấm điểm nhà cung cấp.',
  '/evaluations': 'Chấm điểm và xếp hạng nhà cung cấp theo đợt.',
  '/review': 'Gửi hồ sơ nhờ Tài chính, Pháp chế rà soát và theo dõi kết quả.',
  '/review/queue': 'Các hồ sơ đang chờ người rà soát nhận và xử lý.',
  '/review/value': 'Hợp đồng đã duyệt đã thay đổi gì so với bản nộp đầu.',
  '/review/rules': 'Danh mục quy tắc áp khi rà soát tờ trình và hợp đồng.',
  '/review/templates': 'Nội dung mẫu của thư trả kết quả rà soát.',
  '/review/settings': 'Chỉnh số ngày xử lý, mốc nhắc hạn và ngày nghỉ dùng khi tính hạn rà soát.',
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
  '/quan-tri/roadmap': 'Tiến độ dự án, việc đang kẹt và việc cần bạn làm.',
  '/feedback': 'Theo dõi các lỗi đã báo và kết quả xử lý.',
  '/my-access': 'Thông tin, mật khẩu, vai trò và chức năng bạn được dùng.',
};

export const ROLE_GROUPS = [
  ['Ngân sách', ['REQUESTER', 'BUDGET_OWNER', 'GROUP_DIRECTOR', 'FAD_BUDGET', 'CEO', 'BOARD', 'AGM']],
  ['Tờ trình', ['SUBMISSION_REQUESTER', 'FAD_CHECKER_1', 'SUBMISSION_CONFIRMER']],
  ['Hợp đồng', ['CONTRACT_REQUESTER', 'FAD_ACCOUNTANT', 'LEGAL_REVIEWER', 'CONTRACT_CONFIRMER']],
  ['Mua sắm', ['PURCHASE_REQUESTER', 'BMS_OFFICER', 'BMS_MANAGER', 'FAD_SUPPLIER', 'BMS_COMMITTEE']],
  ['Điều phối, phê duyệt và giám sát', ['REVIEW_LEAD', 'APPROVER', 'INTERNAL_AUDITOR', 'EXECUTIVE', 'DOMAIN_EXPERT', 'FAD_CHECKER_2', 'FAD_TREASURY']],
  ['Quản trị hệ thống', ['SUPER_ADMIN', 'ADMIN']],
  ['Bên ngoài công ty', ['SUPPLIER_USER']],
];

// Nhóm vai trò của từng luồng duyệt; cấp phê duyệt chung có ở mọi luồng.
const FLOW_GROUP = {
  budget_plan: 'Ngân sách', budget_adjustment: 'Ngân sách', supplier: 'Mua sắm', supplier_evaluation: 'Mua sắm', supplier_list: 'Mua sắm',
  to_trinh: 'Tờ trình', hop_dong: 'Hợp đồng', phu_luc: 'Hợp đồng',
};
const COMMON_APPROVERS = ['APPROVER', 'EXECUTIVE'];

// Vai trò chọn được khi cấu hình một luồng: đúng nhóm, cấp phê duyệt chung, vai trò tự tạo, và vai trò đang dùng trong luồng.
export function flowRoles(type, codes, used = []) {
  const known = ROLE_GROUPS.flatMap(([, list]) => list);
  const own = ROLE_GROUPS.find(([name]) => name === FLOW_GROUP[type])?.[1] || [];
  const extra = type === 'budget_plan' || type === 'budget_adjustment' ? ['DOMAIN_EXPERT'] : [];
  return codes.filter((c) => own.includes(c) || COMMON_APPROVERS.includes(c) || extra.includes(c) || !known.includes(c) || used.includes(c));
}

// Trả về [[tên nhóm, vai trò[]]], bỏ nhóm rỗng. Vai trò tự tạo vào nhóm "Vai trò khác".
export function groupRoles(roles) {
  const known = ROLE_GROUPS.flatMap(([, codes]) => codes);
  return [
    ...ROLE_GROUPS.map(([name, codes]) => [name, codes.map((c) => roles.find((r) => r.code === c)).filter(Boolean)]),
    ['Vai trò khác', roles.filter((r) => !known.includes(r.code))],
  ].filter(([, list]) => list.length);
}
