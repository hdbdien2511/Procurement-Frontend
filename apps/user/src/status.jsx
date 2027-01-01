export const STATUS_LABEL = {
  RM_TODO: 'Chưa làm', RM_DOING: 'Đang làm', RM_WAITING: 'Chờ bạn', RM_BLOCKED: 'Bị chặn', RM_DONE: 'Xong',
  RM_UNPROVEN: 'Chưa có bằng chứng', RM_UNKNOWN: 'Chưa rõ',
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Hiệu lực',
  RETURNED: 'Trả lại',
  APPROVED: 'Đã duyệt',
  OPEN: 'Đang chấm',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
  NEW: 'Mới',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã xử lý',
  NEED_INFO: 'Chờ bổ sung',
  DEPLOYED: 'Thành công',
  DEPLOY_FAILED: 'Thất bại',
  ROLLED_BACK: 'Lỗi, đã quay lại bản cũ',
  RUNNING: 'Đang triển khai',
  CLOSED: 'Đóng',
  MOI_NHAN: 'Mới nhận',
  DANG_REVIEW: 'Đang rà soát',
  CHO_BO_SUNG: 'Chờ bổ sung',
  REVIEWED: 'Rà soát xong',
  IN_PACKAGE: 'Chờ Ban mua sắm',
  VOTING: 'Đang biểu quyết',
  CHO_CHOT: 'Đạt, chờ trình duyệt',
  CHO_VENDOR: 'Chờ nhà cung cấp',
  DAT_YEU_CAU: 'Đạt, chờ ký',
  DA_KY_DUYET: 'Đã duyệt',
  HOAN_TAT: 'Hoàn tất',
  CHO_DUYET: 'Chờ phê duyệt',
  KHONG_DUYET: 'Không được duyệt',
  CHO_KY: 'Chờ ký',
  TU_CHOI: 'Từ chối',
  DA_HUY: 'Đã hủy',
  DA_GOP: 'Đã gộp',
  CHO_NHAN: 'Chờ nhận',
  DANG_XEM: 'Đang xem',
  DAT: 'Đạt',
  BO_SUNG: 'Yêu cầu bổ sung',
  DA_DONG: 'Đã đóng',
};

// Kiểu tên: Nghiệp vụ - Chức năng (Người giữ). Đổi tên thì thêm migration cho roles.name.
export const ROLE_LABEL = {
  REQUESTER: 'Ngân sách - Lập (TPNV)',
  BUDGET_OWNER: 'Ngân sách - Rà soát (GĐNV)',
  GROUP_DIRECTOR: 'Ngân sách - Duyệt Khối (GĐĐH)',
  FAD_BUDGET: 'Ngân sách - Kiểm soát (FAD)',
  FAD_BUDGET_APPROVER: 'Ngân sách - Duyệt (FAD)',
  CEO: 'Ngân sách - Duyệt (CEO)',
  BOARD: 'Ngân sách - Duyệt (HĐQT)',
  AGM: 'Ngân sách - Duyệt (ĐHĐCĐ)',
  SUBMISSION_REQUESTER: 'Tờ trình - Lập (Đơn vị)',
  FAD_CHECKER_1: 'Tờ trình - Rà soát (FAD)',
  SUBMISSION_CONFIRMER: 'Tờ trình - Duyệt (FAD)',
  CONTRACT_REQUESTER: 'Hợp đồng - Lập (Đơn vị)',
  FAD_ACCOUNTANT: 'Hợp đồng - Rà soát tài chính (FAD)',
  LEGAL_REVIEWER: 'Hợp đồng - Rà soát pháp lý (Pháp chế)',
  CONTRACT_CONFIRMER: 'Hợp đồng - Xác nhận ký (FAD)',
  PURCHASE_REQUESTER: 'Mua sắm - Đề xuất NCC (Đơn vị)',
  BMS_OFFICER: 'Mua sắm - Xử lý (BMS)',
  BMS_MANAGER: 'Mua sắm - Duyệt (BMS)',
  FAD_SUPPLIER: 'Mua sắm - Rà soát NCC (FAD)',
  BMS_COMMITTEE: 'Mua sắm - Thành viên Ban mua sắm (GĐĐH)',
  REVIEW_LEAD: 'Rà soát hồ sơ - Điều phối (Trưởng nhóm)',
  APPROVER: 'Dùng chung - Duyệt (Người có thẩm quyền)',
  EXECUTIVE: 'Dùng chung - Duyệt (Lãnh đạo)',
  DOMAIN_EXPERT: 'Dùng chung - Thẩm định (Chuyên gia)',
  INTERNAL_AUDITOR: 'Giám sát - Kiểm toán (Kiểm toán nội bộ)',
  FAD_CHECKER_2: 'Tài chính - Kiểm soát cấp 2 (FAD)',
  FAD_TREASURY: 'Tài chính - Chi tiền (FAD)',
  SUPER_ADMIN: 'Hệ thống - Quản trị kỹ thuật (CNTT)',
  ADMIN: 'Hệ thống - Quản trị nghiệp vụ (Mua sắm)',
  SUPPLIER_USER: 'Bên ngoài - Tài khoản nhà cung cấp (NCC)',
};

// Trạng thái kỳ ngân sách có nhãn riêng (OPEN của kỳ khác OPEN của đợt đánh giá).
export const CYCLE_STATUS = { DRAFT: 'Đang chuẩn bị', OPEN: 'Đang lập', CLOSED: 'Đã khóa' };
export const CycleBadge = ({ status }) => <span className={`badge ${status}`}>{CYCLE_STATUS[status] || status}</span>;

export const Badge = ({ status }) => <span className={`badge ${status}`}>{STATUS_LABEL[status] || status}</span>;

export const DUTY = { L: ['L', 'Lập'], CONTROL: ['KS', 'Kiểm soát'], APPROVE: ['PD', 'Phê duyệt'] };
export const Duty = ({ kind }) => (DUTY[kind] ? <span className={`duty ${DUTY[kind][0]}`} title={DUTY[kind][1]}>{DUTY[kind][0]}</span> : null);
// Hồ sơ cũ chưa lưu kind: bước cuối là Phê duyệt.
export const kindOf = (flow, i) => flow[i]?.kind || (i === flow.length - 1 ? 'APPROVE' : 'CONTROL');
